"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ProfileEditorProps {
  initialFullName: string;
  collegeEmail: string;
}

export function ProfileEditor({ initialFullName, collegeEmail }: ProfileEditorProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialFullName);
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch("/api/v1/students/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullName.trim() }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { profile?: { fullName: string } };
      };

      if (!response.ok || !payload.success) {
        setErrorMessage(payload.message ?? "Unable to save profile changes.");
        setSaving(false);
        return;
      }

      if (payload.data?.profile?.fullName) {
        setFullName(payload.data.profile.fullName);
      }
      setSuccessMessage("Your profile has been updated.");
      setSaving(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating your profile.");
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} aria-label="Update student profile">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="profile-full-name">Full Name</Label>
        <Input
          id="profile-full-name"
          name="fullName"
          required
          minLength={2}
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          disabled={saving}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-email">College Email (Read-only)</Label>
        <Input id="profile-email" value={collegeEmail} disabled readOnly />
      </div>

      <Button type="submit" disabled={saving || fullName.trim() === initialFullName}>
        {saving ? "Saving changes..." : "Save Profile"}
      </Button>
    </form>
  );
}
