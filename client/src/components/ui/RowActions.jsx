import { Archive, ArchiveRestore, Pencil } from 'lucide-react';
import Button from './Button';

// Edit + archive/restore buttons used at the end of table rows
export default function RowActions({ row, onEdit, onToggleArchive }) {
  return (
    <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
      {onEdit && (
        <Button variant="ghost" size="sm" onClick={() => onEdit(row)} aria-label="Modifier">
          <Pencil size={15} />
        </Button>
      )}
      {onToggleArchive && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onToggleArchive(row)}
          aria-label={row.archivedAt ? 'Restaurer' : 'Archiver'}
        >
          {row.archivedAt ? <ArchiveRestore size={15} /> : <Archive size={15} />}
        </Button>
      )}
    </div>
  );
}
