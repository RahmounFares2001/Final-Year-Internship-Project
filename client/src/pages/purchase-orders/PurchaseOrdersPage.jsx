import { useState } from 'react';
import { Check, PackageCheck, Plus, X } from 'lucide-react';
import ItemsEditor, {
  emptyItem,
  validateItems,
} from '../../components/forms/ItemsEditor';
import { StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, FilterBar, PageHeader, Tabs } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import PdfButton from '../../components/ui/PdfButton';
import SearchInput from '../../components/ui/SearchInput';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { usePaginatedList } from '../../hooks/useData';
import { useProducts, useSuppliers, useWarehouses } from '../../hooks/useLookups';
import { purchaseOrdersService } from '../../services/operations.service';
import {
  PURCHASE_ORDER_STATUS,
  REPLENISHMENT_STATUS,
  canManage,
  toOptions,
} from '../../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  fullName,
  splitSerials,
} from '../../utils/helpers';
import { toast } from '../../utils/toast';

function PurchaseOrderFormModal({ onClose, onSaved }) {
  const { busy, run } = useAction();
  const { options: supplierOptions } = useSuppliers();
  const { options: warehouseOptions } = useWarehouses();
  const { products } = useProducts();

  const [form, setForm] = useState({
    supplierId: '',
    warehouseId: '',
    expectedDate: '',
    notes: '',
  });
  const [items, setItems] = useState([emptyItem()]);

  async function handleSubmit(event) {
    event.preventDefault();
    const err = validateItems(items, products);
    if (err) {
      toast.error(err);
      return;
    }

    const payload = {
      ...form,
      items: items.map((i) => ({
        productId: i.productId,
        quantityOrdered: Number(i.quantity),
        ...(i.unitPrice !== '' ? { unitPrice: Number(i.unitPrice) } : {}),
      })),
    };

    const { ok } = await run(
      () => purchaseOrdersService.create(payload),
      'Bon de commande créé.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title="Nouveau bon de commande fournisseur"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="po-form" disabled={busy}>
            Créer la commande
          </Button>
        </>
      }
    >
      <form id="po-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Fournisseur" required>
            <Select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              options={supplierOptions}
              placeholder="Sélectionner…"
              required
            />
          </Field>
          <Field label="Dépôt de livraison" required>
            <Select
              value={form.warehouseId}
              onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
              options={warehouseOptions}
              placeholder="Sélectionner…"
              required
            />
          </Field>
          <Field label="Livraison prévue">
            <Input
              type="date"
              value={form.expectedDate}
              onChange={(e) => setForm({ ...form, expectedDate: e.target.value })}
            />
          </Field>
        </div>

        <Field label="Articles commandés" required>
          <ItemsEditor products={products} items={items} onChange={setItems} showPrice />
        </Field>

        <Field label="Notes">
          <Textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            rows={2}
          />
        </Field>
      </form>
    </Modal>
  );
}

function ReceiveOrderModal({ order, onClose, onSaved }) {
  const { busy, run } = useAction();
  const pendingItems = order.items.filter(
    (i) => i.quantityOrdered - i.quantityReceived > 0,
  );
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState(() =>
    pendingItems.map((i) => ({
      productId: i.productId,
      reference: i.product.reference,
      name: i.product.name,
      isSerialized: i.product.isSerialized,
      remaining: i.quantityOrdered - i.quantityReceived,
      quantityReceived: i.quantityOrdered - i.quantityReceived,
      serials: '',
    })),
  );

  function updateRow(index, patch) {
    setRows(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const activeRows = rows.filter((r) => Number(r.quantityReceived) > 0);
    if (activeRows.length === 0) {
      toast.error('Saisissez au moins une quantité reçue.');
      return;
    }

    for (const r of activeRows) {
      const qty = Number(r.quantityReceived);
      if (qty > r.remaining) {
        toast.error(`${r.reference} : quantité reçue supérieure au reliquat (${r.remaining}).`);
        return;
      }
      if (r.isSerialized && splitSerials(r.serials).length !== qty) {
        toast.error(`${r.reference} : ${qty} numéro(s) de série requis.`);
        return;
      }
    }

    const payload = {
      notes,
      items: activeRows.map((r) => ({
        productId: r.productId,
        quantityReceived: Number(r.quantityReceived),
        ...(r.isSerialized ? { serialNumbers: splitSerials(r.serials) } : {}),
      })),
    };

    const { ok } = await run(
      () => purchaseOrdersService.receive(order.id, payload),
      'Réception enregistrée.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title={`Réceptionner ${order.orderNumber}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="receive-po-form" variant="success" disabled={busy}>
            Valider la réception
          </Button>
        </>
      }
    >
      <form id="receive-po-form" onSubmit={handleSubmit} className="space-y-4">
        {rows.map((r, index) => (
          <div key={r.productId} className="rounded-md border border-gray-200 bg-gray-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-medium text-gray-900">
                {r.reference} – {r.name}
                <span className="ml-2 text-xs text-gray-500">(Reliquat : {r.remaining})</span>
              </div>
              <Input
                type="number"
                min={0}
                max={r.remaining}
                value={r.quantityReceived}
                onChange={(e) => updateRow(index, { quantityReceived: e.target.value })}
                className="w-28"
              />
            </div>
            {r.isSerialized && Number(r.quantityReceived) > 0 && (
              <Field
                label="Numéros de série reçus"
                className="mt-2"
                hint={`${r.quantityReceived} numéro(s) requis (un par ligne ou séparés par virgule).`}
              >
                <Textarea
                  rows={2}
                  value={r.serials}
                  onChange={(e) => updateRow(index, { serials: e.target.value })}
                />
              </Field>
            )}
          </div>
        ))}
        <Field label="Notes de réception">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </form>
    </Modal>
  );
}

function ReplenishmentFormModal({ onClose, onSaved }) {
  const { busy, run } = useAction();
  const { options: productOptions } = useProducts();
  const { options: warehouseOptions } = useWarehouses();
  const [form, setForm] = useState({
    productId: '',
    warehouseId: '',
    requestedQty: 1,
    notes: '',
  });

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () =>
        purchaseOrdersService.createReplenishment({
          ...form,
          requestedQty: Number(form.requestedQty),
        }),
      'Demande de réapprovisionnement créée.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      title="Nouvelle demande de réapprovisionnement"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="rep-form" disabled={busy}>
            Soumettre
          </Button>
        </>
      }
    >
      <form id="rep-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Article" required>
          <Select
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
            options={productOptions}
            placeholder="Sélectionner…"
            required
          />
        </Field>
        <Field label="Dépôt" required>
          <Select
            value={form.warehouseId}
            onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
            options={warehouseOptions}
            placeholder="Sélectionner…"
            required
          />
        </Field>
        <Field label="Quantité demandée" required>
          <Input
            type="number"
            min={1}
            value={form.requestedQty}
            onChange={(e) => setForm({ ...form, requestedQty: e.target.value })}
            required
          />
        </Field>
        <Field label="Justification / Notes">
          <Textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            rows={2}
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function PurchaseOrdersPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const [tab, setTab] = useState('orders');

  const orders = usePaginatedList(purchaseOrdersService.list);
  const replenishments = usePaginatedList(purchaseOrdersService.listReplenishments);
  const { options: supplierOptions } = useSuppliers();
  const { options: warehouseOptions } = useWarehouses();
  const action = useAction();

  const [creatingOrder, setCreatingOrder] = useState(false);
  const [creatingRep, setCreatingRep] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  async function handleRepDecision(id, approve) {
    const { ok } = await action.run(
      () =>
        approve
          ? purchaseOrdersService.approveReplenishment(id)
          : purchaseOrdersService.rejectReplenishment(id),
      approve ? 'Demande approuvée.' : 'Demande rejetée.',
    );
    if (ok) replenishments.reload();
  }

  return (
    <div>
      <PageHeader
        title="Commandes et réapprovisionnements"
        description="Bons de commande fournisseurs, réceptions et demandes internes."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setCreatingRep(true)}>
              <Plus size={16} /> Demande réappro.
            </Button>
            {manager && (
              <Button onClick={() => setCreatingOrder(true)}>
                <Plus size={16} /> Bon de commande
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'orders', label: 'Bons de commande' },
          { value: 'replenishments', label: 'Demandes de réapprovisionnement' },
        ]}
      />

      {tab === 'orders' ? (
        <Card>
          <FilterBar>
            <SearchInput
              value={orders.filters.search}
              onChange={(v) => orders.setFilter('search', v)}
              placeholder="N° commande, fournisseur…"
            />
            <Select
              value={orders.filters.supplierId ?? ''}
              onChange={(e) => orders.setFilter('supplierId', e.target.value)}
              options={supplierOptions}
              placeholder="Tous les fournisseurs"
            />
            <Select
              value={orders.filters.warehouseId ?? ''}
              onChange={(e) => orders.setFilter('warehouseId', e.target.value)}
              options={warehouseOptions}
              placeholder="Tous les dépôts"
            />
            <Select
              value={orders.filters.status ?? ''}
              onChange={(e) => orders.setFilter('status', e.target.value)}
              options={toOptions(PURCHASE_ORDER_STATUS)}
              placeholder="Tous les statuts"
            />
          </FilterBar>
          <DataTable
            loading={orders.loading}
            rows={orders.items}
            onRowClick={setSelectedOrder}
            columns={[
              { header: 'N° commande', cell: (r) => <span className="font-medium">{r.orderNumber}</span> },
              { header: 'Date', cell: (r) => formatDate(r.orderDate) },
              { header: 'Fournisseur', cell: (r) => r.supplier?.name },
              { header: 'Dépôt', cell: (r) => r.warehouse?.name },
              { header: 'Montant', cell: (r) => formatCurrency(r.totalAmount), className: 'text-right' },
              { header: 'Statut', cell: (r) => <StatusBadge map={PURCHASE_ORDER_STATUS} value={r.status} /> },
              {
                header: '',
                cell: (r) => (
                  <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                    <PdfButton
                      path={`bon-commande/${r.id}`}
                      filename={`bon-commande-${r.orderNumber}.pdf`}
                    />
                    {r.status !== 'COMPLETE' && (
                      <Button size="sm" variant="success" onClick={() => setReceiveTarget(r)}>
                        <PackageCheck size={14} /> Réceptionner
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
          <Pagination meta={orders.meta} onPageChange={orders.setPage} />
        </Card>
      ) : (
        <Card>
          <FilterBar>
            <SearchInput
              value={replenishments.filters.search}
              onChange={(v) => replenishments.setFilter('search', v)}
              placeholder="Référence, article…"
            />
            <Select
              value={replenishments.filters.warehouseId ?? ''}
              onChange={(e) => replenishments.setFilter('warehouseId', e.target.value)}
              options={warehouseOptions}
              placeholder="Tous les dépôts"
            />
            <Select
              value={replenishments.filters.status ?? ''}
              onChange={(e) => replenishments.setFilter('status', e.target.value)}
              options={toOptions(REPLENISHMENT_STATUS)}
              placeholder="Tous les statuts"
            />
          </FilterBar>
          <DataTable
            loading={replenishments.loading}
            rows={replenishments.items}
            columns={[
              { header: 'Référence', cell: (r) => <span className="font-medium">{r.reference}</span> },
              { header: 'Article', cell: (r) => `${r.product.reference} – ${r.product.name}` },
              { header: 'Dépôt', cell: (r) => r.warehouse.name },
              { header: 'Stock actuel', cell: (r) => formatNumber(r.currentQty), className: 'text-right' },
              { header: 'Qté demandée', cell: (r) => formatNumber(r.requestedQty), className: 'text-right' },
              { header: 'Demandeur', cell: (r) => fullName(r.requestedBy) },
              { header: 'Statut', cell: (r) => <StatusBadge map={REPLENISHMENT_STATUS} value={r.status} /> },
              {
                header: '',
                cell: (r) =>
                  manager && r.status === 'EN_ATTENTE' ? (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => handleRepDecision(r.id, true)}
                        disabled={action.busy}
                        aria-label="Approuver"
                      >
                        <Check size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleRepDecision(r.id, false)}
                        disabled={action.busy}
                        aria-label="Rejeter"
                      >
                        <X size={14} />
                      </Button>
                    </div>
                  ) : null,
              },
            ]}
          />
          <Pagination meta={replenishments.meta} onPageChange={replenishments.setPage} />
        </Card>
      )}

      {creatingOrder && (
        <PurchaseOrderFormModal
          onClose={() => setCreatingOrder(false)}
          onSaved={() => {
            setCreatingOrder(false);
            orders.reload();
          }}
        />
      )}

      {creatingRep && (
        <ReplenishmentFormModal
          onClose={() => setCreatingRep(false)}
          onSaved={() => {
            setCreatingRep(false);
            replenishments.reload();
          }}
        />
      )}

      {receiveTarget && (
        <ReceiveOrderModal
          order={receiveTarget}
          onClose={() => setReceiveTarget(null)}
          onSaved={() => {
            setReceiveTarget(null);
            orders.reload();
          }}
        />
      )}

      <Modal
        open={Boolean(selectedOrder)}
        size="lg"
        title={selectedOrder ? `Commande ${selectedOrder.orderNumber}` : ''}
        onClose={() => setSelectedOrder(null)}
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <span className="text-xs text-gray-500">Fournisseur</span>
                <p className="font-medium">{selectedOrder.supplier?.name}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">Dépôt</span>
                <p>{selectedOrder.warehouse?.name}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">Total</span>
                <p className="font-semibold">{formatCurrency(selectedOrder.totalAmount)}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">Statut</span>
                <div><StatusBadge map={PURCHASE_ORDER_STATUS} value={selectedOrder.status} /></div>
              </div>
            </div>
            <DataTable
              rows={selectedOrder.items ?? []}
              columns={[
                { header: 'Article', cell: (i) => `${i.product.reference} – ${i.product.name}` },
                { header: 'Commandé', cell: (i) => formatNumber(i.quantityOrdered), className: 'text-right' },
                { header: 'Reçu', cell: (i) => formatNumber(i.quantityReceived), className: 'text-right' },
                {
                  header: 'Reliquat',
                  cell: (i) => formatNumber(i.quantityOrdered - i.quantityReceived),
                  className: 'text-right',
                },
                { header: 'P.U', cell: (i) => formatCurrency(i.unitPrice), className: 'text-right' },
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
