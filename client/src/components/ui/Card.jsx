import clsx from 'clsx';

export function Card({ className, children }) {
  return (
    <div className={clsx('rounded-lg border border-gray-200 bg-white shadow-sm', className)}>
      {children}
    </div>
  );
}

export function CardHeader({ title, actions }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {actions}
    </div>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const statTones = {
  blue: 'bg-brand-50 text-brand-700',
  green: 'bg-accent-50 text-accent-700',
  amber: 'bg-amber-50 text-amber-700',
  gray: 'bg-gray-100 text-gray-600',
};

export function StatCard({ icon: Icon, label, value, tone = 'blue' }) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <div className={clsx('rounded-lg p-3', statTones[tone])}>
        <Icon size={22} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase text-gray-500">{label}</p>
        <p className="truncate text-lg font-semibold text-gray-900">{value}</p>
      </div>
    </Card>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-4 flex gap-1 border-b border-gray-200">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={clsx(
            '-mb-px border-b-2 px-4 py-2 text-sm font-medium',
            value === tab.value
              ? 'border-brand-700 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function FilterBar({ children }) {
  return (
    <div className="grid grid-cols-1 gap-3 border-b border-gray-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
      {children}
    </div>
  );
}
