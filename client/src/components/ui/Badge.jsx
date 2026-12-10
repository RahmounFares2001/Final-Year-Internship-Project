import clsx from 'clsx';

const tones = {
  gray: 'bg-gray-100 text-gray-700',
  blue: 'bg-brand-100 text-brand-800',
  green: 'bg-accent-100 text-accent-700',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-red-100 text-red-700',
};

export default function Badge({ tone = 'gray', children }) {
  return (
    <span
      className={clsx(
        'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

// Looks the value up in one of the constants maps (label + tone)
export function StatusBadge({ map, value }) {
  const entry = map[value];
  if (!entry) return <Badge>{value ?? '-'}</Badge>;
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function ArchivedBadge({ archivedAt }) {
  return archivedAt ? <Badge tone="gray">Archivé</Badge> : <Badge tone="green">Actif</Badge>;
}
