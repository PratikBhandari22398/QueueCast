"use client";

import * as React from "react";
import { BellRing, CheckCircle2, Clock3, ShieldCheck, SkipForward, Ticket } from "lucide-react";
import { QueueCastLogo } from "@/components/brand/queuecast-logo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type PreviewMode = "student" | "staff" | "admin";

interface ModeOption {
  id: PreviewMode;
  label: string;
  headerTag: string;
}

const previewModes: ModeOption[] = [
  { id: "student", label: "Student Ticket", headerTag: "Registrar Office · Window B-04" },
  { id: "staff", label: "Staff Call Next", headerTag: "Assigned Counter · Window B-04" },
  { id: "admin", label: "Two-Ahead Alert", headerTag: "Realtime Threshold Event" },
];

export function HomepagePreview() {
  const [mode, setMode] = React.useState<PreviewMode>("student");
  const activeOption: ModeOption = previewModes.find((item) => item.id === mode) ?? {
    id: "student",
    label: "Student Ticket",
    headerTag: "Registrar Office · Window B-04",
  };

  return (
    <div
      className="relative rounded-3xl border-2 border-foreground bg-surface p-4 shadow-box-lg sm:p-5"
      aria-label="QueueCast handcrafted workflow illustration"
    >
      {/* Top chrome frame */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <QueueCastLogo size="sm" showWordmark={false} />
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-bold text-foreground">
              {activeOption.headerTag}
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              Illustrative preview · Sample queue flow
            </p>
          </div>
        </div>
        <Badge variant="success" className="shrink-0">
          Queue Active
        </Badge>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Illustrative QueueCast view switcher"
        className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border-2 border-foreground bg-background p-1.5"
      >
        {previewModes.map((item) => {
          const selected = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`hero-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`hero-panel-${item.id}`}
              onClick={() => setMode(item.id)}
              className={cn(
                "rounded-lg border-2 px-2 py-1.5 text-center text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                selected
                  ? "border-foreground bg-lavender text-foreground shadow-box-sm"
                  : "border-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Now Serving + Active Lineup Bar */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="rounded-2xl border-2 border-foreground bg-foreground p-3.5 text-surface sm:col-span-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-lavender">
            Now Serving
          </p>
          <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums tracking-tight">
            {mode === "staff" ? "#016" : "#015"}
          </p>
          <p className="mt-1 text-xs text-surface/80">Counter B-04 · Staff verified</p>
        </div>

        <div className="rounded-2xl border-2 border-foreground bg-background p-3.5 sm:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
              People Waiting Ahead
            </p>
            <span className="font-mono text-xs font-bold text-primary">
              {mode === "staff" ? "1 ahead" : "2 ahead"}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center font-mono text-xs font-bold">
            <div className="rounded-lg border-2 border-foreground bg-surface px-1.5 py-2 text-foreground">
              {mode === "staff" ? "#017" : "#016"}
              <span className="mt-0.5 block font-sans text-[10px] font-medium text-muted-foreground">
                Next
              </span>
            </div>
            <div className="rounded-lg border-2 border-foreground bg-surface px-1.5 py-2 text-foreground">
              {mode === "staff" ? "—" : "#017"}
              <span className="mt-0.5 block font-sans text-[10px] font-medium text-muted-foreground">
                Waiting
              </span>
            </div>
            <div className="rounded-lg border-2 border-foreground bg-lavender px-1.5 py-2 text-foreground shadow-box-sm">
              #018
              <span className="mt-0.5 block font-sans text-[10px] font-extrabold text-primary">
                Your Turn
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Perforated Student Ticket Stub + Tab Detail */}
      <div className="relative mt-4 rounded-2xl border-2 border-foreground bg-surface shadow-box-sm">
        {/* Ticket top body */}
        <div
          role="tabpanel"
          id={`hero-panel-${mode}`}
          aria-labelledby={`hero-tab-${mode}`}
          className="p-4"
        >
          {mode === "student" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 border-foreground bg-lavender">
                    <Ticket className="h-4 w-4 text-foreground" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Student Digital Ticket
                    </p>
                    <p className="font-mono text-base font-extrabold text-foreground">
                      Ticket #018 · Official Transcripts
                    </p>
                  </div>
                </div>
                <Badge variant="lavender">Waiting · 2 Ahead</Badge>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border-2 border-foreground bg-lavender/75 p-3">
                <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
                <p className="text-xs font-semibold leading-relaxed text-foreground">
                  Two-ahead notification triggered: two waiting students remain ahead of #018. Head
                  to Window B-04 now.
                </p>
              </div>
            </div>
          ) : null}

          {mode === "staff" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Staff Calling Next Sample
                  </p>
                  <p className="font-mono text-base font-extrabold text-foreground">
                    Serving Ticket #016 · Window B-04
                  </p>
                </div>
                <Badge variant="success">Called Atomically</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-foreground bg-foreground px-2 py-2 text-xs font-bold text-surface">
                  <span>Call Next</span>
                </div>
                <div className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-foreground bg-[#CCFBF1] px-2 py-2 text-xs font-bold text-[#0F5132]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Complete</span>
                </div>
                <div className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-foreground bg-background px-2 py-2 text-xs font-bold text-foreground">
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Skip</span>
                </div>
              </div>
            </div>
          ) : null}

          {mode === "admin" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Threshold Event Guarantee
                  </p>
                  <p className="text-sm font-extrabold text-foreground">
                    Committed State Two-Ahead Alert
                  </p>
                </div>
                <Badge variant="warning">Sent Once Per Ticket</Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2 rounded-xl border-2 border-foreground bg-background p-2.5 font-semibold">
                  <Clock3 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>No duplicate 2-ahead alerts</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border-2 border-foreground bg-background p-2.5 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>Zero peer PII in payloads</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Perforated Tear Divider + Desk Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-foreground bg-background/80 px-4 py-2.5 text-[11px] font-bold text-muted-foreground">
          <span>Verified Students Only · Server RBAC</span>
          <span className="font-mono text-foreground">ID: QC-TICKET-FLOW</span>
        </div>
      </div>
    </div>
  );
}
