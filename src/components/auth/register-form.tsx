"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [collegeEmail, setCollegeEmail] = React.useState("");
  const [studentIdNumber, setStudentIdNumber] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] = React.useState<{
    emailConfirmationRequired: boolean;
    message: string;
  } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          collegeEmail: collegeEmail.trim(),
          studentIdNumber: studentIdNumber.trim(),
          department: department.trim() || undefined,
          password,
        }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: {
          emailConfirmationRequired?: boolean;
        };
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(
          payload.message ?? "Unable to register account. Please review your details."
        );
        setSubmitting(false);
        return;
      }

      const emailConfirmationRequired = Boolean(payload.data?.emailConfirmationRequired);
      if (!emailConfirmationRequired) {
        router.push("/student/profile");
        router.refresh();
        return;
      }

      setConfirmationResult({
        emailConfirmationRequired: true,
        message:
          payload.message ??
          "Registration submitted. Please check your college email to confirm your address, then wait for administrator approval.",
      });
      setSubmitting(false);
    } catch {
      setErrorMessage("Network error while registering. Please try again.");
      setSubmitting(false);
    }
  }

  if (confirmationResult) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-lg border border-success/30 bg-success/10 p-4 text-sm text-foreground"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-foreground">Registration Submitted</p>
            <p className="text-muted-foreground">{confirmationResult.message}</p>
          </div>
        </div>
        <div className="pt-1">
          <Link href="/login" className="text-sm font-medium text-primary hover:underline">
            Proceed to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} aria-label="Student registration form">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="register-name">Full Name</Label>
        <Input
          id="register-name"
          name="fullName"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Enter your full name"
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-email">College Email</Label>
        <Input
          id="register-email"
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
        <Label htmlFor="register-student-id">College Student ID</Label>
        <Input
          id="register-student-id"
          name="studentIdNumber"
          required
          minLength={3}
          maxLength={64}
          value={studentIdNumber}
          onChange={(e) => setStudentIdNumber(e.target.value)}
          placeholder="e.g., CS2026-0142"
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-department">Department (Optional)</Label>
        <Input
          id="register-department"
          name="department"
          maxLength={120}
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          placeholder="e.g., Computer Science"
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-password">Password</Label>
        <Input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          disabled={submitting}
        />
      </div>

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Creating account..." : "Submit Registration"}
      </Button>
    </form>
  );
}
