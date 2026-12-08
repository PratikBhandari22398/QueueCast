export function PortalLoadingSkeleton({ label = "Loading QueueCast..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="h-8 w-56 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-36 animate-pulse rounded-2xl border-2 border-border bg-surface-muted motion-reduce:animate-none" />
        <div className="h-36 animate-pulse rounded-2xl border-2 border-border bg-surface-muted motion-reduce:animate-none" />
        <div className="h-36 animate-pulse rounded-2xl border-2 border-border bg-surface-muted motion-reduce:animate-none" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border-2 border-border bg-surface-muted motion-reduce:animate-none" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
