import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import {
  ADMIN_CONTROL_HIGHLIGHTS,
  QUEUECAST_SOLUTIONS,
  WAITING_PAIN_POINTS,
  WORKFLOW_STAGES,
  type AdminControlHighlight,
  type WorkflowStageItem,
} from "@/components/marketing/landing-data";
import { Badge } from "@/components/ui/badge";

function PhysicalLinesCard(): React.ReactElement {
  return (
    <div className="rounded-3xl border-2 border-foreground bg-surface p-6 shadow-box lg:col-span-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-foreground/40 pb-3">
        <h3 className="text-lg font-extrabold text-foreground">Physical Waiting Lines</h3>
        <Badge variant="danger">Unpredictable</Badge>
      </div>
      <ul className="mt-4 space-y-2.5 text-sm font-medium text-muted-foreground">
        {WAITING_PAIN_POINTS.map((point) => (
          <li key={point} className="flex items-start gap-2.5">
            <span className="mt-1.5 inline-flex h-2.5 w-2.5 shrink-0 rounded-sm border border-foreground bg-danger/60" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DigitalFlowCard(): React.ReactElement {
  return (
    <div className="rounded-3xl border-2 border-foreground bg-lavender p-6 shadow-box lg:col-span-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-3">
        <h3 className="text-lg font-extrabold text-foreground">QueueCast Digital Flow</h3>
        <Badge variant="success">Coordinated</Badge>
      </div>
      <ul className="mt-4 space-y-2.5 text-sm font-semibold text-foreground">
        {QUEUECAST_SOLUTIONS.map((point) => (
          <li key={point} className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Compares congested campus corridors against verified digital turn coordination.
 */
export function LandingAboutSection(): React.ReactElement {
  return (
    <section id="about" className="py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl space-y-2">
          <Badge variant="default">WHY QUEUECAST</Badge>
          <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
            Replace corridor waiting with clear turn flow
          </h2>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <PhysicalLinesCard />
          <DigitalFlowCard />
        </div>
      </div>
    </section>
  );
}

function WorkflowStageCard({ stage }: { stage: WorkflowStageItem }): React.ReactElement {
  return (
    <article className="flex flex-col justify-between rounded-2xl border-2 border-foreground bg-background p-5 shadow-box-sm">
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
        <p className="mt-1.5 text-sm font-medium text-muted-foreground">{stage.description}</p>
      </div>
    </article>
  );
}

/**
 * Renders the four-step QueueCast workflow overview section (#how-it-works).
 */
export function LandingWorkflowSection(): React.ReactElement {
  return (
    <section id="how-it-works" className="border-y-2 border-foreground bg-surface py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl space-y-2">
          <Badge variant="lavender">HOW IT WORKS</Badge>
          <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
            Four simple steps from sign up to desk service
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STAGES.map((stage) => (
            <WorkflowStageCard key={stage.step} stage={stage} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureHighlightCard({ item }: { item: AdminControlHighlight }): React.ReactElement {
  const Icon = item.icon;
  return (
    <article className={`rounded-3xl border-2 border-foreground p-6 shadow-box ${item.cardTone}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-surface text-foreground shadow-box-sm">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <Badge variant="outline">{item.tag}</Badge>
      </div>
      <h3 className="mt-4 text-lg font-extrabold text-foreground">{item.title}</h3>
      <p className="mt-1.5 text-sm font-medium text-foreground/85">{item.description}</p>
    </article>
  );
}

/**
 * Highlights QueueCast capabilities across Student, Staff, and Administrator roles (#features).
 */
export function LandingFeaturesSection(): React.ReactElement {
  return (
    <section id="features" className="border-b-2 border-foreground py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl space-y-2">
          <Badge variant="default">KEY FEATURES</Badge>
          <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
            Built for Students, Teachers, and Admins
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {ADMIN_CONTROL_HIGHLIGHTS.map((item) => (
            <FeatureHighlightCard key={item.title} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
