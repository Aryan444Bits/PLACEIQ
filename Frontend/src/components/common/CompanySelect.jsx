import { useQuery } from '@tanstack/react-query';
import api, { apiRequest, buildPaginationParams } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import FormError from './FormError';

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

export function isValidObjectId(id) {
  return typeof id === 'string' && OBJECT_ID_RE.test(id);
}

/**
 * Reusable company selector backed by GET /companies/me (recruiter) or GET /admin/companies (admin).
 * Always emits a real MongoDB ObjectId `companyId`.
 */
export default function CompanySelect({
  value = '',
  onChange,
  label = 'Company',
  required = false,
  error = null,
  field = 'companyId',
  className = '',
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const endpoint = isAdmin ? '/admin/companies' : '/companies/me';

  const { data: companiesRes, isLoading } = useQuery({
    queryKey: ['companies-select', endpoint],
    queryFn: () =>
      apiRequest(api.get(endpoint, { params: buildPaginationParams({ limit: 100 }) })),
    staleTime: 60_000,
  });

  const rawCompanies = Array.isArray(companiesRes?.companies)
    ? companiesRes.companies
    : Array.isArray(companiesRes?.data)
      ? companiesRes.data
      : companiesRes?.company
        ? [companiesRes.company]
        : Array.isArray(companiesRes)
          ? companiesRes
          : [];

  const companies = rawCompanies.filter((c) => isValidObjectId(String(c._id || c.id || '')));

  return (
    <div>
      {label && (
        <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1.5">
          {label} {required && '*'}
        </label>
      )}
      <select
        value={value}
        required={required}
        disabled={isLoading}
        onChange={(e) => {
          const nextId = e.target.value;
          const found = companies.find((c) => String(c._id || c.id) === nextId) || null;
          onChange?.(nextId, found);
        }}
        className={
          className ||
          'w-full rounded-xl border border-[#E5E1D8] dark:border-white/10 bg-[#FAF6F0] dark:bg-[#141518] px-3.5 py-2.5 text-sm text-[#1C1510] dark:text-white focus:outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-[#C2410C]/15 dark:focus:ring-[#22C55E]/40'
        }
      >
        <option value="">
          {isLoading ? 'Loading companies...' : 'Select a company'}
        </option>
        {companies.map((c) => {
          const id = String(c._id || c.id);
          return (
            <option key={id} value={id}>
              {c.name}
            </option>
          );
        })}
      </select>
      <FormError error={error} field={field} />
    </div>
  );
}
