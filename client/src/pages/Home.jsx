import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../api/health';
import StatusBadge from '../components/StatusBadge';

export default function Home() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['health'], queryFn: getHealth });

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-indigo-600">CampusHub</h1>
        <p className="mt-1 text-gray-500">Learn anything. Teach everything.</p>

        <div className="mt-6 space-y-3">
          <StatusBadge label="API" loading={isLoading} ok={!isError && !!data} />
          <StatusBadge label="Database" loading={isLoading} ok={data?.db === 'up'} />
        </div>

        <p className="mt-6 text-xs text-gray-400">Phase 0: setup check</p>
      </div>
    </main>
  );
}
