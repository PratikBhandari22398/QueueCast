import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import {
  assertStagingOnlyE2EEnvironment,
  getIsolatedE2ECredentials,
  getMissingCoreE2ECredentialVars,
  getMissingMultiActorE2ECredentialVars,
  getMultiActorE2ECredentials,
} from "./helpers/test-env";

const creds = getIsolatedE2ECredentials();
const multiActorCreds = getMultiActorE2ECredentials();
const missingCoreVars = getMissingCoreE2ECredentialVars();
const missingMultiVars = getMissingMultiActorE2ECredentialVars();

const AUTH_SCREENSHOT_DIR =
  process.env.E2E_SCREENSHOT_DIR?.trim() ||
  path.join(process.cwd(), "test-results", "auth-screenshots");

interface PageDiagnostics {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
}

function getStagingAdminClient() {
  assertStagingOnlyE2EEnvironment();
  const stagingUrl = process.env.TEST_SUPABASE_URL?.trim();
  const stagingSecret = process.env.TEST_SUPABASE_SECRET_KEY?.trim();
  if (!stagingUrl || !stagingSecret) {
    return null;
  }
  return createClient<Database>(stagingUrl, stagingSecret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function createActorPage(
  browser: Browser,
  actorIp: string,
  diagnostics: PageDiagnostics
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": actorIp },
  });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      diagnostics.consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    diagnostics.pageErrors.push(err.message);
  });
  page.on("requestfailed", (req) => {
    const errorText = req.failure()?.errorText ?? "unknown";
    if (errorText === "net::ERR_ABORTED" && req.method() === "GET") {
      return;
    }
    diagnostics.failedRequests.push(`${req.method()} ${req.url()} (${errorText})`);
  });
  return { context, page };
}

async function captureDesktopScreenshot(
  page: Page,
  projectName: string,
  filename: string
): Promise<void> {
  if (projectName !== "chromium") {
    return;
  }
  fs.mkdirSync(AUTH_SCREENSHOT_DIR, { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: path.join(AUTH_SCREENSHOT_DIR, filename),
    fullPage: true,
  });
}

async function signInAtLoginPage(page: Page, email: string, password: string, expectedUrl: RegExp) {
  await page.goto("/login");
  await page.getByLabel("College Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(expectedUrl, { timeout: 20_000 });
}

async function signOutFromPortal(page: Page, isMobile: boolean) {
  if (isMobile) {
    const mobileToggle = page.getByRole("button", { name: "Open portal menu" });
    if (await mobileToggle.isVisible()) {
      await mobileToggle.click();
    }
    await page
      .locator("#portal-mobile-nav")
      .getByRole("button", { name: /Sign Out/i })
      .click();
  } else {
    await page
      .getByRole("banner")
      .getByRole("button", { name: /Sign Out/i })
      .click();
  }
  await expect(page).toHaveURL(/\/login/);
}

async function cleanupStagingQueuesByPrefix(prefixes: string[]) {
  const serviceClient = getStagingAdminClient();
  if (!serviceClient || prefixes.length === 0) {
    return;
  }

  const { data: queues } = await serviceClient
    .from("queues")
    .select("id, ticket_prefix")
    .in("ticket_prefix", prefixes);

  for (const queue of queues ?? []) {
    await serviceClient.from("queues").update({ current_ticket_id: null }).eq("id", queue.id);
    await serviceClient.from("queues").delete().eq("id", queue.id);
  }
}

async function resetSyntheticPendingStudent(email: string) {
  const serviceClient = getStagingAdminClient();
  if (!serviceClient || !email.endsWith(".test")) {
    return;
  }

  const { data: profile } = await serviceClient
    .from("profiles")
    .select("id")
    .eq("college_email", email.toLowerCase())
    .maybeSingle();

  if (!profile) {
    return;
  }

  await serviceClient.from("profiles").update({ approval_status: "pending" }).eq("id", profile.id);

  await serviceClient
    .from("student_verifications")
    .update({
      decision: "pending",
      reviewed_by: null,
      rejection_reason: null,
      reviewed_at: null,
    })
    .eq("student_id", profile.id);
}

async function provisionDisposablePendingStudent(uniqueSuffix: string): Promise<{
  userId: string;
  email: string;
  password: string;
}> {
  const serviceClient = getStagingAdminClient();
  if (!serviceClient) {
    throw new Error("Staging service client is required to isolate mobile pending student tests.");
  }

  const email = `qc.mobile.pending.${uniqueSuffix.toLowerCase()}@example.test`;
  const password = `QcMob_${crypto.randomBytes(14).toString("base64url")}!8Aa`;
  const { data: created, error: createErr } = await serviceClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `Mobile Pending ${uniqueSuffix}` },
  });
  if (createErr || !created.user) {
    throw new Error(`Failed creating isolated mobile pending user: ${createErr?.message}`);
  }

  const userId = created.user.id;
  const { error: profErr } = await serviceClient.from("profiles").upsert({
    id: userId,
    full_name: `Mobile Pending ${uniqueSuffix}`,
    college_email: email,
    role: "student",
    approval_status: "pending",
  });
  if (profErr) {
    await serviceClient.auth.admin.deleteUser(userId);
    throw profErr;
  }

  const { error: verErr } = await serviceClient.from("student_verifications").upsert({
    student_id: userId,
    student_id_number: `MOB-${uniqueSuffix}`.slice(0, 32),
    department: "Information Systems",
    decision: "pending",
  });
  if (verErr) {
    await serviceClient.auth.admin.deleteUser(userId);
    throw verErr;
  }

  return { userId, email, password };
}

test.describe("Multi-Role QueueCast End-to-End Workflows (Isolated Staging Env)", () => {
  // Run Test 1 and Test 2 sequentially per browser project so student sign-out
  // does not race shared-project snapshots while chromium and mobile-chrome run safely.
  test.describe.configure({ mode: "serial" });

  test("Cross-role RBAC, queue setup, join, call-next, completion, skip, rejoin, notifications, and sign-out", async ({
    browser,
    isMobile,
  }, testInfo) => {
    test.skip(!creds, `Missing staging E2E credentials: ${missingCoreVars.join(", ")}`);
    test.setTimeout(120_000);

    const uniqueSuffix = `${isMobile ? "M" : "D"}${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const queuePrefix = `E2${uniqueSuffix}`;
    const queueName = `E2E Counter ${uniqueSuffix}`;
    const createdPrefixes: string[] = [queuePrefix];
    const diagnostics: PageDiagnostics = {
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
    };
    const ipBase = isMobile ? "198.51.100.2" : "198.51.100.1";

    const adminActor = await createActorPage(browser, `${ipBase}1`, diagnostics);
    const staffActor = await createActorPage(browser, `${ipBase}2`, diagnostics);
    const studentActor = await createActorPage(browser, `${ipBase}3`, diagnostics);

    const adminPage = adminActor.page;
    const staffPage = staffActor.page;
    const studentPage = studentActor.page;

    try {
      // 1. Admin creates an isolated active queue and assigns staging staff
      await signInAtLoginPage(adminPage, creds!.adminEmail, creds!.adminPassword, /\/admin/);
      await expect(
        adminPage.getByRole("heading", { name: /Administrator Console/i })
      ).toBeVisible();
      await captureDesktopScreenshot(adminPage, testInfo.project.name, "admin-dashboard.png");

      await adminPage.goto("/student");
      await expect(adminPage).toHaveURL(/\/unauthorized/);

      await adminPage.goto("/admin/queues");
      await expect(adminPage.getByRole("heading", { name: /Queue Management/i })).toBeVisible();

      await adminPage.getByLabel("Queue Name").fill(queueName);
      await adminPage.getByLabel("Office Location / Name").fill("E2E Testing Office");
      await adminPage.getByLabel(/Ticket Prefix/i).fill(queuePrefix);
      await adminPage.getByLabel(/Activate queue immediately/i).check();
      await adminPage.getByRole("button", { name: "Create Queue" }).click();
      await expect(adminPage.getByRole("status")).toContainText(`Created queue "${queueName}"`);

      const queueArticle = adminPage.locator("article", { hasText: queueName });
      const staffSelect = queueArticle.locator("select");
      const staffOptionValue = await staffSelect
        .locator("option", { hasText: creds!.staffEmail })
        .getAttribute("value");
      expect(staffOptionValue).toBeTruthy();
      await staffSelect.selectOption(staffOptionValue!);
      await queueArticle.getByRole("button", { name: "Assign Staff" }).click();
      await expect(adminPage.getByRole("status")).toContainText(
        "Office Staff member assigned to queue."
      );

      // 2. Staff signs in, verifies admin RBAC block, and opens counter control
      await signInAtLoginPage(staffPage, creds!.staffEmail, creds!.staffPassword, /\/staff/);
      await staffPage.goto("/admin/queues");
      await expect(staffPage).toHaveURL(/\/unauthorized/);
      const unassignedQueueRes = await staffPage.request.get(
        "/api/v1/staff/queues/11111111-1111-4111-8111-111111111111"
      );
      expect(unassignedQueueRes.status()).toBe(403);

      await staffPage.goto("/staff");
      const staffQueueCard = staffPage.getByTestId("staff-queue-card").filter({
        has: staffPage.getByRole("heading", { name: queueName, exact: true }),
      });
      await expect(staffQueueCard).toBeVisible();
      await captureDesktopScreenshot(staffPage, testInfo.project.name, "staff-dashboard.png");

      const queueHref = await staffQueueCard
        .getByRole("link", { name: /Manage Queue Counter/i })
        .getAttribute("href");
      const createdQueueId = queueHref?.split("/").pop();
      expect(createdQueueId).toBeTruthy();

      await staffQueueCard.getByRole("link", { name: /Manage Queue Counter/i }).click();
      await expect(staffPage).toHaveURL(/\/staff\/queues\//);
      await expect(staffPage.getByRole("heading", { name: queueName })).toBeVisible();

      // 3. Approved student signs in, verifies staff/admin RBAC blocks, joins queue -> duplicate guard -> called -> completed
      await signInAtLoginPage(
        studentPage,
        creds!.studentEmail,
        creds!.studentPassword,
        /\/student/
      );
      await studentPage.goto("/staff");
      await expect(studentPage).toHaveURL(/\/unauthorized/);
      await studentPage.goto("/admin");
      await expect(studentPage).toHaveURL(/\/unauthorized/);

      await studentPage.goto("/student");
      const availableSection = studentPage.locator(
        "section[aria-labelledby='available-queues-heading']"
      );
      const studentQueueCard = availableSection
        .getByTestId("student-queue-card")
        .filter({ hasText: queueName });
      await expect(studentQueueCard).toBeVisible();
      await captureDesktopScreenshot(studentPage, testInfo.project.name, "student-dashboard.png");

      await studentQueueCard.getByRole("button", { name: "Join Queue" }).click();
      await expect(studentPage.getByRole("status")).toContainText(`${queuePrefix}-001`);

      // Duplicate join protection: UI removes Join Queue button and displays active ticket card before capture
      await expect(studentQueueCard.getByRole("button", { name: "Join Queue" })).toHaveCount(0);
      await expect(studentPage.getByText(/1 active ticket/i)).toBeVisible();
      await captureDesktopScreenshot(studentPage, testInfo.project.name, "student-ticket-view.png");
      await expect(studentQueueCard).toContainText(`Active Ticket: ${queuePrefix}-001`);
      const dupJoinRes = await studentPage.request.post(`/api/v1/queues/${createdQueueId}/tickets`);
      expect(dupJoinRes.status()).toBe(409);

      await staffPage.getByRole("button", { name: "Refresh" }).click();
      await staffPage.getByRole("button", { name: "Call Next Student" }).click();
      await expect(staffPage.getByText(`${queuePrefix}-001`).first()).toBeVisible();
      await expect(staffPage.getByRole("button", { name: "Mark Completed" })).toBeVisible();
      await captureDesktopScreenshot(staffPage, testInfo.project.name, "staff-queue-control.png");

      await staffPage.getByRole("button", { name: "Mark Completed" }).click();
      await expect(
        staffPage.getByText("No ticket is currently called at this counter.")
      ).toBeVisible();

      // 4. Student joins second ticket -> called -> skipped -> rejoin -> cleared
      await studentPage.getByRole("button", { name: "Refresh Snapshot" }).click();
      await studentQueueCard.getByRole("button", { name: "Join Queue" }).click();
      await expect(studentPage.getByRole("status")).toContainText(`${queuePrefix}-002`);

      await staffPage.getByRole("button", { name: "Refresh" }).click();
      await staffPage.getByRole("button", { name: "Call Next Student" }).click();
      await staffPage.getByRole("button", { name: "Skip / No-Show" }).click();
      await expect(
        staffPage.getByRole("alertdialog", { name: "Confirm skip ticket" })
      ).toBeVisible();
      await staffPage.getByRole("button", { name: "Confirm Skip / No-Show" }).click();
      await expect(
        staffPage.getByText("No ticket is currently called at this counter.")
      ).toBeVisible();

      await studentPage.getByRole("button", { name: "Refresh Snapshot" }).click();
      const skippedSection = studentPage.locator(
        "section[aria-labelledby='skipped-rejoin-heading']"
      );
      await expect(skippedSection).toContainText(`${queuePrefix}-002`);
      await skippedSection
        .getByTestId("skipped-ticket-row")
        .filter({ hasText: `${queuePrefix}-002` })
        .getByRole("button", { name: "Rejoin Queue" })
        .click();
      await expect(studentPage.getByRole("status")).toContainText(`${queuePrefix}-003`);

      await staffPage.getByRole("button", { name: "Refresh" }).click();
      await staffPage.getByRole("button", { name: "Call Next Student" }).click();
      await staffPage.getByRole("button", { name: "Mark Completed" }).click();

      // 5. Verify notification center, ticket history, profile, and logout session invalidation
      await studentPage.goto("/student/notifications");
      await expect(
        studentPage.getByRole("heading", { level: 1, name: /Notifications/i })
      ).toBeVisible();
      await expect(
        studentPage.getByText(/Skipped \/ No-Show|Turn Called|Completed/i).first()
      ).toBeVisible();

      await studentPage.goto("/student/history");
      await expect(
        studentPage.getByRole("heading", { level: 1, name: /Ticket History/i })
      ).toBeVisible();
      await expect(studentPage.getByText(`${queuePrefix}-003`).first()).toBeVisible();

      await studentPage.goto("/student/profile");
      await expect(
        studentPage.getByRole("heading", { level: 1, name: /Profile & Verification/i })
      ).toBeVisible();

      await signOutFromPortal(studentPage, isMobile);
      await studentPage.goto("/student/history");
      await expect(studentPage).toHaveURL(/\/login/);

      expect(diagnostics.pageErrors).toEqual([]);
      expect(diagnostics.failedRequests).toEqual([]);
      const unexpectedConsoleErrors = diagnostics.consoleErrors.filter(
        (msg) => !msg.includes("409") && !msg.includes("Conflict")
      );
      expect(unexpectedConsoleErrors).toEqual([]);
    } finally {
      await adminActor.context.close();
      await staffActor.context.close();
      await studentActor.context.close();
      await cleanupStagingQueuesByPrefix(createdPrefixes);
    }
  });

  test("Admin approval of pending student and two-ahead turn notification workflow", async ({
    browser,
    isMobile,
  }, testInfo) => {
    test.skip(
      !creds || !multiActorCreds,
      `Missing multi-actor staging E2E credentials: ${missingMultiVars.join(", ")}`
    );
    test.setTimeout(120_000);

    const uniqueSuffix = `${isMobile ? "M" : "D"}${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const queuePrefix = `T2${uniqueSuffix}`;
    const queueName = `E2E Two-Ahead ${uniqueSuffix}`;
    const createdPrefixes: string[] = [queuePrefix];
    const diagnostics: PageDiagnostics = {
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
    };
    const ipBase = isMobile ? "198.51.100.4" : "198.51.100.3";

    let disposablePendingUserId: string | null = null;
    let pendingEmail = multiActorCreds!.pendingStudentEmail;
    let pendingPassword = multiActorCreds!.pendingStudentPassword;

    if (isMobile) {
      const isolated = await provisionDisposablePendingStudent(uniqueSuffix);
      disposablePendingUserId = isolated.userId;
      pendingEmail = isolated.email;
      pendingPassword = isolated.password;
    } else {
      await resetSyntheticPendingStudent(pendingEmail);
    }

    const adminActor = await createActorPage(browser, `${ipBase}1`, diagnostics);
    const staffActor = await createActorPage(browser, `${ipBase}2`, diagnostics);
    const pendingActor = await createActorPage(browser, `${ipBase}3`, diagnostics);
    const s1Actor = await createActorPage(browser, `${ipBase}4`, diagnostics);
    const s2Actor = await createActorPage(browser, `${ipBase}5`, diagnostics);

    const adminPage = adminActor.page;
    const staffPage = staffActor.page;
    const pendingPage = pendingActor.page;
    const s1Page = s1Actor.page;
    const s2Page = s2Actor.page;

    try {
      // 1. Pending student verifies pending status gate before approval
      await signInAtLoginPage(pendingPage, pendingEmail, pendingPassword, /\/student/);
      await expect(
        pendingPage
          .locator("#main-content")
          .getByText(/Pending/i)
          .first()
      ).toBeVisible();

      // 2. Admin approves pending registration and provisions active queue + staff assignment
      await signInAtLoginPage(adminPage, creds!.adminEmail, creds!.adminPassword, /\/admin/);
      await adminPage.goto("/admin/verifications");
      const verificationCard = adminPage.locator("article", {
        hasText: pendingEmail,
      });
      await verificationCard.getByRole("button", { name: "Approve" }).click();
      await expect(adminPage.getByRole("status")).toContainText("Approved registration for");

      await adminPage.goto("/admin/queues");
      await adminPage.getByLabel("Queue Name").fill(queueName);
      await adminPage.getByLabel("Office Location / Name").fill("E2E Two-Ahead Office");
      await adminPage.getByLabel(/Ticket Prefix/i).fill(queuePrefix);
      await adminPage.getByLabel(/Activate queue immediately/i).check();
      await adminPage.getByRole("button", { name: "Create Queue" }).click();
      await expect(adminPage.getByRole("status")).toContainText(`Created queue "${queueName}"`);

      const queueArticle = adminPage.locator("article", { hasText: queueName });
      const staffSelect = queueArticle.locator("select");
      const staffOptionValue = await staffSelect
        .locator("option", { hasText: creds!.staffEmail })
        .getAttribute("value");
      await staffSelect.selectOption(staffOptionValue!);
      await queueArticle.getByRole("button", { name: "Assign Staff" }).click();
      await expect(adminPage.getByRole("status")).toContainText(
        "Office Staff member assigned to queue."
      );

      // 3. Three students join sequentially -> 3rd student (newly approved) receives two_ahead alert
      await signInAtLoginPage(s1Page, creds!.studentEmail, creds!.studentPassword, /\/student/);
      const s1Available = s1Page.locator("section[aria-labelledby='available-queues-heading']");
      await s1Available
        .getByTestId("student-queue-card")
        .filter({ hasText: queueName })
        .getByRole("button", { name: "Join Queue" })
        .click();
      await expect(s1Page.getByRole("status")).toContainText(`${queuePrefix}-001`);

      await signInAtLoginPage(
        s2Page,
        multiActorCreds!.student2Email,
        multiActorCreds!.student2Password,
        /\/student/
      );
      const s2Available = s2Page.locator("section[aria-labelledby='available-queues-heading']");
      await s2Available
        .getByTestId("student-queue-card")
        .filter({ hasText: queueName })
        .getByRole("button", { name: "Join Queue" })
        .click();
      await expect(s2Page.getByRole("status")).toContainText(`${queuePrefix}-002`);

      await pendingPage.goto("/student");
      const pendingAvailable = pendingPage.locator(
        "section[aria-labelledby='available-queues-heading']"
      );
      await pendingAvailable
        .getByTestId("student-queue-card")
        .filter({ hasText: queueName })
        .getByRole("button", { name: "Join Queue" })
        .click();
      await expect(pendingPage.getByRole("status")).toContainText(`${queuePrefix}-003`);

      await pendingPage.goto("/student/notifications");
      await expect(pendingPage.getByText(/Two Ahead Alert/i).first()).toBeVisible();
      await expect(pendingPage.getByText(/Two students remain ahead/i).first()).toBeVisible();
      await captureDesktopScreenshot(
        pendingPage,
        testInfo.project.name,
        "student-notifications.png"
      );

      // Clear test queue tickets cleanly via staff and confirm realtime telemetry / snapshot on S1
      await signInAtLoginPage(staffPage, creds!.staffEmail, creds!.staffPassword, /\/staff/);
      const staffCard = staffPage.getByTestId("staff-queue-card").filter({
        has: staffPage.getByRole("heading", { name: queueName, exact: true }),
      });
      await staffCard.getByRole("link", { name: /Manage Queue Counter/i }).click();
      for (let i = 0; i < 3; i++) {
        await staffPage.getByRole("button", { name: "Call Next Student" }).click();
        if (i === 0) {
          await expect(
            s1Page
              .locator("section[aria-labelledby='active-tickets-heading']")
              .getByText("CALLED — GO TO COUNTER")
          ).toBeVisible({ timeout: 15_000 });
        }
        await staffPage.getByRole("button", { name: "Mark Completed" }).click();
      }

      expect(diagnostics.pageErrors).toEqual([]);
      expect(diagnostics.failedRequests).toEqual([]);
      expect(diagnostics.consoleErrors).toEqual([]);
    } finally {
      await adminActor.context.close();
      await staffActor.context.close();
      await pendingActor.context.close();
      await s1Actor.context.close();
      await s2Actor.context.close();
      await cleanupStagingQueuesByPrefix(createdPrefixes);
      if (disposablePendingUserId) {
        const serviceClient = getStagingAdminClient();
        await serviceClient?.auth.admin.deleteUser(disposablePendingUserId);
      } else {
        await resetSyntheticPendingStudent(multiActorCreds!.pendingStudentEmail);
      }
    }
  });
});
