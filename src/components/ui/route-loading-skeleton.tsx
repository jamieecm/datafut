export function LoadingSkeletonContent() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-5 motion-reduce:animate-none">
      <div className="h-9 w-56 rounded-lg bg-white/[0.07]" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-28 rounded-2xl bg-white/[0.05]" />
        <div className="h-28 rounded-2xl bg-white/[0.05]" />
        <div className="h-28 rounded-2xl bg-white/[0.05]" />
      </div>
      <div className="h-64 rounded-2xl bg-white/[0.04]" />
    </div>
  );
}

export default function RouteLoadingSkeleton({
  message,
}: {
  message: string;
}) {
  return (
    <main
      role="status"
      aria-live="polite"
      className="min-h-screen bg-[#080c09] px-4 py-8 pb-32 text-white sm:px-6"
    >
      <div className="dashboard-page-container">
        <p className="mb-8 text-sm font-semibold text-gray-400">{message}</p>
        <LoadingSkeletonContent />
      </div>
    </main>
  );
}
