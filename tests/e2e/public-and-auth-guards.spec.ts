import { expect, test } from "@playwright/test";

test.describe("Public Pages, Responsive Forms & Auth Route Protection", () => {
  test("renders public landing page cleanly with desktop and mobile primary navigation", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/QueueCast/i);
    await expect(page.locator("#main-content")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Less Waiting\.\s*More Getting Done\./i,
      })
    ).toBeVisible();

    const mainContent = page.locator("#main-content");
    await expect(mainContent.getByRole("link", { name: "Get Started" }).first()).toHaveAttribute(
      "href",
      "/register"
    );
    await expect(mainContent.getByRole("link", { name: "See How It Works" })).toHaveAttribute(
      "href",
      "/#how-it-works"
    );

    await expect(page.getByRole("tab", { name: "Student Ticket" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await page.getByRole("tab", { name: "Staff Call Next" }).click();
    await expect(page.getByText("Serving Ticket #016 · Window B-04")).toBeVisible();
    await page.getByRole("tab", { name: "Two-Ahead Alert" }).click();
    await expect(page.getByText("Committed State Two-Ahead Alert")).toBeVisible();
    await page.getByRole("tab", { name: "Student Ticket" }).click();
    await expect(page.getByText("Ticket #018 · Official Transcripts")).toBeVisible();

    const walkthroughSection = page.locator("#role-walkthrough");
    await expect(walkthroughSection.getByText("SAMPLE PREVIEW · NO LOGIN REQUIRED")).toBeVisible();
    await walkthroughSection.getByRole("tab", { name: "Teacher View" }).click();
    await expect(walkthroughSection.getByText("Office Staff / Teacher Counter Desk")).toBeVisible();
    await walkthroughSection.getByRole("button", { name: /Call Next/i }).click();
    await expect(walkthroughSection.getByText("Currently Serving: BON-018")).toBeVisible();
    await walkthroughSection.getByRole("tab", { name: "Admin View" }).click();
    await expect(walkthroughSection.getByText("Campus Administrator Console")).toBeVisible();
    await expect(walkthroughSection.getByText("ticket_called (queue_ticket)")).toBeVisible();
    await walkthroughSection.getByRole("tab", { name: "Student View" }).click();
    await walkthroughSection.getByRole("button", { name: /Skip \/ Rejoin/i }).click();
    await expect(walkthroughSection.getByText(/Rejoin issued BON-024 at line end/i)).toBeVisible();

    if (isMobile) {
      const mobileToggle = page.getByRole("button", { name: "Open navigation menu" });
      await expect(mobileToggle).toBeVisible();
      await expect(mobileToggle).toHaveAttribute("aria-expanded", "false");

      const desktopNav = page.getByRole("navigation", { name: "Primary navigation" });
      await expect(desktopNav).toBeHidden();

      await mobileToggle.click();

      const closeToggle = page.getByRole("button", { name: "Close navigation menu" });
      await expect(closeToggle).toBeVisible();
      await expect(closeToggle).toHaveAttribute("aria-expanded", "true");

      const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
      await expect(mobileNav).toBeVisible();
      await expect(mobileNav.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
      await expect(mobileNav.getByRole("link", { name: "How It Works" })).toHaveAttribute(
        "href",
        "/#how-it-works"
      );
      await expect(mobileNav.getByRole("link", { name: "Features" })).toHaveAttribute(
        "href",
        "/#features"
      );
      await expect(mobileNav.getByRole("link", { name: "About" })).toHaveAttribute(
        "href",
        "/#about"
      );
      await expect(mobileNav.getByRole("link", { name: "Login" })).toHaveAttribute(
        "href",
        "/login"
      );
      await expect(mobileNav.getByRole("link", { name: "Get Started" })).toHaveAttribute(
        "href",
        "/register"
      );

      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeHidden();

      const desktopNav = page.getByRole("navigation", { name: "Primary navigation" });
      await expect(desktopNav).toBeVisible();
      await expect(desktopNav.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
      await expect(desktopNav.getByRole("link", { name: "How It Works" })).toHaveAttribute(
        "href",
        "/#how-it-works"
      );
      await expect(desktopNav.getByRole("link", { name: "Features" })).toHaveAttribute(
        "href",
        "/#features"
      );
      await expect(desktopNav.getByRole("link", { name: "About" })).toHaveAttribute(
        "href",
        "/#about"
      );

      const banner = page.getByRole("banner");
      await expect(banner.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
      await expect(banner.getByRole("link", { name: "Get Started" })).toHaveAttribute(
        "href",
        "/register"
      );
    }

    const html = await page.content();
    expect(html).not.toContain("SUPABASE_SECRET_KEY");
    expect(html).not.toContain("service_role");
  });

  test("renders interactive login, registration, and forgot-password forms", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Sign in to QueueCast/i })).toBeVisible();
    await expect(page.getByLabel(/College Email/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign In/i })).toBeVisible();

    const evaluatorSection = page.locator("#evaluator-login");
    await expect(
      evaluatorSection.getByRole("heading", { name: /1-Click Evaluator Login/i })
    ).toBeVisible();
    await expect(
      evaluatorSection.getByText(
        "Explore QueueCast using dedicated demo accounts. Choose a role to enter the application instantly."
      )
    ).toBeVisible();
    await expect(evaluatorSection.getByRole("heading", { name: "Student Demo" })).toBeVisible();
    await expect(evaluatorSection.getByRole("heading", { name: "Staff Demo" })).toBeVisible();
    await expect(evaluatorSection.getByRole("heading", { name: "Admin Demo" })).toBeVisible();
    await expect(evaluatorSection.getByRole("button", { name: "Login as Student" })).toBeVisible();
    await expect(evaluatorSection.getByRole("button", { name: "Login as Staff" })).toBeVisible();
    await expect(evaluatorSection.getByRole("button", { name: "Login as Admin" })).toBeVisible();

    const loginHtml = await page.content();
    expect(loginHtml).not.toContain("DEMO_STUDENT_PASSWORD");
    expect(loginHtml).not.toContain("DEMO_STAFF_PASSWORD");
    expect(loginHtml).not.toContain("DEMO_ADMIN_PASSWORD");
    expect(loginHtml).not.toContain("SUPABASE_SECRET_KEY");

    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /Student Registration/i })).toBeVisible();
    await expect(page.getByLabel(/Full Name/i)).toBeVisible();
    await expect(page.getByLabel(/College Email/i)).toBeVisible();
    await expect(page.getByLabel(/College Student ID/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();
    await expect(page.getByText(/Already have an account\?/i)).toBeVisible();
    const demoLink = page.getByRole("link", { name: "Try 1-Click Demo Login" });
    await expect(demoLink).toHaveAttribute("href", "/login#evaluator-login");
    await demoLink.click();
    await expect(page).toHaveURL(/\/login#evaluator-login$/);
    await expect(page.getByRole("heading", { name: /1-Click Evaluator Login/i })).toBeVisible();

    await page.goto("/forgot-password");
    await expect(page.getByRole("heading", { name: /Forgot your password/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Send Password Reset Link/i })).toBeVisible();
  });

  test("redirects unauthenticated visitors away from all protected student, staff, and admin portals", async ({
    page,
  }) => {
    const protectedRoutes = [
      "/student",
      "/student/history",
      "/student/notifications",
      "/student/profile",
      "/staff",
      "/admin",
      "/admin/queues",
      "/admin/verifications",
      "/admin/users",
    ];

    for (const route of protectedRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(route)}`));
    }
  });
});
