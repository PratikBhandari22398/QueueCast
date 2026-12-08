import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getButtonClassName } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6"
      >
        <div className="w-full max-w-md rounded-2xl border-2 border-foreground bg-surface p-8 text-center shadow-box">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">404</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">Page not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The page you requested does not exist or has been moved.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href="/" className={getButtonClassName("primary", "md")}>
              Return to QueueCast Home
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
