import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3">
      <h1 className="text-4xl font-bold text-gray-800">404</h1>
      <p className="text-gray-500">This page doesn't exist.</p>
      <Link to="/" className="text-indigo-600 hover:underline">
        Go home
      </Link>
    </main>
  );
}
