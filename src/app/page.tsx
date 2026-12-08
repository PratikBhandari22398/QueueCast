import * as React from "react";
import type { Metadata } from "next";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { getHeroPortalLabel, LANDING_JSON_LD } from "@/components/marketing/landing-data";
import { LandingCtaSection, LandingFaqSection } from "@/components/marketing/landing-faq-and-cta";
import { LandingDividerRibbon, LandingHero } from "@/components/marketing/landing-hero";
import {
  LandingAboutSection,
  LandingFeaturesSection,
  LandingWorkflowSection,
} from "@/components/marketing/landing-overview-sections";
import { LiveCampusQueuesSection } from "@/components/marketing/live-campus-queues";
import { RoleWalkthrough } from "@/components/marketing/role-walkthrough";
import { getDashboardPathForRole } from "@/lib/auth/guards";
import { getServerSessionContext } from "@/lib/auth/session";
import { getPublicLiveQueueBoard } from "@/services/queue-public.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "QueueCast — Less Waiting. More Getting Done.",
  description:
    "Smart Campus Queue Management System. Verified students join digital office queues remotely, track live turns, and get alerted two students ahead.",
  keywords: [
    "QueueCast",
    "smart campus queue management",
    "digital college queue",
    "student turn notifications",
    "campus office queue tracking",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "QueueCast — Smart Campus Queue Management System",
    description:
      "Handcrafted campus queue coordination: verified student intake, live queue progress, two-ahead alerts, and role-scoped staff desks.",
    url: "/",
    type: "website",
  },
};

/**
 * Public QueueCast landing page composing SEO metadata, hero, role walkthrough, and FAQs.
 */
export default async function HomePage(): Promise<React.ReactElement> {
  const [session, liveBoard] = await Promise.all([
    getServerSessionContext(),
    getPublicLiveQueueBoard(),
  ]);
  const sessionUser = session
    ? { id: session.profile.id, fullName: session.profile.full_name, role: session.profile.role }
    : null;
  const primaryCtaHref = session ? getDashboardPathForRole(session.profile.role) : "/register";
  const primaryCtaLabel = session ? getHeroPortalLabel(session.profile.role) : "Get Started";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(LANDING_JSON_LD) }}
      />
      <Navbar sessionUser={sessionUser} />

      <main id="main-content" className="flex-1">
        <LandingHero primaryCtaHref={primaryCtaHref} primaryCtaLabel={primaryCtaLabel} />
        <LandingDividerRibbon />
        <LiveCampusQueuesSection board={liveBoard} isAuthenticated={Boolean(session)} />
        <RoleWalkthrough />
        <LandingAboutSection />
        <LandingWorkflowSection />
        <LandingFeaturesSection />
        <LandingFaqSection />
        <LandingCtaSection />
      </main>

      <Footer />
    </>
  );
}
