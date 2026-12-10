import { useAction } from '../../hooks/useAction';
import ConfirmDialog from './ConfirmDialog';

// Asks for confirmation, then archives or restores `target` with the given service
export default function ArchiveDialog({ target, noun, service, onClose, onDone }) {
  const { busy, run } = useAction();
  if (!target) return null;

  const restoring = Boolean(target.archivedAt);

  async function confirm() {
    const { ok } = await run(
      () => (restoring ? service.restore(target.id) : service.archive(target.id)),
      restoring ? `${noun} restauré.` : `${noun} archivé.`,
    );
    if (ok) onDone();
  }

  return (
    <ConfirmDialog
      open
      title={restoring ? `Restaurer ${noun}` : `Archiver ${noun}`}
      message={
        restoring
          ? 'Cet élément redeviendra actif.'
          : 'Cet élément sera archivé et n’apparaîtra plus dans les listes actives.'
      }
      confirmLabel={restoring ? 'Restaurer' : 'Archiver'}
      variant={restoring ? 'success' : 'danger'}
      busy={busy}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
