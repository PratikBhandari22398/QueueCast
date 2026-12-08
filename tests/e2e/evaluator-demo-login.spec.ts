import { expect, test, type Page, type Route } from "@playwright/test";
import { assertStagingOnlyE2EEnvironment } from "./helpers/test-env";

assertStagingOnlyE2EEnvironment();

const hasIsolatedDemoCredentials =
  process.env.DEMO_LOGIN_ENABLED === "true" &&
  Boolean(process.env.DEMO_STUDENT_EMAIL?.trim()) &&
  Boolean(process.env.DEMO_STUDENT_PASSWORD?.trim()) &&
  Boolean(process.env.DEMO_STAFF_EMAIL?.trim()) &&
  Boolean(process.env.DEMO_STAFF_PASSWORD?.trim()) &&
  Boolean(process.env.DEMO_ADMIN_EMAIL?.trim()) &&
  Boolean(process.env.DEMO_ADMIN_PASSWORD?.trim());

interface RoleTestSpec {
  role: "student" | "staff" | "admin";
  label: string;
  buttonName: string;
  loadingText: string;
  portalRoot: string;
  expectedUrl: RegExp;
  expectedHeading: RegExp;
  allowedRoutes: readonly string[];
  blockedRoutes: readonly string[];
}

const ROLE_TEST_SPECS: readonly RoleTestSpec[] = [
  {
    role: "student",
    label: "Student Demo",
    buttonName: "Login as Student",
    loadingText: "Signing in as Student...",
    portalRoot: "/student",
    expectedUrl: /\/student$/,
    expectedHeading: /Student Queue Dashboard/i,
    allowedRoutes: ["/student", "/student/history", "/student/notifications", "/student/profile"],
    blockedRoutes: ["/staff", "/admin"],
  },
  {
    role: "staff",
    label: "Staff Demo",
    buttonName: "Login as Staff",
    loadingText: "Signing in as Staff...",
    portalRoot: "/staff",
    expectedUrl: /\/staff$/,
    expectedHeading: /Office Staff Counter Workspace/i,
    allowedRoutes: ["/staff"],
    blockedRoutes: ["/student", "/admin"],
  },
  {
    role: "admin",
    label: "Admin Demo",
    buttonName: "Login as Admin",
    loadingText: "Signing in as Admin...",
    portalRoot: "/admin",
    expectedUrl: /\/admin$/,
    expectedHeading: /Administrator Console/i,
    allowedRoutes: ["/admin", "/admin/queues", "/admin/verifications", "/admin/users"],
    blockedRoutes: ["/student", "/staff"],
  },
];

async function signOutFromDashboard(page: Page, isMobile: boolean): Promise<void> {
  await page.waitForLoadState("load");
  if (isMobile) {
    const mobileToggle = page.getByRole("button", { name: "Open portal menu" });
    const mobileNav = page.locator("#portal-mobile-nav");
    await expect(async () => {
      const expanded = await mobileToggle.getAttribute("aria-expanded");
      if (expanded !== "true" && (await mobileToggle.isVisible())) {
        await mobileToggle.click();
      }
      await expect(mobileNav).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });
    await mobileNav.getByRole("button", { name: /Sign Out/i }).click();
  } else {
    await page
      .getByRole("banner")
      .getByRole("button", { name: /Sign Out/i })
      .click();
  }
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
}

test.describe("1-Click Evaluator Login & Role Security (Isolated Staging)", () => {
  test.skip(
    !hasIsolatedDemoCredentials,
    "Requires isolated DEMO_LOGIN_ENABLED=true and DEMO_{STUDENT,STAFF,ADMIN}_{EMAIL,PASSWORD} env vars."
  );

  for (const flow of ROLE_TEST_SPECS) {
    test(`${flow.label}: authenticates via 1-click button, verifies loading state, RBAC, and logout`, async ({
      page,
      isMobile,
    }) => {
      test.setTimeout(60_000);

      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const leakedSecrets = [
        process.env.DEMO_STUDENT_PASSWORD!,
        process.env.DEMO_STAFF_PASSWORD!,
        process.env.DEMO_ADMIN_PASSWORD!,
      ];

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        pageErrors.push(err.message);
      });

      await page.goto("/login");

      const loginOverflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(loginOverflow.scrollWidth).toBeLessThanOrEqual(loginOverflow.innerWidth);

      const html = await page.content();
      for (const secret of leakedSecrets) {
        expect(html).not.toContain(secret);
      }

      let demoRequestsSeen = 0;
      const delayHandler = async (route: Route) => {
        demoRequestsSeen += 1;
        await new Promise((resolve) => setTimeout(resolve, 250));
        await route.continue();
      };
      await page.route("**/api/v1/auth/demo-login", delayHandler);

      const section = page.locator("#evaluator-login");
      const targetButton = section.getByRole("button", { name: flow.buttonName });
      await expect(targetButton).toBeEnabled();
      await targetButton.click();

      const loadingButton = section.getByRole("button", { name: flow.loadingText });
      await expect(loadingButton).toBeDisabled();
      for (const other of ROLE_TEST_SPECS) {
        if (other.role !== flow.role) {
          await expect(section.getByRole("button", { name: other.buttonName })).toBeDisabled();
        }
      }

      // Attempt forced click while disabled to ensure duplicate requests are blocked
      await loadingButton.click({ force: true });
      await expect(page).toHaveURL(flow.expectedUrl, { timeout: 20_000 });
      await page.unroute("**/api/v1/auth/demo-login", delayHandler);
      expect(demoRequestsSeen).toBe(1);

      await expect(
        page.getByRole("heading", { level: 1, name: flow.expectedHeading })
      ).toBeVisible();

      const sessionCheck = await page.evaluate(async () => {
        const res = await fetch("/api/v1/auth/session", { cache: "no-store" });
        return res.json() as Promise<{ success: boolean; data?: { user?: { role: string } } }>;
      });
      expect(sessionCheck.success).toBe(true);
      expect(sessionCheck.data?.user?.role).toBe(flow.role);

      for (const allowedRoute of flow.allowedRoutes) {
        await page.goto(allowedRoute);
        await expect(page).toHaveURL(new RegExp(`${allowedRoute}$`));
      }

      for (const blockedRoute of flow.blockedRoutes) {
        await page.goto(blockedRoute);
        await expect(page).toHaveURL(/\/unauthorized$/);
      }

      await page.goto(flow.portalRoot);
      await signOutFromDashboard(page, isMobile);

      await page.goto(flow.portalRoot);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?next=${encodeURIComponent(flow.portalRoot)}`)
      );

      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }

  test("preserves normal email/password login, registration flow validation + demo link, and unavailable demo error handling", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(60_000);

    await page.goto("/login");

    // 1. Unavailable / error state banner cleanly recovers buttons
    await page.route("**/api/v1/auth/demo-login", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: "AppError",
          message:
            "Student Demo is currently unavailable. Please configure isolated demo account credentials on the server or sign in manually.",
          code: "CONFIGURATION_ERROR",
        }),
      });
    });

    const section = page.locator("#evaluator-login");
    await section.getByRole("button", { name: "Login as Student" }).click();
    await expect(section.getByRole("alert")).toContainText(
      /Student Demo is currently unavailable/i
    );
    await expect(section.getByRole("button", { name: "Login as Student" })).toBeEnabled();
    await page.unroute("**/api/v1/auth/demo-login");

    // 2. Normal email/password login still works
    await page.getByLabel("College Email").fill(process.env.DEMO_STUDENT_EMAIL!);
    await page.getByLabel("Password").fill(process.env.DEMO_STUDENT_PASSWORD!);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/student$/, { timeout: 20_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: /Student Queue Dashboard/i })
    ).toBeVisible();
    await signOutFromDashboard(page, isMobile);

    // 3. Registration workflow & evaluator link intact
    await page.goto("/register");
    const regOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(regOverflow.scrollWidth).toBeLessThanOrEqual(regOverflow.innerWidth);

    await page.getByLabel("Full Name").fill("Validation Check Student");
    await page.getByLabel("College Email").fill("invalid-email-format");
    await page.getByLabel("College Student ID").fill("CS2026-9999");
    await page.getByLabel("Password").fill("StrongPass123!");
    await expect(page.getByRole("button", { name: "Submit Registration" })).toBeEnabled();

    await page.getByRole("link", { name: "Try 1-Click Demo Login" }).click();
    await expect(page).toHaveURL(/\/login#evaluator-login$/);
    await expect(page.getByRole("heading", { name: /1-Click Evaluator Login/i })).toBeVisible();
  });
});
