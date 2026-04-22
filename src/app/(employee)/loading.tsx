export default function Loading() {
  return (
    <main className="mx-auto max-w-xl px-5 pt-6 pb-8 animate-pulse">
      <div>
        <div className="h-3 w-24 rounded bg-[color:var(--clr-surface-2)]" />
        <div className="mt-3 h-7 w-64 rounded bg-[color:var(--clr-surface-2)]" />
      </div>
      <div className="mt-5 h-10 w-full rounded-full bg-[color:var(--clr-surface-2)]" />
      <div className="mt-5 space-y-3">
        <div className="h-32 rounded-3xl bg-[color:var(--clr-surface-2)]" />
        <div className="h-32 rounded-3xl bg-[color:var(--clr-surface-2)]" />
        <div className="h-32 rounded-3xl bg-[color:var(--clr-surface-2)]" />
      </div>
    </main>
  );
}
