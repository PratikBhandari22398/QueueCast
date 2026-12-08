import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/",
  refresh: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({
    refresh: mocks.refresh,
    push: mocks.push,
    replace: vi.fn(),
  }),
}));

import { Navbar } from "@/components/layout/navbar";
import { RoleWalkthrough } from "@/components/marketing/role-walkthrough";

describe("RoleWalkthrough & Navbar characterization tests", () => {
  afterEach(() => {
    document.cookie = "sb-staging-auth-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("switches roles and advances flow steps in RoleWalkthrough preview", () => {
    render(<RoleWalkthrough />);

    expect(screen.getByText(/SAMPLE PREVIEW · NO LOGIN REQUIRED/i)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Student View/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByText("Verified Student Portal")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Teacher View/i }));
    expect(screen.getByRole("tab", { name: /Teacher View/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByText("Office Staff / Teacher Counter Desk")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Admin View/i }));
    expect(screen.getByRole("tab", { name: /Admin View/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByText("Campus Administrator Console")).toBeInTheDocument();

    const stepButton = screen.getByRole("button", { name: /Simulate Next Step/i });
    expect(stepButton).toHaveTextContent("01/05");
    fireEvent.click(stepButton);
    expect(stepButton).toHaveTextContent("02/05");
  });

  it("renders unauthenticated CTAs, toggles mobile drawer, and closes on Escape in Navbar", () => {
    mocks.pathname = "/";
    render(<Navbar sessionUser={null} />);

    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/register");

    const toggle = screen.getByRole("button", { name: /Open navigation menu/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById("mobile-nav-menu")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.getElementById("mobile-nav-menu")).not.toBeInTheDocument();
  });

  it("renders authenticated session portal shortcut and Sign Out action in Navbar", () => {
    document.cookie = "sb-staging-auth-token=active; path=/";
    mocks.pathname = "/login";
    render(
      <Navbar
        sessionUser={{
          id: "u-staff",
          fullName: "Neha Kulkarni",
          role: "staff",
        }}
      />
    );

    expect(screen.getByRole("link", { name: "Staff Desk" })).toHaveAttribute("href", "/staff");
    expect(screen.getByRole("button", { name: /Sign Out/i })).toBeEnabled();
  });
});
