export default function Stars({ rating = 0, count, size = 'text-sm' }) {
  const rounded = Math.round(rating);
  return (
    <span className={`inline-flex items-center gap-1 ${size}`}>
      <span className="font-semibold text-amber-600">{rating ? rating.toFixed(1) : 'New'}</span>
      <span className="text-amber-400" aria-label={`${rating} out of 5 stars`}>
        {'★★★★★'.slice(0, rounded)}
        <span className="text-gray-300">{'★★★★★'.slice(rounded)}</span>
      </span>
      {count !== undefined && <span className="text-gray-500">({count})</span>}
    </span>
  );
}
