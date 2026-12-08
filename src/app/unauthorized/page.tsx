import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { getButtonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { getDashboardPathForRole } from "@/lib/auth/guards";
import { getServerSessionContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Access Restricted",
  description: "You do not have permission to access this QueueCast portal.",
  robots: { index: false, follow: false },
};

export default async function UnauthorizedPage() {
  const session = await getServerSessionContext();
  const homeHref = session ? getDashboardPathForRole(session.profile.role) : "/login";
  const homeLabel = session ? "Return to Your Portal" : "Sign In";

  const sessionUser = session
    ? { id: session.profile.id, fullName: session.profile.full_name, role: session.profile.role }
    : null;

  return (
    <>
      <Navbar sessionUser={sessionUser} />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6"
      >
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-2 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-danger/10 text-danger">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold leading-snug tracking-tight text-foreground">
              Access Restricted
            </h1>
            <CardDescription>
              Your current account role does not permit access to this route.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              QueueCast enforces role-based access controls across Student, Office Staff, and
              Administrator portals.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href={homeHref} className={getButtonClassName("primary", "md", "flex-1")}>
                {homeLabel}
              </Link>
              <Link href="/" className={getButtonClassName("outline", "md", "flex-1")}>
                Back Home
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </>
  );
}
