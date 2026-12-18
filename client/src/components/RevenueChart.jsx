import { formatPrice } from '../utils/format';

const monthLabel = (ym) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });

// Single-series bar chart: one hue, no legend, values in a hover tooltip,
// and a visually hidden table so screen readers get the numbers too.
export default function RevenueChart({ data }) {
  const max = Math.max(...data.map((d) => d.revenueInPaise), 1);

  return (
    <div>
      <div className="flex h-48 items-end gap-0.5 border-b border-gray-200" aria-hidden="true">
        {data.map((d) => {
          const height = (d.revenueInPaise / max) * 100;
          return (
            <div
              key={d.month}
              className="group relative flex h-full flex-1 items-end justify-center px-2"
            >
              {/* Hit target is the whole column, bigger than the bar itself. */}
              <div
                className="w-full max-w-12 rounded-t bg-indigo-500 transition group-hover:bg-indigo-700"
                style={{ height: `${height}%`, minHeight: d.revenueInPaise ? 4 : 0 }}
              />
              <div className="pointer-events-none absolute bottom-full mb-1 hidden whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-xs text-white shadow group-hover:block">
                {monthLabel(d.month)}:{' '}
                {formatPrice(d.revenueInPaise) === 'Free' ? '₹0' : formatPrice(d.revenueInPaise)} ·{' '}
                {d.sales} sale{d.sales === 1 ? '' : 's'}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-0.5" aria-hidden="true">
        {data.map((d) => (
          <span key={d.month} className="flex-1 text-center text-xs text-gray-500">
            {monthLabel(d.month)}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>Revenue by month</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Revenue</th>
            <th>Sales</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{monthLabel(d.month)}</td>
              <td>{formatPrice(d.revenueInPaise)}</td>
              <td>{d.sales}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
