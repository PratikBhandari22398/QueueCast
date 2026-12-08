"use client";

import * as React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#F9F6EE] p-6 text-[#111113]">
        <main className="w-full max-w-md rounded-2xl border-2 border-[#111113] bg-white p-8 text-center shadow-[4px_4px_0_0_#111113]">
          <h1 className="text-xl font-bold">Application Error</h1>
          <p className="mt-2 text-sm text-[#4E4E55]">
            QueueCast encountered an unexpected error rendering this page. Please retry cleanly.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 inline-flex min-h-10 items-center justify-center rounded-xl border-2 border-[#111113] bg-[#5E1DD0] px-4 py-2 text-sm font-semibold text-white"
          >
            Reload Application
          </button>
        </main>
      </body>
    </html>
  );
}
