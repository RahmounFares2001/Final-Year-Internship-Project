import { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import ItemsEditor, {
  buildItems,
  emptyItem,
  validateItems,
} from '../components/forms/ItemsEditor';
import { StatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../components/ui/Card';
import DataTable from '../components/ui/DataTable';
import { Field, Input, Select, Textarea } from '../components/ui/Form';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import PdfButton from '../components/ui/PdfButton';
import SearchInput from '../components/ui/SearchInput';
import { useAction } from '../hooks/useAction';
import { usePaginatedList } from '../hooks/useData';
import { useProducts, useWarehouses } from '../hooks/useLookups';
import { transfersService } from '../services/stock.service';
import { TRANSFER_STATUS, toOptions } from '../utils/constants';
import { formatDateTime, formatNumber, fullName } from '../utils/helpers';
import { toast } from '../utils/toast';

function TransferFormModal({ onClose, onSaved }) {
  const { busy, run } = useAction();
  const { options: warehouseOptions } = useWarehouses();
  const { products } = useProducts();

  const [sourceWarehouseId, setSourceWarehouseId] = useState('');
  const [destinationWarehouseId, setDestinationWarehouseId] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([emptyItem()]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (sourceWarehouseId === destinationWarehouseId) {
      toast.error('Les dépôts source et destination doivent être différents.');
      return;
    }
    const err = validateItems(items, products, { serials: true });
    if (err) {
      toast.error(err);
      return;
    }

    const { ok } = await run(
      () =>
        transfersService.create({
          sourceWarehouseId,
          destinationWarehouseId,
          notes,
          items: buildItems(items, { serials: true }),
        }),
      'Transfert initié.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title="Nouveau transfert inter-dépôts"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="transfer-form" disabled={busy}>
            Expédier
          </Button>
        </>
      }
    >
      <form id="transfer-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Dépôt source" required>
            <Select
              value={sourceWarehouseId}
              onChange={(e) => setSourceWarehouseId(e.target.value)}
              options={warehouseOptions}
              placeholder="Sélectionner…"
              required
            />
          </Field>
          <Field label="Dépôt destination" required>
            <Select
              value={destinationWarehouseId}
              onChange={(e) => setDestinationWarehouseId(e.target.value)}
              options={warehouseOptions}
              placeholder="Sélectionner…"
              required
            />
          </Field>
        </div>
        <Field label="Articles à transférer" required>
          <ItemsEditor products={products} items={items} onChange={setItems} showSerials />
        </Field>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </form>
    </Modal>
  );
}

function ReceiveTransferModal({ transfer, onClose, onSaved }) {
  const { busy, run } = useAction();
  const [notes, setNotes] = useState('');
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(transfer.items.map((i) => [i.productId, i.quantitySent])),
  );

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      notes,
      items: transfer.items.map((i) => ({
        productId: i.productId,
        quantityReceived: Number(quantities[i.productId]),
      })),
    };
    const { ok } = await run(
      () => transfersService.receive(transfer.id, payload),
      'Transfert réceptionné.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title={`Réceptionner ${transfer.reference}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="receive-transfer-form" variant="success" disabled={busy}>
            Confirmer la réception
          </Button>
        </>
      }
    >
      <form id="receive-transfer-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-gray-600">
          {transfer.sourceWarehouse.name} → {transfer.destinationWarehouse.name}
        </p>
        <DataTable
          rows={transfer.items}
          columns={[
            { header: 'Article', cell: (i) => `${i.product.reference} – ${i.product.name}` },
            { header: 'Expédié', cell: (i) => formatNumber(i.quantitySent), className: 'text-right' },
            {
              header: 'Quantité reçue',
              cell: (i) => (
                <Input
                  type="number"
                  min={1}
                  max={i.quantitySent}
                  disabled={i.product.isSerialized}
                  value={quantities[i.productId]}
                  onChange={(e) =>
                    setQuantities({ ...quantities, [i.productId]: e.target.value })
                  }
                  className="w-24"
                />
              ),
            },
          ]}
        />
        <Field label="Observations">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </form>
    </Modal>
  );
}

export default function TransfersPage() {
  const list = usePaginatedList(transfersService.list);
  const { options: warehouseOptions } = useWarehouses();

  const [creating, setCreating] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState(null);
  const [selected, setSelected] = useState(null);

  const columns = [
    { header: 'Référence', cell: (row) => <span className="font-medium">{row.reference}</span> },
    { header: 'Source', cell: (row) => row.sourceWarehouse?.name },
    { header: 'Destination', cell: (row) => row.destinationWarehouse?.name },
    { header: 'Date envoi', cell: (row) => formatDateTime(row.sentAt) },
    { header: 'Initié par', cell: (row) => fullName(row.initiatedBy) },
    { header: 'Statut', cell: (row) => <StatusBadge map={TRANSFER_STATUS} value={row.status} /> },
    {
      header: '',
      cell: (row) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <PdfButton
            path={`bon-transfert/${row.id}`}
            filename={`bon-transfert-${row.reference}.pdf`}
          />
          {row.status === 'EN_COURS' && (
            <Button size="sm" variant="success" onClick={() => setReceiveTarget(row)}>
              <CheckCircle2 size={14} /> Réceptionner
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Transferts inter-dépôts"
        description="Expédition et réception de matériel entre dépôts et agences régionales."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} /> Nouveau transfert
          </Button>
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(value) => list.setFilter('search', value)}
            placeholder="Référence, dépôt…"
          />
          <Select
            value={list.filters.status ?? ''}
            onChange={(e) => list.setFilter('status', e.target.value)}
            options={toOptions(TRANSFER_STATUS)}
            placeholder="Tous les statuts"
          />
          <Select
            value={list.filters.sourceWarehouseId ?? ''}
            onChange={(e) => list.setFilter('sourceWarehouseId', e.target.value)}
            options={warehouseOptions}
            placeholder="Tous dépôts sources"
          />
          <Select
            value={list.filters.destinationWarehouseId ?? ''}
            onChange={(e) => list.setFilter('destinationWarehouseId', e.target.value)}
            options={warehouseOptions}
            placeholder="Toutes destinations"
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

      {creating && (
        <TransferFormModal
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            list.reload();
          }}
        />
      )}

      {receiveTarget && (
        <ReceiveTransferModal
          transfer={receiveTarget}
          onClose={() => setReceiveTarget(null)}
          onSaved={() => {
            setReceiveTarget(null);
            list.reload();
          }}
        />
      )}

      <Modal
        open={Boolean(selected)}
        size="lg"
        title={selected ? `Transfert ${selected.reference}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div>
                <span className="text-xs text-gray-500">Source</span>
                <p className="font-medium">{selected.sourceWarehouse.name}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">Destination</span>
                <p className="font-medium">{selected.destinationWarehouse.name}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">Statut</span>
                <div><StatusBadge map={TRANSFER_STATUS} value={selected.status} /></div>
              </div>
            </div>
            <DataTable
              rows={selected.items ?? []}
              columns={[
                { header: 'Article', cell: (i) => `${i.product.reference} – ${i.product.name}` },
                { header: 'Expédié', cell: (i) => formatNumber(i.quantitySent), className: 'text-right' },
                {
                  header: 'Reçu',
                  cell: (i) => (i.quantityReceived !== null ? formatNumber(i.quantityReceived) : '—'),
                  className: 'text-right',
                },
                {
                  header: 'N° série',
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
    </div>
  );
}
