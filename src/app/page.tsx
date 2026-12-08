import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Lock,
  RefreshCw,
  ShieldCheck,
  SkipForward,
  Ticket,
  UserCheck,
  Users,
} from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { HomepagePreview } from "@/components/marketing/homepage-preview";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import { getServerSessionContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "QueueCast — Less Waiting. More Getting Done.",
  description:
    "Smart Campus Queue Management System. Verified students join digital office queues remotely, track live turns, and get alerted two students ahead.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "QueueCast — Smart Campus Queue Management System",
    description:
      "Handcrafted campus queue coordination: verified student intake, live queue progress, two-ahead alerts, and role-scoped staff desks.",
    type: "website",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "QueueCast",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  description:
    "Smart Campus Queue Management System replacing physical office lines with verified digital queues, two-ahead alerts, and atomic counter control.",
};

const workflowStages = [
  {
    step: "01",
    badge: "Verification",
    pillClass: "bg-lavender",
    title: "Register & Verify ID",
    description:
      "Students sign up with their college email and Student ID. Administrators review and approve eligible campus accounts before queue access opens.",
  },
  {
    step: "02",
    badge: "Ticket Entry",
    pillClass: "bg-[#CCFBF1]",
    title: "Join Open Office Lines",
    description:
      "Approved students join active department queues from anywhere on campus—one active ticket per queue enforced safely in PostgreSQL.",
  },
  {
    step: "03",
    badge: "Turn Alert",
    pillClass: "bg-[#FEF3C7]",
    title: "Two-Ahead Notification",
    description:
      "When exactly two waiting peers remain ahead, QueueCast dispatches a single private turn alert so the student arrives on time.",
  },
  {
    step: "04",
    badge: "Counter Flow",
    pillClass: "bg-surface",
    title: "Serve, Complete, or Rejoin",
    description:
      "Assigned office staff call tickets atomically, mark turns complete, or flag no-shows cleanly—while skipped students rejoin at the back.",
  },
];

const waitingPainPoints = [
  "Overcrowded hallways outside Registrar, Financial Aid, and Advising offices between lectures",
  "No transparent indicator of how fast counters are moving or how many turns remain",
  "Lost turns and repeated waiting whenever students step away for class",
  "Manual paper sheets and ambiguous turn disputes at busy administrative desks",
];

const queueCastSolutions = [
  "Join active campus lines digitally only after administrator ID approval",
  "Follow committed serving order and remaining turns from phone or laptop",
  "Receive a dedicated notification when two students remain ahead of your ticket",
  "Process Call Next, Complete, and Skip states through locked server transactions",
];

const adminControls = [
  {
    icon: UserCheck,
    cardTone: "bg-lavender",
    tag: "Gatekeeping",
    title: "Student Verification Desk",
    description:
      "Inspect incoming Student ID registrations and move profiles from pending to approved or rejected—pending accounts remain blocked server-side.",
  },
  {
    icon: ClipboardCheck,
    cardTone: "bg-surface",
    tag: "Capacity",
    title: "Queue Activation & Setup",
    description:
      "Create department queues, open intake during office hours, and pause inactive windows so students never claim dead tickets.",
  },
  {
    icon: Users,
    cardTone: "bg-[#FEF3C7]",
    tag: "Permissions",
    title: "Scoped Staff Assignments",
    description:
      "Assign office staff to specific service counters so every desk operates strictly within its own authorized queues.",
  },
  {
    icon: Database,
    cardTone: "bg-[#CCFBF1]",
    tag: "Security",
    title: "Postgres RLS & Ticket Integrity",
    description:
      "Row Level Security and unique constraints enforce one active ticket per student per queue and zero unauthorized cross-role mutations.",
  },
];

export default async function HomePage() {
  const session = await getServerSessionContext();
  const sessionUser = session
    ? { fullName: session.profile.full_name, role: session.profile.role }
    : null;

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

                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                  <Link
                    href="/register"
                    className={getButtonClassName("primary", "lg", "w-full sm:w-auto")}
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/#how-it-works"
                    className={getButtonClassName("secondary", "lg", "w-full sm:w-auto")}
                  >
                    See How It Works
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

        {/* 2. THE CAMPUS WAITING PROBLEM (#about) */}
        <section id="about" className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <Badge variant="default">THE CAMPUS WAITING PROBLEM</Badge>
              <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Stop sacrificing class time to crowded office corridors
              </h2>
              <p className="text-base font-medium leading-relaxed text-muted-foreground">
                Administrative counters spike during add/drop, tuition deadlines, and document
                pickup. Physical queues waste hours because nobody knows how fast a line moves.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-12">
              {/* Without QueueCast Card */}
              <div className="rounded-3xl border-2 border-foreground bg-surface p-6 shadow-box sm:p-8 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-foreground/40 pb-4">
                  <h3 className="text-xl font-extrabold text-foreground">Physical Waiting Lines</h3>
                  <Badge variant="danger">Unpredictable</Badge>
                </div>
                <ul className="mt-5 space-y-3.5 text-sm font-medium leading-relaxed text-muted-foreground">
                  {waitingPainPoints.map((point) => (
                    <li key={point} className="flex items-start gap-3">
                      <span className="mt-1.5 inline-flex h-2.5 w-2.5 shrink-0 rounded-sm border border-foreground bg-danger/60" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* With QueueCast Card */}
              <div className="rounded-3xl border-2 border-foreground bg-lavender p-6 shadow-box sm:p-8 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-4">
                  <h3 className="text-xl font-extrabold text-foreground">QueueCast Digital Flow</h3>
                  <Badge variant="success">Coordinated</Badge>
                </div>
                <ul className="mt-5 space-y-3.5 text-sm font-semibold leading-relaxed text-foreground">
                  {queueCastSolutions.map((point) => (
                    <li key={point} className="flex items-start gap-3">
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

        {/* 3. HOW QUEUECAST WORKS (#how-it-works) — 4-Stage Connected Ticket Track */}
        <section
          id="how-it-works"
          className="border-y-2 border-foreground bg-surface py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl space-y-3">
                <Badge variant="lavender">HOW QUEUECAST WORKS</Badge>
                <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                  Four structured stages from signup to counter completion
                </h2>
              </div>
              <p className="max-w-sm text-sm font-medium text-muted-foreground">
                Backed by real server validation and PostgreSQL ordering rules at every step.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {workflowStages.map((stage) => (
                <article
                  key={stage.step}
                  className="flex flex-col justify-between rounded-2xl border-2 border-foreground bg-background p-5 shadow-box"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground font-mono text-sm font-black text-foreground shadow-box-sm ${stage.pillClass}`}
                      >
                        {stage.step}
                      </span>
                      <span className="rounded-lg border-2 border-foreground bg-surface px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-foreground">
                        {stage.badge}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-extrabold text-foreground">{stage.title}</h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">
                      {stage.description}
                    </p>
                  </div>
                  <div className="mt-5 border-t-2 border-dashed border-foreground/30 pt-3 font-mono text-[11px] font-bold text-foreground">
                    STAGE {stage.step} / 04
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4. STUDENT EXPERIENCE — Ticket Stub Feature Showcase */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              {/* Visual Ticket Stub Left */}
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-3xl border-2 border-foreground bg-surface shadow-box-lg">
                  <div className="flex items-center justify-between gap-2 border-b-2 border-foreground bg-lavender px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-foreground" aria-hidden="true" />
                      <span className="text-xs font-black uppercase tracking-wider text-foreground">
                        Student Ticket Specimen
                      </span>
                    </div>
                    <Badge variant="outline">Approved Profile</Badge>
                  </div>

                  <div className="space-y-4 p-5 sm:p-6">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border-2 border-foreground bg-background p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Ticket Number
                        </p>
                        <p className="mt-1 font-mono text-2xl font-black text-foreground">#A-018</p>
                      </div>
                      <div className="rounded-xl border-2 border-foreground bg-background p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Turns Ahead
                        </p>
                        <p className="mt-1 font-mono text-2xl font-black text-primary">2</p>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-xl border-2 border-foreground bg-surface p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                        <span className="text-muted-foreground">Ticket States &amp; Rejoin</span>
                        <span className="text-foreground">Queue History Tracked</span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Badge variant="lavender">Waiting</Badge>
                        <Badge variant="success">Completed</Badge>
                        <Badge variant="warning">Skipped -&gt; New End Ticket</Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-foreground bg-surface-muted px-5 py-3 text-xs font-bold text-foreground">
                    <span>Privacy Guard: Student ID Masked</span>
                    <span className="font-mono">1 Active Ticket / Queue</span>
                  </div>
                </div>
              </div>

              {/* Copy Right */}
              <div className="space-y-5 lg:col-span-6">
                <Badge variant="lavender">STUDENT EXPERIENCE</Badge>
                <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                  Walk in right on time, with full turn transparency
                </h2>
                <p className="text-base font-medium leading-relaxed text-muted-foreground">
                  Students register once, wait for administrator ID verification, and claim digital
                  tickets cleanly from anywhere on campus. Complete ticket history and live turn
                  updates remain visible without exposing peer PII.
                </p>
                <ul className="space-y-3 text-sm font-semibold text-foreground">
                  <li className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Duplicate ticket guards prevent claiming overlapping turns</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <RefreshCw
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>Missed turns mark as Skipped; rejoin assigns a fresh line ticket</span>
                  </li>
                </ul>
                <div className="pt-1">
                  <Link href="/register" className={getButtonClassName("accent", "md")}>
                    <span>Register as Student</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. STAFF EXPERIENCE — Reversed Desk Workflow Block */}
        <section className="border-t-2 border-foreground bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              {/* Copy Left */}
              <div className="space-y-5 lg:col-span-6">
                <Badge variant="success">STAFF EXPERIENCE</Badge>
                <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                  Focused service counters for assigned office staff
                </h2>
                <p className="text-base font-medium leading-relaxed text-muted-foreground">
                  Office staff see only the specific campus queues assigned to them. Calling the
                  next waiting student runs atomically on the server so concurrent desk clicks never
                  double-call or skip active turns accidentally.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border-2 border-foreground bg-background p-4 shadow-box-sm">
                    <p className="text-sm font-extrabold text-foreground">Assigned Scope Only</p>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">
                      Unassigned queues stay locked by server RBAC and Postgres policies.
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-foreground bg-background p-4 shadow-box-sm">
                    <p className="text-sm font-extrabold text-foreground">Clean Terminal States</p>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">
                      Completed tickets close permanently; Skipped turns follow strict rejoin order.
                    </p>
                  </div>
                </div>
              </div>

              {/* Staff Counter Visual Right */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border-2 border-foreground bg-background p-5 shadow-box-lg sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-3.5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Staff Workspace Sample
                      </p>
                      <p className="text-lg font-extrabold text-foreground">
                        Financial Aid · Counter A-02
                      </p>
                    </div>
                    <Badge variant="lavender">Staff Assigned</Badge>
                  </div>

                  <div className="mt-4 rounded-2xl border-2 border-foreground bg-surface p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Active Turn at Desk
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-black text-foreground">
                          Ticket #015
                        </p>
                      </div>
                      <Badge variant="success">Called</Badge>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground bg-foreground px-3 py-2.5 text-xs font-extrabold text-surface">
                        <span>Call Next</span>
                      </div>
                      <div className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground bg-[#CCFBF1] px-3 py-2.5 text-xs font-extrabold text-[#0F5132]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Complete</span>
                      </div>
                      <div className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-foreground bg-surface-muted px-3 py-2.5 text-xs font-extrabold text-foreground">
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>No-Show</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. ADMIN CONTROL (#features) — 2x2 Architectural Boxed Switchboard */}
        <section id="features" className="border-t-2 border-foreground py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <Badge variant="default">ADMIN CONTROL &amp; SECURITY</Badge>
              <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Full governance over campus queues, staff access, and verification
              </h2>
              <p className="text-base font-medium leading-relaxed text-muted-foreground">
                Every student verification gate, queue status switch, and staff permission lives
                inside administrator controls backed by server checks.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {adminControls.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className={`rounded-3xl border-2 border-foreground p-6 shadow-box sm:p-7 ${item.cardTone}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-2 border-foreground bg-surface text-foreground shadow-box-sm">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <Badge variant="outline">{item.tag}</Badge>
                    </div>
                    <h3 className="mt-5 text-xl font-extrabold text-foreground">{item.title}</h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-foreground/85">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. SMART NOTIFICATIONS & LIVE UPDATES */}
        <section className="px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="rounded-3xl border-2 border-foreground bg-lavender p-6 shadow-box-lg sm:p-10">
              <div className="grid items-center gap-8 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-6">
                  <Badge variant="outline">SMART NOTIFICATIONS &amp; LIVE UPDATES</Badge>
                  <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                    Two-ahead alerts fired straight from committed queue state
                  </h2>
                  <p className="text-sm font-semibold leading-relaxed text-foreground/85 sm:text-base">
                    Instead of constant hallway checking or noisy spam, QueueCast alerts each
                    student once when two turns remain ahead—using scoped channels that never leak
                    another student&apos;s identity.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-6">
                  <div className="rounded-2xl border-2 border-foreground bg-foreground p-3.5 text-surface shadow-box-sm">
                    <span className="font-mono text-xs font-bold text-lavender">#015</span>
                    <p className="mt-1 text-sm font-extrabold">Serving</p>
                    <p className="text-[11px] text-surface/75">At desk now</p>
                  </div>
                  <div className="rounded-2xl border-2 border-foreground bg-surface p-3.5 text-foreground shadow-box-sm">
                    <span className="font-mono text-xs font-bold text-primary">#016</span>
                    <p className="mt-1 text-sm font-extrabold">1 Ahead</p>
                    <p className="text-[11px] text-muted-foreground">Next up</p>
                  </div>
                  <div className="rounded-2xl border-2 border-foreground bg-surface p-3.5 text-foreground shadow-box-sm">
                    <span className="font-mono text-xs font-bold text-primary">#017</span>
                    <p className="mt-1 text-sm font-extrabold">Waiting</p>
                    <p className="text-[11px] text-muted-foreground">In order</p>
                  </div>
                  <div className="rounded-2xl border-2 border-foreground bg-[#CCFBF1] p-3.5 text-[#0F5132] shadow-box-sm">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold">
                      <span>#018</span>
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className="mt-1 text-sm font-extrabold">2 Ahead Alert</p>
                    <p className="text-[11px] font-semibold">Fired once</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. FINAL CTA */}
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
