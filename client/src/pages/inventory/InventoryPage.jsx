import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import PdfButton from '../../components/ui/PdfButton';
import SearchInput from '../../components/ui/SearchInput';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { usePaginatedList } from '../../hooks/useData';
import { useCategories, useWarehouses } from '../../hooks/useLookups';
import { inventoryService } from '../../services/operations.service';
import {
  INVENTORY_STATUS,
  INVENTORY_TYPES,
  canManage,
  toOptions,
} from '../../utils/constants';
import { formatDate, fullName } from '../../utils/helpers';

function InventoryFormModal({ onClose, onSaved }) {
  const { busy, run } = useAction();
  const { options: warehouseOptions } = useWarehouses();
  const { options: categoryOptions } = useCategories();

  const [form, setForm] = useState({
    type: 'GENERAL',
    warehouseId: '',
    categoryId: '',
    inventoryDate: '',
    notes: '',
  });

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      type: form.type,
      warehouseId: form.warehouseId,
      ...(form.type === 'CATEGORY' ? { categoryId: form.categoryId } : {}),
      ...(form.inventoryDate ? { inventoryDate: form.inventoryDate } : {}),
      notes: form.notes,
    };

    const { ok, result } = await run(
      () => inventoryService.create(payload),
      'Inventaire créé.',
    );
    if (ok) onSaved(result);
  }

  return (
    <Modal
      open
      title="Nouvel inventaire périodique"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="inventory-form" disabled={busy}>
            Créer la fiche
          </Button>
        </>
      }
    >
      <form id="inventory-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Type d’inventaire" required>
            <Select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              options={toOptions(INVENTORY_TYPES)}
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
        </div>

        {form.type === 'CATEGORY' && (
          <Field label="Catégorie / Famille" required>
            <Select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              options={categoryOptions}
              placeholder="Sélectionner…"
              required
            />
          </Field>
        )}

        <Field label="Date d’inventaire">
          <Input
            type="date"
            value={form.inventoryDate}
            onChange={(e) => setForm({ ...form, inventoryDate: e.target.value })}
          />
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

export default function InventoryPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const navigate = useNavigate();
  const list = usePaginatedList(inventoryService.list);
  const { options: warehouseOptions } = useWarehouses();
  const [creating, setCreating] = useState(false);

  const columns = [
    { header: 'Référence', cell: (r) => <span className="font-medium">{r.reference}</span> },
    { header: 'Date', cell: (r) => formatDate(r.inventoryDate) },
    { header: 'Type', cell: (r) => <StatusBadge map={INVENTORY_TYPES} value={r.type} /> },
    { header: 'Dépôt', cell: (r) => r.warehouse?.name },
    { header: 'Catégorie', cell: (r) => r.category?.name ?? 'Toutes' },
    { header: 'Articles', cell: (r) => r._count?.items ?? 0, className: 'text-right' },
    { header: 'Créé par', cell: (r) => fullName(r.createdBy) },
    { header: 'Statut', cell: (r) => <StatusBadge map={INVENTORY_STATUS} value={r.status} /> },
    {
      header: '',
      cell: (r) =>
        manager ? (
          <PdfButton
            path={`inventory/${r.id}`}
            filename={`inventaire-${r.reference}.pdf`}
          />
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Inventaires"
        description="Inventaires généraux ou par catégorie, comptage physique et validation."
        actions={
          manager && (
            <Button onClick={() => setCreating(true)}>
              <Plus size={16} /> Nouvel inventaire
            </Button>
          )
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(v) => list.setFilter('search', v)}
            placeholder="Référence, dépôt…"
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
            options={toOptions(INVENTORY_TYPES)}
            placeholder="Tous les types"
          />
          <Select
            value={list.filters.status ?? ''}
            onChange={(e) => list.setFilter('status', e.target.value)}
            options={toOptions(INVENTORY_STATUS)}
            placeholder="Tous les statuts"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={list.items}
          loading={list.loading}
          onRowClick={(row) => navigate(`/inventory/${row.id}`)}
        />
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </Card>

      {creating && (
        <InventoryFormModal
          onClose={() => setCreating(false)}
          onSaved={(created) => {
            setCreating(false);
            navigate(`/inventory/${created.id}`);
          }}
        />
      )}
    </div>
  );
}
