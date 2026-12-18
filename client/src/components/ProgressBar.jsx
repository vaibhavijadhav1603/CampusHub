export default function ProgressBar({ percent, className = '' }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-gray-200 ${className}`}>
      <div
        className={`h-full transition-all ${percent === 100 ? 'bg-green-500' : 'bg-indigo-600'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
