export default function EmptyState({ icon = '📭', title, message, action }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-16 text-center">
      <div className="text-4xl">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      {message && <p className="max-w-md text-sm text-gray-500">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
