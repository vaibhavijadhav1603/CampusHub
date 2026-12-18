export default function StatusBadge({ label, ok, loading }) {
  const color = loading ? 'bg-gray-300' : ok ? 'bg-green-500' : 'bg-red-500';
  const text = loading ? 'checking...' : ok ? 'up' : 'down';

  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-200 px-4 py-3">
      <span className="font-medium text-gray-700">{label}</span>
      <span className="flex items-center gap-2 text-sm text-gray-600">
        <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
        {text}
      </span>
    </div>
  );
}
