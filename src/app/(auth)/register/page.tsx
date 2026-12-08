import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { getDashboardPathForRole } from "@/lib/auth/guards";
import { getServerSessionContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Student Registration",
  description:
    "Register your QueueCast student account with your college email and Student ID for administrator verification and digital queue access.",
  alternates: {
    canonical: "/register",
  },
  openGraph: {
    title: "Student Registration | QueueCast",
    description: "Register a QueueCast student account for administrator verification.",
    url: "/register",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default async function RegisterPage() {
  const session = await getServerSessionContext();
  if (session) {
    redirect(getDashboardPathForRole(session.profile.role));
  }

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
              Student Registration
            </h1>
            <CardDescription>
              Submit your college email and Student ID. An administrator will verify your account
              before queue access is enabled.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <RegisterForm />
          </CardContent>

          <CardFooter className="flex-col gap-2 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            <span>
              Already registered?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </span>
            <span>
              Already have an account?{" "}
              <Link
                href="/login#evaluator-login"
                className="font-semibold text-primary hover:underline"
              >
                Try 1-Click Demo Login
              </Link>
            </span>
          </CardFooter>
        </Card>
      </main>
      <Footer />
    </>
  );
}
