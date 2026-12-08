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

    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /Student Registration/i })).toBeVisible();
    await expect(page.getByLabel(/Full Name/i)).toBeVisible();
    await expect(page.getByLabel(/College Email/i)).toBeVisible();
    await expect(page.getByLabel(/College Student ID/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();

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
