import clsx from 'clsx';

const control =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 ' +
  'placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 ' +
  'focus:ring-brand-500 disabled:bg-gray-100 disabled:text-gray-500';

export function Field({ label, required, hint, className, children }) {
  return (
    <div className={className}>
      {label && (
        <label className="mb-1 block text-sm font-medium text-gray-700">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </label>
      )}
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export function Input({ className, ...props }) {
  return <input className={clsx(control, className)} {...props} />;
}

export function Textarea({ className, rows = 3, ...props }) {
  return <textarea rows={rows} className={clsx(control, className)} {...props} />;
}

// options: [{ value, label }]. `placeholder` adds an empty first option.
export function Select({ options = [], placeholder, className, ...props }) {
  return (
    <select className={clsx(control, className)} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function Checkbox({ label, className, ...props }) {
  return (
    <label className={clsx('inline-flex items-center gap-2 text-sm text-gray-700', className)}>
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-gray-300 text-brand-700 focus:ring-brand-500"
        {...props}
      />
      {label}
    </label>
  );
}
