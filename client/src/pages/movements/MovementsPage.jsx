import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, RotateCcw, Trash2, X } from 'lucide-react';
import MovementFormModal from './MovementFormModal';
import { StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import PdfButton from '../../components/ui/PdfButton';
import SearchInput from '../../components/ui/SearchInput';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { usePaginatedList } from '../../hooks/useData';
import { useWarehouses } from '../../hooks/useLookups';
import { movementsService } from '../../services/stock.service';
import {
  APPROVAL_STATUS,
  MOVEMENT_TYPES,
  canManage,
  toOptions,
} from '../../utils/constants';
import { formatDateTime, formatNumber, fullName } from '../../utils/helpers';

export default function MovementsPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const list = usePaginatedList(movementsService.list);
  const { options: warehouseOptions } = useWarehouses();
  const action = useAction();

  const [formMode, setFormMode] = useState(null); // 'ENTRY' | 'EXIT' | 'RETURN' | 'DISPOSAL'
  const [selected, setSelected] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  async function approve(id) {
    const { ok } = await action.run(
      () => movementsService.approve(id),
      'Sortie approuvée.',
    );
    if (ok) list.reload();
  }

  async function confirmReject() {
    const { ok } = await action.run(
      () => movementsService.reject(rejectTarget.id, rejectionReason),
      'Sortie rejetée.',
    );
    if (ok) {
      setRejectTarget(null);
      setRejectionReason('');
      list.reload();
    }
  }

  const columns = [
    { header: 'Référence', cell: (row) => <span className="font-medium">{row.reference}</span> },
    { header: 'Date', cell: (row) => formatDateTime(row.movementDate) },
    { header: 'Type', cell: (row) => <StatusBadge map={MOVEMENT_TYPES} value={row.type} /> },
    { header: 'Dépôt', cell: (row) => row.warehouse?.name ?? '—' },
    {
      header: 'Destination / Motif',
      cell: (row) => row.destinationName ?? row.reason ?? '—',
    },
    {
      header: 'Qté',
      className: 'text-right',
      cell: (row) => formatNumber(row.items?.reduce((s, i) => s + i.quantity, 0)),
    },
    {
      header: 'Approbation',
      cell: (row) => <StatusBadge map={APPROVAL_STATUS} value={row.approvalStatus} />,
    },
    { header: 'Responsable', cell: (row) => fullName(row.createdBy) },
    {
      header: '',
      cell: (row) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {row.type === 'ENTRY' && (
            <PdfButton
              path={`bon-entree/${row.id}`}
              filename={`bon-entree-${row.reference}.pdf`}
            />
          )}
          {row.type === 'EXIT' && row.approvalStatus !== 'REJECTED' && (
            <PdfButton
              path={`bon-sortie/${row.id}`}
              filename={`bon-sortie-${row.reference}.pdf`}
            />
          )}
          {manager && row.approvalStatus === 'PENDING' && (
            <>
              <Button
                variant="success"
                size="sm"
                onClick={() => approve(row.id)}
                disabled={action.busy}
                aria-label="Approuver"
              >
                <Check size={14} />
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setRejectTarget(row)}
                disabled={action.busy}
                aria-label="Rejeter"
              >
                <X size={14} />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Mouvements de stock"
        description="Entrées, sorties, retours, mises au rebut et approbations."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="success" onClick={() => setFormMode('ENTRY')}>
              <ArrowDownLeft size={16} /> Entrée
            </Button>
            <Button onClick={() => setFormMode('EXIT')}>
              <ArrowUpRight size={16} /> Sortie
            </Button>
            <Button variant="secondary" onClick={() => setFormMode('RETURN')}>
              <RotateCcw size={16} /> Retour
            </Button>
            <Button variant="danger" onClick={() => setFormMode('DISPOSAL')}>
              <Trash2 size={16} /> Rebut / Déclassement
            </Button>
          </div>
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(value) => list.setFilter('search', value)}
            placeholder="Référence, motif, bénéficiaire…"
          />
          <Select
            value={list.filters.warehouseId ?? ''}
            onChange={(e) => list.setFilter('warehouseId', e.target.value)}
            options={warehouseOptions}
            placeholder="Tous les dépôts"
          />
          <Select
            value={list.filters.type ?? ''}
            onChange={(e) => list.setFilter('type', e.target.value)}
            options={toOptions(MOVEMENT_TYPES)}
            placeholder="Tous les types"
          />
          <Select
            value={list.filters.approvalStatus ?? ''}
            onChange={(e) => list.setFilter('approvalStatus', e.target.value)}
            options={toOptions(APPROVAL_STATUS)}
            placeholder="Toutes approbations"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={list.items}
          loading={list.loading}
          onRowClick={setSelected}
        />
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </Card>

      {formMode && (
        <MovementFormModal
          mode={formMode}
          onClose={() => setFormMode(null)}
          onSaved={() => {
            setFormMode(null);
            list.reload();
          }}
        />
      )}

      <Modal
        open={Boolean(selected)}
        size="lg"
        title={selected ? `Mouvement ${selected.reference}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div>
                <span className="text-xs text-gray-500">Type</span>
                <div><StatusBadge map={MOVEMENT_TYPES} value={selected.type} /></div>
              </div>
              <div>
                <span className="text-xs text-gray-500">Dépôt</span>
                <p className="font-medium">{selected.warehouse?.name}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">Opérateur</span>
                <p>{fullName(selected.createdBy)}</p>
              </div>
              {selected.destinationName && (
                <div>
                  <span className="text-xs text-gray-500">Destination</span>
                  <p>{selected.destinationName}</p>
                </div>
              )}
              {selected.recipientName && (
                <div>
                  <span className="text-xs text-gray-500">Bénéficiaire</span>
                  <p>{selected.recipientName}</p>
                </div>
              )}
              {selected.reason && (
                <div>
                  <span className="text-xs text-gray-500">Motif</span>
                  <p>{selected.reason}</p>
                </div>
              )}
            </div>

            <DataTable
              rows={selected.items ?? []}
              columns={[
                { header: 'Article', cell: (i) => `${i.product.reference} – ${i.product.name}` },
                { header: 'Quantité', cell: (i) => formatNumber(i.quantity), className: 'text-right' },
                {
                  header: 'N° de série',
                  cell: (i) =>
                    i.serials?.length
                      ? i.serials.map((s) => s.serialNumber.serialNumber).join(', ')
                      : '—',
                },
              ]}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Rejeter la sortie"
        message={`Rejeter la demande de sortie ${rejectTarget?.reference} ? Le stock réservé sera libéré.`}
        confirmLabel="Rejeter"
        variant="danger"
        busy={action.busy}
        onConfirm={confirmReject}
        onCancel={() => {
          setRejectTarget(null);
          setRejectionReason('');
        }}
      >
        <Field label="Motif du rejet" className="mt-3">
          <Textarea
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows={2}
          />
        </Field>
      </ConfirmDialog>
    </div>
  );
}
