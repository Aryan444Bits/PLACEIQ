import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-4">
      <p className="text-6xl font-bold text-gray-200 dark:text-gray-700">404</p>
      <h2 className="text-xl font-semibold text-[#1C1510] dark:text-white">Page not found</h2>
      <p className="text-sm text-[#5C544E] dark:text-gray-400">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Link to="/dashboard" className="mt-2 rounded-xl bg-[#C2410C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A83204] dark:bg-white dark:text-[#09090B] transition-colors">
        Back to Dashboard
      </Link>
    </div>
  );
}
