import Button from './Button';

export default function Pagination({ meta, onPageChange }) {
  if (!meta || meta.total === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-4 py-3 text-sm text-gray-600">
      <span>
        {meta.total} résultat{meta.total > 1 ? 's' : ''} — page {meta.page} / {meta.totalPages}
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          Précédent
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Suivant
        </Button>
      </div>
    </div>
  );
}
