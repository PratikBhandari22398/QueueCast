import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { EvaluatorDemoLogin } from "@/components/auth/evaluator-demo-login";
import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { getDashboardPathForRole, sanitizeRedirectPath } from "@/lib/auth/guards";
import { getServerSessionContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to QueueCast to access your verified student queue portal, assigned office staff desk, or campus administrator console.",
  alternates: {
    canonical: "/login",
  },
  openGraph: {
    title: "Sign In | QueueCast",
    description:
      "Access your QueueCast student queue portal, office counter workspace, or admin console.",
    url: "/login",
    type: "website",
  },
  robots: { index: true, follow: true },
};

const ERROR_BANNER_MESSAGES: Record<string, string> = {
  missing_auth_code: "The authentication callback link is missing a verification code.",
  auth_callback_failed:
    "Your verification or password reset link is invalid or expired. Please request a new one.",
  registration_conflict:
    "Your email or Student ID conflicts with an existing registration. Contact support for help.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; reset?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSessionContext();

  if (session && !params.error) {
    redirect(getDashboardPathForRole(session.profile.role));
  }

  const nextPath = params.next ? sanitizeRedirectPath(params.next, "/student") : null;
  let initialBanner: { type: "error" | "success"; message: string } | null = null;

  const mappedError = params.error ? ERROR_BANNER_MESSAGES[params.error] : undefined;
  if (mappedError) {
    initialBanner = { type: "error", message: mappedError };
  } else if (params.reset === "success") {
    initialBanner = {
      type: "success",
      message: "Password updated successfully. Sign in with your new password.",
    };
  }

  return (
    <>
      <Navbar />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="mx-auto grid w-full max-w-6xl items-start gap-6 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
          <Card className="w-full">
            <CardHeader>
              <h1 className="text-2xl font-semibold leading-snug tracking-tight text-foreground">
                Sign in to QueueCast
              </h1>
              <CardDescription>
                Access your student queue portal, office counter workspace, or admin console.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <LoginForm nextPath={nextPath} initialBanner={initialBanner} />
            </CardContent>

            <CardFooter className="justify-center border-t border-border pt-4 text-sm text-muted-foreground">
              <span>
                New student?{" "}
                <Link href="/register" className="font-medium text-primary hover:underline">
                  Register here
                </Link>
              </span>
            </CardFooter>
          </Card>

          <EvaluatorDemoLogin />
        </div>
      </main>
      <Footer />
    </>
  );
}
