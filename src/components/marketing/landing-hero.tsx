import * as React from "react";
import Link from "next/link";
import { ArrowRight, BellRing, Check, ShieldCheck } from "lucide-react";
import { HomepagePreview } from "@/components/marketing/homepage-preview";
import { getButtonClassName } from "@/components/ui/button";

function HeroCtaButtons({
  primaryCtaHref,
  primaryCtaLabel,
}: {
  primaryCtaHref: string;
  primaryCtaLabel: string;
}): React.ReactElement {
  return (
    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
      <Link
        href={primaryCtaHref}
        prefetch={false}
        className={getButtonClassName("primary", "lg", "w-full whitespace-nowrap sm:w-auto")}
      >
        <span>{primaryCtaLabel}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <Link
        href="/#how-it-works"
        className={getButtonClassName("secondary", "lg", "w-full whitespace-nowrap sm:w-auto")}
      >
        See How It Works
      </Link>
      <Link
        href="/#role-walkthrough"
        className={getButtonClassName("outline", "lg", "w-full whitespace-nowrap sm:w-auto")}
      >
        3-Role Walkthrough
      </Link>
    </div>
  );
}

function HeroFeaturePills(): React.ReactElement {
  return (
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
  );
}

function HeroCopyColumn({
  primaryCtaHref,
  primaryCtaLabel,
}: {
  primaryCtaHref: string;
  primaryCtaLabel: string;
}): React.ReactElement {
  return (
    <div className="min-w-0 space-y-6 lg:col-span-6">
      <div className="inline-flex max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-lavender px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-foreground shadow-box-sm">
        <span className="h-2 w-2 shrink-0 rounded-full bg-foreground" aria-hidden="true" />
        <span className="truncate">SMART CAMPUS QUEUE MANAGEMENT</span>
      </div>

      <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
        <span className="block">Less Waiting.</span>
        <span className="mt-2 inline-block rounded-2xl border-2 border-foreground bg-lavender px-3.5 py-1 shadow-box">
          More Getting Done.
        </span>
      </h1>

      <p className="max-w-xl text-base font-medium leading-relaxed text-muted-foreground sm:text-lg">
        QueueCast replaces congested campus hallways with verified digital lines. Students join
        office queues remotely, follow live turns, and walk over only when two students remain
        ahead.
      </p>

      <HeroCtaButtons primaryCtaHref={primaryCtaHref} primaryCtaLabel={primaryCtaLabel} />
      <HeroFeaturePills />
    </div>
  );
}

/**
 * Renders the top QueueCast hero banner and interactive sample workspace preview.
 */
export function LandingHero({
  primaryCtaHref,
  primaryCtaLabel,
}: {
  primaryCtaHref: string;
  primaryCtaLabel: string;
}): React.ReactElement {
  return (
    <section className="relative pb-14 pt-10 sm:pb-20 sm:pt-14 lg:pt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-10">
          <HeroCopyColumn primaryCtaHref={primaryCtaHref} primaryCtaLabel={primaryCtaLabel} />
          <div className="min-w-0 lg:col-span-6">
            <HomepagePreview />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Decorative horizontal four-step summary strip between the hero and interactive walkthrough.
 */
export function LandingDividerRibbon(): React.ReactElement {
  return (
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
  );
}
