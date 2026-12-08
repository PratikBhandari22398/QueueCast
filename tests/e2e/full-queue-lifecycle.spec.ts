import { expect, test, type Page } from "@playwright/test";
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

async function signInAtLoginPage(page: Page, email: string, password: string, expectedUrl: RegExp) {
  await page.goto("/login");
  await page.getByLabel("College Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(expectedUrl);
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
  assertStagingOnlyE2EEnvironment();
  const stagingUrl = process.env.TEST_SUPABASE_URL?.trim();
  const stagingSecret = process.env.TEST_SUPABASE_SECRET_KEY?.trim();
  if (!stagingUrl || !stagingSecret || prefixes.length === 0) {
    return;
  }

  const serviceClient = createClient<Database>(stagingUrl, stagingSecret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: queues } = await serviceClient
    .from("queues")
    .select("id, ticket_prefix")
    .in("ticket_prefix", prefixes);

  for (const queue of queues ?? []) {
    await serviceClient.from("queues").update({ current_ticket_id: null }).eq("id", queue.id);
    await serviceClient.from("queues").delete().eq("id", queue.id);
  }
}

test.describe("Multi-Role QueueCast End-to-End Workflows (Isolated Staging Env)", () => {
  test("Cross-role RBAC, queue setup, join, call-next, completion, skip, rejoin, notifications, and sign-out", async ({
    browser,
    isMobile,
  }) => {
    test.skip(!creds, `Missing staging E2E credentials: ${missingCoreVars.join(", ")}`);

    const uniqueSuffix = `${isMobile ? "M" : "D"}${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const queuePrefix = `E2${uniqueSuffix}`;
    const queueName = `E2E Counter ${uniqueSuffix}`;
    const createdPrefixes: string[] = [queuePrefix];

    const adminContext = await browser.newContext();
    const staffContext = await browser.newContext();
    const studentContext = await browser.newContext();

    const adminPage = await adminContext.newPage();
    const staffPage = await staffContext.newPage();
    const studentPage = await studentContext.newPage();

    try {
      // 1. Admin creates an isolated active queue and assigns staging staff
      await signInAtLoginPage(adminPage, creds!.adminEmail, creds!.adminPassword, /\/admin/);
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

      await staffPage.goto("/staff");
      const staffQueueCard = staffPage.locator("div.rounded-xl", {
        has: staffPage.getByRole("heading", { name: queueName, exact: true }),
      });
      await staffQueueCard.getByRole("link", { name: /Manage Queue Counter/i }).click();
      await expect(staffPage).toHaveURL(/\/staff\/queues\//);
      await expect(staffPage.getByRole("heading", { name: queueName })).toBeVisible();

      // 3. Approved student signs in, verifies staff/admin RBAC blocks, joins queue -> called -> completed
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
      const studentQueueCard = availableSection.locator("div.rounded-xl", {
        has: availableSection.getByRole("heading", { name: queueName, exact: true }),
      });
      await studentQueueCard.getByRole("button", { name: "Join Queue" }).click();
      await expect(studentPage.getByRole("status")).toContainText(`${queuePrefix}-001`);

      await staffPage.getByRole("button", { name: "Refresh" }).click();
      await staffPage.getByRole("button", { name: "Call Next Student" }).click();
      await expect(staffPage.getByText(`${queuePrefix}-001`)).toBeVisible();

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
      await skippedSection.getByRole("button", { name: "Rejoin Queue" }).click();
      await expect(studentPage.getByRole("status")).toContainText(`${queuePrefix}-003`);

      await staffPage.getByRole("button", { name: "Refresh" }).click();
      await staffPage.getByRole("button", { name: "Call Next Student" }).click();
      await staffPage.getByRole("button", { name: "Mark Completed" }).click();

      // 5. Verify notification center, ticket history, profile, and logout session invalidation
      await studentPage.goto("/student/notifications");
      await expect(studentPage.getByRole("heading", { name: /Notifications/i })).toBeVisible();
      await expect(
        studentPage.getByText(/Skipped \/ No-Show|Turn Called|Completed/i).first()
      ).toBeVisible();

      await studentPage.goto("/student/history");
      await expect(studentPage.getByRole("heading", { name: /Ticket History/i })).toBeVisible();
      await expect(studentPage.getByText(`${queuePrefix}-003`)).toBeVisible();

      await studentPage.goto("/student/profile");
      await expect(
        studentPage.getByRole("heading", { name: /Profile & Verification/i })
      ).toBeVisible();

      await signOutFromPortal(studentPage, isMobile);
      await studentPage.goto("/student/history");
      await expect(studentPage).toHaveURL(/\/login/);
    } finally {
      await adminContext.close();
      await staffContext.close();
      await studentContext.close();
      await cleanupStagingQueuesByPrefix(createdPrefixes);
    }
  });

  test("Admin approval of pending student and two-ahead turn notification workflow", async ({
    browser,
    isMobile,
  }) => {
    test.skip(
      !creds || !multiActorCreds,
      `Missing multi-actor staging E2E credentials: ${missingMultiVars.join(", ")}`
    );

    const uniqueSuffix = `${isMobile ? "M" : "D"}${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const queuePrefix = `T2${uniqueSuffix}`;
    const queueName = `E2E Two-Ahead ${uniqueSuffix}`;
    const createdPrefixes: string[] = [queuePrefix];

    const adminContext = await browser.newContext();
    const staffContext = await browser.newContext();
    const pendingContext = await browser.newContext();
    const s1Context = await browser.newContext();
    const s2Context = await browser.newContext();

    const adminPage = await adminContext.newPage();
    const staffPage = await staffContext.newPage();
    const pendingPage = await pendingContext.newPage();
    const s1Page = await s1Context.newPage();
    const s2Page = await s2Context.newPage();

    try {
      // 1. Pending student verifies pending status gate before approval
      await signInAtLoginPage(
        pendingPage,
        multiActorCreds!.pendingStudentEmail,
        multiActorCreds!.pendingStudentPassword,
        /\/student/
      );
      await expect(pendingPage.getByText(/Pending/i).first()).toBeVisible();

      // 2. Admin approves pending registration and provisions active queue + staff assignment
      await signInAtLoginPage(adminPage, creds!.adminEmail, creds!.adminPassword, /\/admin/);
      await adminPage.goto("/admin/verifications");
      const verificationCard = adminPage.locator("article", {
        hasText: multiActorCreds!.pendingStudentEmail,
      });
      await verificationCard.getByRole("button", { name: "Approve" }).click();
      await expect(adminPage.getByRole("status")).toContainText("Approved registration for");

      await adminPage.goto("/admin/queues");
      await adminPage.getByLabel("Queue Name").fill(queueName);
      await adminPage.getByLabel("Office Location / Name").fill("E2E Two-Ahead Office");
      await adminPage.getByLabel(/Ticket Prefix/i).fill(queuePrefix);
      await adminPage.getByLabel(/Activate queue immediately/i).check();
      await adminPage.getByRole("button", { name: "Create Queue" }).click();

      const queueArticle = adminPage.locator("article", { hasText: queueName });
      const staffSelect = queueArticle.locator("select");
      const staffOptionValue = await staffSelect
        .locator("option", { hasText: creds!.staffEmail })
        .getAttribute("value");
      await staffSelect.selectOption(staffOptionValue!);
      await queueArticle.getByRole("button", { name: "Assign Staff" }).click();

      // 3. Three students join sequentially -> 3rd student (newly approved) receives two_ahead alert
      await signInAtLoginPage(s1Page, creds!.studentEmail, creds!.studentPassword, /\/student/);
      await s1Page
        .locator("section[aria-labelledby='available-queues-heading'] div.rounded-xl", {
          hasText: queueName,
        })
        .getByRole("button", { name: "Join Queue" })
        .click();
      await expect(s1Page.getByRole("status")).toContainText(`${queuePrefix}-001`);

      await signInAtLoginPage(
        s2Page,
        multiActorCreds!.student2Email,
        multiActorCreds!.student2Password,
        /\/student/
      );
      await s2Page
        .locator("section[aria-labelledby='available-queues-heading'] div.rounded-xl", {
          hasText: queueName,
        })
        .getByRole("button", { name: "Join Queue" })
        .click();
      await expect(s2Page.getByRole("status")).toContainText(`${queuePrefix}-002`);

      await pendingPage.goto("/student");
      await pendingPage
        .locator("section[aria-labelledby='available-queues-heading'] div.rounded-xl", {
          hasText: queueName,
        })
        .getByRole("button", { name: "Join Queue" })
        .click();
      await expect(pendingPage.getByRole("status")).toContainText(`${queuePrefix}-003`);

      await pendingPage.goto("/student/notifications");
      await expect(pendingPage.getByText(/Two Ahead Alert/i).first()).toBeVisible();
      await expect(pendingPage.getByText(/Two students remain ahead/i).first()).toBeVisible();

      // Clear test queue tickets cleanly via staff
      await signInAtLoginPage(staffPage, creds!.staffEmail, creds!.staffPassword, /\/staff/);
      const card = staffPage.locator("div.rounded-xl", {
        has: staffPage.getByRole("heading", { name: queueName, exact: true }),
      });
      await card.getByRole("link", { name: /Manage Queue Counter/i }).click();
      for (let i = 0; i < 3; i++) {
        await staffPage.getByRole("button", { name: "Call Next Student" }).click();
        await staffPage.getByRole("button", { name: "Mark Completed" }).click();
      }
    } finally {
      await adminContext.close();
      await staffContext.close();
      await pendingContext.close();
      await s1Context.close();
      await s2Context.close();
      await cleanupStagingQueuesByPrefix(createdPrefixes);
    }
  });
});
