import { AlertCircle } from 'lucide-react';

/**
 * Reusable form-level and field-level error display component.
 *
 * Usage:
 * - Form-level: <FormError error={apiError} /> or <FormError message="Failed to save" />
 * - Field-level: <FormError error={apiError} field="email" /> or <FormError error={fieldErrors.email} variant="inline" />
 */
export default function FormError({ error, message, field, variant, className = '' }) {
  let resolvedMessage = message || '';

  if (!resolvedMessage && error) {
    if (typeof error === 'string') {
      resolvedMessage = error;
    } else if (field) {
      resolvedMessage = error.fieldErrors?.[field] || '';
    } else {
      resolvedMessage = error.message || '';
    }
  }

  if (!resolvedMessage) return null;

  const isInline = variant === 'inline' || Boolean(field);

  if (isInline) {
    return (
      <p
        role="alert"
        className={`mt-1 text-xs font-medium text-rose-600 dark:text-rose-400 ${className}`}
      >
        {resolvedMessage}
      </p>
    );
  }

  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 ${className}`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{resolvedMessage}</span>
    </div>
  );
}
