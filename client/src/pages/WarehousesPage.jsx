import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import ArchiveDialog from '../components/ui/ArchiveDialog';
import Badge, { StatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../components/ui/Card';
import DataTable from '../components/ui/DataTable';
import { Checkbox, Field, Input, Select } from '../components/ui/Form';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import RowActions from '../components/ui/RowActions';
import SearchInput from '../components/ui/SearchInput';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';
import { usePaginatedList } from '../hooks/useData';
import { warehousesService } from '../services/partners.service';
import { WAREHOUSE_TYPES, canManage, toOptions } from '../utils/constants';

function WarehouseFormModal({ warehouse, onClose, onSaved }) {
  const { busy, run } = useAction();
  const editing = Boolean(warehouse);
  const [form, setForm] = useState({
    code: warehouse?.code ?? '',
    name: warehouse?.name ?? '',
    type: warehouse?.type ?? 'CENTRAL',
    city: warehouse?.city ?? '',
    region: warehouse?.region ?? '',
    address: warehouse?.address ?? '',
    isActive: warehouse?.isActive ?? true,
  });

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () => (editing ? warehousesService.update(warehouse.id, form) : warehousesService.create(form)),
      editing ? 'Dépôt modifié.' : 'Dépôt créé.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      title={editing ? 'Modifier le dépôt' : 'Nouveau dépôt'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="warehouse-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="warehouse-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Code" required>
            <Input value={form.code} onChange={set('code')} required />
          </Field>
          <Field label="Désignation" required>
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="Type" required>
            <Select value={form.type} onChange={set('type')} options={toOptions(WAREHOUSE_TYPES)} />
          </Field>
          <Field label="Région">
            <Input value={form.region} onChange={set('region')} />
          </Field>
          <Field label="Ville">
            <Input value={form.city} onChange={set('city')} />
          </Field>
          <Field label="Adresse">
            <Input value={form.address} onChange={set('address')} />
          </Field>
        </div>
        <Checkbox
          label="Dépôt actif (peut recevoir et sortir du stock)"
          checked={form.isActive}
          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
        />
      </form>
    </Modal>
  );
}

export default function WarehousesPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const list = usePaginatedList(warehousesService.list);

  const [formTarget, setFormTarget] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = [
    { header: 'Code', cell: (row) => <span className="font-medium">{row.code}</span> },
    { header: 'Désignation', cell: (row) => row.name },
    { header: 'Type', cell: (row) => <StatusBadge map={WAREHOUSE_TYPES} value={row.type} /> },
    { header: 'Région / Ville', cell: (row) => [row.region, row.city].filter(Boolean).join(' / ') || '—' },
    { header: 'Références en stock', cell: (row) => row._count?.stockItems ?? 0, className: 'text-right' },
    {
      header: 'Statut',
      cell: (row) =>
        row.archivedAt ? (
          <Badge>Archivé</Badge>
        ) : row.isActive ? (
          <Badge tone="green">Actif</Badge>
        ) : (
          <Badge tone="amber">Inactif</Badge>
        ),
    },
    {
      header: 'Stock',
      cell: (row) => (
        <Link to={`/stock?warehouseId=${row.id}`} className="text-brand-700 hover:underline">
          Voir le stock
        </Link>
      ),
    },
  ];
  if (manager) {
    columns.push({
      header: '',
      cell: (row) => (
        <RowActions
          row={row}
          onEdit={(warehouse) => setFormTarget({ warehouse })}
          onToggleArchive={setArchiveTarget}
        />
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Dépôts et agences"
        description="Dépôt central, dépôts secondaires et agences régionales."
        actions={
          manager && (
            <Button onClick={() => setFormTarget({ warehouse: null })}>
              <Plus size={16} /> Nouveau dépôt
            </Button>
          )
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(value) => list.setFilter('search', value)}
          />
          <Select
            value={list.filters.type ?? ''}
            onChange={(e) => list.setFilter('type', e.target.value)}
            options={toOptions(WAREHOUSE_TYPES)}
            placeholder="Tous les types"
          />
          <Select
            value={list.filters.isActive ?? ''}
            onChange={(e) => list.setFilter('isActive', e.target.value)}
            options={[
              { value: 'true', label: 'Actifs' },
              { value: 'false', label: 'Inactifs' },
            ]}
            placeholder="Tous les états"
          />
          <div className="flex items-center">
            <Checkbox
              label="Afficher les archivés"
              checked={Boolean(list.filters.includeArchived)}
              onChange={(e) => list.setFilter('includeArchived', e.target.checked || '')}
            />
          </div>
        </FilterBar>
        <DataTable columns={columns} rows={list.items} loading={list.loading} />
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </Card>

      {formTarget && (
        <WarehouseFormModal
          warehouse={formTarget.warehouse}
          onClose={() => setFormTarget(null)}
          onSaved={() => {
            setFormTarget(null);
            list.reload();
          }}
        />
      )}
      <ArchiveDialog
        target={archiveTarget}
        noun="le dépôt"
        service={warehousesService}
        onClose={() => setArchiveTarget(null)}
        onDone={() => {
          setArchiveTarget(null);
          list.reload();
        }}
      />
    </div>
  );
}
