import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EvaluatorDemoLogin } from "@/components/auth/evaluator-demo-login";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { RealtimeBadge } from "@/components/ui/realtime-badge";
import { StatusAlert } from "@/components/ui/status-alert";

describe("Shared UI primitives and EvaluatorDemoLogin", () => {
  it("renders accessible RealtimeBadge, PaginationControls, and StatusAlert states", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(
      <div>
        <RealtimeBadge status="subscribed" />
        <RealtimeBadge status="connecting" />
        <RealtimeBadge status="error" customLabels={{ error: "Offline Fallback" }} />
        <PaginationControls page={2} totalPages={4} onPageChange={onPageChange} />
        <StatusAlert variant="error" message="Validation failed" />
        <StatusAlert variant="success" message="Saved cleanly" />
      </div>
    );

    expect(screen.getByText("Live Sync Active")).toBeInTheDocument();
    expect(screen.getByText("Connecting Live...")).toBeInTheDocument();
    expect(screen.getByText("Offline Fallback")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Validation failed");
    expect(screen.getByRole("status")).toHaveTextContent("Saved cleanly");

    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("handles EvaluatorDemoLogin unavailable response cleanly and re-enables buttons", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            success: false,
            message: "Staff Demo is currently unavailable.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      render(<EvaluatorDemoLogin />);
      expect(screen.getByText("Student Demo")).toBeInTheDocument();
      expect(screen.getByText("Staff Demo")).toBeInTheDocument();
      expect(screen.getByText("Admin Demo")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Login as Staff" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent("Staff Demo is currently unavailable.");
      });
      expect(screen.getByRole("button", { name: "Login as Staff" })).toBeEnabled();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
