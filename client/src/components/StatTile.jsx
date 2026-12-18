export default function StatTile({ label, value, hint }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

export function StatTileSkeleton() {
  return <div className="card h-[98px] animate-pulse bg-gray-100" />;
}
