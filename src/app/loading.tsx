export default function Loading() {
  return (
    <div className="min-h-screen" role="status" aria-live="polite">
      <span className="sr-only">Loading your lists...</span>

      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-3.5">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-12">
        <div className="space-y-3 md:col-span-4">
          <div className="h-11 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="space-y-3 md:col-span-8">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    </div>
  );
}