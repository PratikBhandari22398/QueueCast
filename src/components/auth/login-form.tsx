"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface LoginFormProps {
  nextPath?: string | null;
  initialBanner?: {
    type: "error" | "success";
    message: string;
  } | null;
}

export function LoginForm({ nextPath, initialBanner }: LoginFormProps) {
  const router = useRouter();
  const [collegeEmail, setCollegeEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(
    initialBanner?.type === "error" ? initialBanner.message : null
  );
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    initialBanner?.type === "success" ? initialBanner.message : null
  );
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collegeEmail: collegeEmail.trim(),
          password,
        }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { redirectTo?: string };
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to sign in. Please verify your credentials.");
        setSubmitting(false);
        return;
      }

      const destination = nextPath || payload.data?.redirectTo || "/student";
      router.push(destination);
      router.refresh();
    } catch {
      setErrorMessage("Network error while signing in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} aria-label="Sign in form">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="login-email">College Email</Label>
        <Input
          id="login-email"
          name="collegeEmail"
          type="email"
          autoComplete="email"
          required
          value={collegeEmail}
          onChange={(e) => setCollegeEmail(e.target.value)}
          placeholder="student@college.edu"
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="login-password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          disabled={submitting}
        />
      </div>

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Signing in..." : "Sign In"}
      </Button>
    </form>
  );
}
