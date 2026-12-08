import * as React from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Radio, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";
import type { PublicLiveQueueBoard, PublicLiveQueueItem } from "@/services/queue-public.service";

function LiveQueuesStatsStrip({ board }: { board: PublicLiveQueueBoard }): React.ReactElement {
  return (
    <div className="flex flex-wrap gap-2.5 text-xs font-bold">
      <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-foreground bg-lavender px-3 py-1.5 text-foreground shadow-box-sm">
        <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{board.activeCount} Open Desks</span>
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-foreground bg-surface px-3 py-1.5 text-foreground shadow-box-sm">
        <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span>{board.totalWaiting} Students Waiting</span>
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-foreground bg-surface px-3 py-1.5 text-muted-foreground shadow-box-sm">
        <span>{board.pausedCount} Paused by Admin</span>
      </span>
    </div>
  );
}

function LiveQueueCardMetrics({ queue }: { queue: PublicLiveQueueItem }): React.ReactElement {
  return (
    <dl className="grid grid-cols-2 gap-2.5 text-sm">
      <div className="rounded-xl border-2 border-foreground bg-surface p-2.5">
        <dt className="text-[11px] font-bold uppercase text-muted-foreground">Now Serving</dt>
        <dd className="mt-0.5 font-mono text-base font-black text-foreground">
          {queue.currentTicketCode ?? "Waiting"}
        </dd>
      </div>
      <div className="rounded-xl border-2 border-foreground bg-surface p-2.5">
        <dt className="text-[11px] font-bold uppercase text-muted-foreground">Queue Line</dt>
        <dd className="mt-0.5 font-mono text-base font-black text-foreground">
          {queue.waitingCount} waiting
        </dd>
      </div>
    </dl>
  );
}

function LiveQueueCard({
  queue,
  portalHref,
}: {
  queue: PublicLiveQueueItem;
  portalHref: string;
}): React.ReactElement {
  return (
    <article className="flex flex-col justify-between rounded-2xl border-2 border-foreground bg-background p-5 shadow-box-sm">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold text-foreground">{queue.name}</h3>
              <Badge variant="outline">{queue.ticketPrefix}</Badge>
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {queue.officeName}
            </p>
          </div>
          <Badge variant={queue.isActive ? "success" : "outline"}>
            {queue.isActive ? "Open" : "Paused"}
          </Badge>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          {queue.description ??
            "Administrative student queue desk managed by assigned campus staff."}
        </p>
      </div>

      <div className="mt-4 space-y-3">
        <LiveQueueCardMetrics queue={queue} />
        <Link
          href={portalHref}
          prefetch={false}
          className={getButtonClassName(
            queue.isActive ? "primary" : "outline",
            "sm",
            "w-full justify-between"
          )}
        >
          <span>{queue.isActive ? "Join or Track in Portal" : "View Portal Status"}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function LiveBoardEmptyNotice({ configured }: { configured: boolean }): React.ReactElement {
  return (
    <div className="mt-6 rounded-2xl border-2 border-foreground bg-surface p-6 text-sm">
      <p className="font-bold text-foreground">
        {configured
          ? "No campus queues have been created in this database yet."
          : "Live campus queue counts require a server Supabase service key."}
      </p>
      <p className="mt-1 text-muted-foreground">
        {configured
          ? "Run the seed script (`npm run seed` or `supabase/seed.sql`) or sign in as Admin to open your first desk."
          : "Add SUPABASE_SECRET_KEY in your server environment and run the seed script, or use 1-Click Evaluator Login to explore inside portals."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Link href="/login#evaluator-login" className={getButtonClassName("primary", "sm")}>
          <span>Open Demo / Login</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

/**
 * Lightweight live campus queue board on the public landing page showing open offices and wait counts.
 */
export function LiveCampusQueuesSection({
  board,
  isAuthenticated,
}: {
  board: PublicLiveQueueBoard;
  isAuthenticated: boolean;
}): React.ReactElement {
  const portalHref = isAuthenticated ? "/student" : "/login?next=/student";

  return (
    <section
      id="live-queues"
      aria-labelledby="live-queues-heading"
      className="border-b-2 border-foreground bg-background py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2">
            <Badge variant="success">LIVE CAMPUS QUEUES</Badge>
            <h2
              id="live-queues-heading"
              className="text-3xl font-black tracking-tight text-foreground sm:text-4xl"
            >
              Active office desks & current wait counts
            </h2>
            <p className="text-sm font-medium leading-relaxed text-muted-foreground">
              See which offices are open right now, what each counter handles, and how many students
              are waiting — before you walk across campus.
            </p>
          </div>
          {board.configured && board.queues.length > 0 ? (
            <LiveQueuesStatsStrip board={board} />
          ) : null}
        </div>

        {!board.configured || board.queues.length === 0 ? (
          <LiveBoardEmptyNotice configured={board.configured} />
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {board.queues.map((queue) => (
              <LiveQueueCard key={queue.id} queue={queue} portalHref={portalHref} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
