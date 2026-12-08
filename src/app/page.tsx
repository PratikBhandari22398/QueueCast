import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { HomepagePreview } from "@/components/marketing/homepage-preview";
import { RoleWalkthrough } from "@/components/marketing/role-walkthrough";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import { getDashboardPathForRole } from "@/lib/auth/guards";
import { getServerSessionContext } from "@/lib/auth/session";
import type { UserRole } from "@/types";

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

const campusFaqs = [
  {
    question: "Who can join digital campus office queues on QueueCast?",
    answer:
      "Only registered students whose college Student ID and profile have been reviewed and approved by a campus administrator can join active office queues.",
  },
  {
    question: "When does QueueCast notify waiting students of their turn?",
    answer:
      "QueueCast sends a single deduplicated Two-Ahead Turn Alert straight from committed queue state when exactly two waiting students remain ahead of your ticket.",
  },
  {
    question: "What happens if a called student misses their counter turn?",
    answer:
      "Assigned office staff mark the ticket as Skipped / No-Show. To maintain strict FIFO fairness, rejoining issues a brand-new ticket placed at the end of the active queue.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "QueueCast",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      description:
        "Smart Campus Queue Management System replacing physical office lines with verified digital queues, two-ahead alerts, and atomic counter control.",
      featureList: [
        "Administrator Student ID Verification Gate",
        "One-Active-Ticket Server Enforcement Per Queue",
        "Two-Students-Ahead Real-Time Turn Notifications",
        "Role-Scoped Office Staff Counter Controls",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: campusFaqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    },
  ],
};

const workflowStages = [
  {
    step: "01",
    badge: "Verify",
    pillClass: "bg-lavender",
    title: "Register & Approve",
    description: "Students submit ID details; Admins approve queue access.",
  },
  {
    step: "02",
    badge: "Join",
    pillClass: "bg-[#CCFBF1]",
    title: "Claim Digital Ticket",
    description: "Approved students take 1 active ticket per open office queue.",
  },
  {
    step: "03",
    badge: "Alert",
    pillClass: "bg-[#FEF3C7]",
    title: "Two-Ahead Notify",
    description: "Automatic alert fires once when two students remain ahead.",
  },
  {
    step: "04",
    badge: "Serve",
    pillClass: "bg-surface",
    title: "Call, Complete, Rejoin",
    description: "Staff call in FIFO order; skipped turns rejoin at queue end.",
  },
];

const waitingPainPoints = [
  "Crowded corridors outside campus offices",
  "No visibility into serving speed or turn count",
  "Lost turns when stepping away for class",
];

const queueCastSolutions = [
  "Verified digital tickets with 1 active turn per queue",
  "Live counter tracking and private two-ahead alerts",
  "Atomic staff controls with fair end-of-line rejoin",
];

const adminControls = [
  {
    icon: UserCheck,
    cardTone: "bg-lavender",
    tag: "Gatekeeping",
    title: "Student ID Approval",
    description: "Pending accounts stay blocked server-side until verified by Admin.",
  },
  {
    icon: BellRing,
    cardTone: "bg-[#FEF3C7]",
    tag: "Realtime",
    title: "Two-Ahead Turn Alerts",
    description: "Students receive a single alert cleanly from committed queue state.",
  },
  {
    icon: ClipboardCheck,
    cardTone: "bg-surface",
    tag: "Counters",
    title: "Scoped Teacher Desks",
    description: "Staff call next, complete, or skip only on their assigned queues.",
  },
  {
    icon: Database,
    cardTone: "bg-[#CCFBF1]",
    tag: "Security",
    title: "Postgres RLS Integrity",
    description: "Unique ticket order, atomic transitions, and role-isolated records.",
  },
];

function getHeroPortalLabel(role: UserRole): string {
  switch (role) {
    case "admin":
      return "Open Admin Console";
    case "staff":
      return "Open Staff Desk";
    case "student":
      return "Open Student Portal";
  }
}

export default async function HomePage() {
  const session = await getServerSessionContext();
  const sessionUser = session
    ? { id: session.profile.id, fullName: session.profile.full_name, role: session.profile.role }
    : null;
  const primaryCtaHref = session ? getDashboardPathForRole(session.profile.role) : "/register";
  const primaryCtaLabel = session ? getHeroPortalLabel(session.profile.role) : "Get Started";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar sessionUser={sessionUser} />

      <main id="main-content" className="flex-1">
        {/* 1. HERO SECTION */}
        <section className="relative pb-14 pt-10 sm:pb-20 sm:pt-14 lg:pt-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-10">
              <div className="min-w-0 space-y-6 lg:col-span-6">
                <div className="inline-flex max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-lavender px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-foreground shadow-box-sm">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-foreground"
                    aria-hidden="true"
                  />
                  <span className="truncate">SMART CAMPUS QUEUE MANAGEMENT</span>
                </div>

                <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                  <span className="block">Less Waiting.</span>
                  <span className="mt-2 inline-block rounded-2xl border-2 border-foreground bg-lavender px-3.5 py-1 shadow-box">
                    More Getting Done.
                  </span>
                </h1>

                <p className="max-w-xl text-base font-medium leading-relaxed text-muted-foreground sm:text-lg">
                  QueueCast replaces congested campus hallways with verified digital lines. Students
                  join office queues remotely, follow live turns, and walk over only when two
                  students remain ahead.
                </p>

                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                  <Link
                    href={primaryCtaHref}
                    prefetch={false}
                    className={getButtonClassName(
                      "primary",
                      "lg",
                      "w-full whitespace-nowrap sm:w-auto"
                    )}
                  >
                    <span>{primaryCtaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/#how-it-works"
                    className={getButtonClassName(
                      "secondary",
                      "lg",
                      "w-full whitespace-nowrap sm:w-auto"
                    )}
                  >
                    See How It Works
                  </Link>
                  <Link
                    href="/#role-walkthrough"
                    className={getButtonClassName(
                      "outline",
                      "lg",
                      "w-full whitespace-nowrap sm:w-auto"
                    )}
                  >
                    3-Role Walkthrough
                  </Link>
                </div>

                <ul className="flex flex-wrap gap-2.5 pt-2">
                  <li className="inline-flex items-center gap-1.5 rounded-xl border-2 border-foreground bg-surface px-3 py-1.5 text-xs font-bold text-foreground shadow-box-sm">
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Live Queue Tracking</span>
                  </li>
                  <li className="inline-flex items-center gap-1.5 rounded-xl border-2 border-foreground bg-surface px-3 py-1.5 text-xs font-bold text-foreground shadow-box-sm">
                    <BellRing className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Smart Notifications</span>
                  </li>
                  <li className="inline-flex items-center gap-1.5 rounded-xl border-2 border-foreground bg-surface px-3 py-1.5 text-xs font-bold text-foreground shadow-box-sm">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Verified Students</span>
                  </li>
                </ul>
              </div>

              <div className="min-w-0 lg:col-span-6">
                <HomepagePreview />
              </div>
            </div>
          </div>
        </section>

        {/* Creative Section Divider Ribbon */}
        <div
          aria-hidden="true"
          className="border-y-2 border-foreground bg-lavender/80 px-4 py-3 text-center"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-extrabold uppercase tracking-wider text-foreground">
            <span>01 Student ID Check</span>
            <span>•</span>
            <span>02 Remote Queue Ticket</span>
            <span>•</span>
            <span>03 Two-Ahead Turn Alert</span>
            <span>•</span>
            <span>04 Atomic Staff Desks</span>
          </div>
        </div>

        {/* 2. INTERACTIVE 3-ROLE WALKTHROUGH (Sample Preview Only) */}
        <RoleWalkthrough />

        {/* 3. WHY QUEUECAST (#about) */}
        <section id="about" className="py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl space-y-2">
              <Badge variant="default">WHY QUEUECAST</Badge>
              <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Replace corridor waiting with clear turn flow
              </h2>
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-12">
              <div className="rounded-3xl border-2 border-foreground bg-surface p-6 shadow-box lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-foreground/40 pb-3">
                  <h3 className="text-lg font-extrabold text-foreground">Physical Waiting Lines</h3>
                  <Badge variant="danger">Unpredictable</Badge>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm font-medium text-muted-foreground">
                  {waitingPainPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span className="mt-1.5 inline-flex h-2.5 w-2.5 shrink-0 rounded-sm border border-foreground bg-danger/60" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-3xl border-2 border-foreground bg-lavender p-6 shadow-box lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-3">
                  <h3 className="text-lg font-extrabold text-foreground">QueueCast Digital Flow</h3>
                  <Badge variant="success">Coordinated</Badge>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm font-semibold text-foreground">
                  {queueCastSolutions.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 4. HOW QUEUECAST WORKS (#how-it-works) */}
        <section
          id="how-it-works"
          className="border-y-2 border-foreground bg-surface py-12 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl space-y-2">
              <Badge variant="lavender">HOW IT WORKS</Badge>
              <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Four simple steps from sign up to desk service
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {workflowStages.map((stage) => (
                <article
                  key={stage.step}
                  className="flex flex-col justify-between rounded-2xl border-2 border-foreground bg-background p-5 shadow-box-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-foreground font-mono text-sm font-black text-foreground ${stage.pillClass}`}
                      >
                        {stage.step}
                      </span>
                      <span className="rounded-lg border-2 border-foreground bg-surface px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-foreground">
                        {stage.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-foreground">{stage.title}</h3>
                    <p className="mt-1.5 text-sm font-medium text-muted-foreground">
                      {stage.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 5. PLATFORM HIGHLIGHTS (#features) */}
        <section id="features" className="border-b-2 border-foreground py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl space-y-2">
              <Badge variant="default">KEY FEATURES</Badge>
              <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Built for Students, Teachers, and Admins
              </h2>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {adminControls.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className={`rounded-3xl border-2 border-foreground p-6 shadow-box ${item.cardTone}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-surface text-foreground shadow-box-sm">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <Badge variant="outline">{item.tag}</Badge>
                    </div>
                    <h3 className="mt-4 text-lg font-extrabold text-foreground">{item.title}</h3>
                    <p className="mt-1.5 text-sm font-medium text-foreground/85">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8. CAMPUS FAQ (AEO / GEO) */}
        <section id="faq" className="py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2.5">
              <Badge variant="outline">FREQUENT QUESTIONS</Badge>
              <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                How QueueCast keeps campus lines fair and transparent
              </h2>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {campusFaqs.map((faq) => (
                <article
                  key={faq.question}
                  className="rounded-2xl border-2 border-foreground bg-surface p-5 shadow-box-sm"
                >
                  <h3 className="text-base font-extrabold text-foreground">{faq.question}</h3>
                  <p className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 9. FINAL CTA */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border-2 border-foreground bg-surface p-8 shadow-box-lg sm:p-12 lg:flex-row lg:items-center">
              <div className="max-w-xl space-y-3">
                <Badge variant="lavender">READY FOR CAMPUS</Badge>
                <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                  Bring calm, verified queue flow to your campus offices.
                </h2>
                <p className="text-sm font-medium leading-relaxed text-muted-foreground sm:text-base">
                  Register your student account for administrator approval, or sign in to open your
                  student, staff, or admin workspace.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link href="/register" className={getButtonClassName("primary", "lg", "sm:w-auto")}>
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/login" className={getButtonClassName("accent", "lg", "sm:w-auto")}>
                  Login
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 9. FOOTER */}
      <Footer />
    </>
  );
}
