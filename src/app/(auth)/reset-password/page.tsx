import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { getAuthenticatedSupabaseUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Set a new password for your QueueCast account.",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const user = await getAuthenticatedSupabaseUser();

  return (
    <>
      <Navbar />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6"
      >
        <Card className="w-full max-w-md">
          <CardHeader>
            <h1 className="text-2xl font-semibold leading-snug tracking-tight text-foreground">
              Set a new password
            </h1>
            <CardDescription>
              {user
                ? "Choose a strong new password for your QueueCast account."
                : "Your reset session is missing or has expired."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {user ? (
              <ResetPasswordForm />
            ) : (
              <div className="space-y-4 text-sm text-muted-foreground">
                <p>
                  Please request a fresh password reset link from your college email before setting
                  a new password.
                </p>
                <Link
                  href="/forgot-password"
                  className={getButtonClassName("primary", "md", "w-full")}
                >
                  Request Reset Link
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </>
  );
}
