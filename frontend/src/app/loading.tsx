export default function Loading() {
  return (
    <div className="min-h-screen bg-surface-muted flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-txt-muted font-medium">Loading NextRoof…</p>
      </div>
    </div>
  );
}
