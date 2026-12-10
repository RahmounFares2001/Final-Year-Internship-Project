import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { StatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../components/ui/Card';
import DataTable from '../components/ui/DataTable';
import { Checkbox, Field, Input, Select } from '../components/ui/Form';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import SearchInput from '../components/ui/SearchInput';
import { useAction } from '../hooks/useAction';
import { usePaginatedList } from '../hooks/useData';
import { useCategories, useWarehouses } from '../hooks/useLookups';
import { stockService } from '../services/stock.service';
import { ALERT_LEVELS } from '../utils/constants';
import { formatCurrency, formatNumber } from '../utils/helpers';

function LocationModal({ item, onClose, onSaved }) {
  const { busy, run } = useAction();
  const [locationCode, setLocationCode] = useState(item.locationCode ?? '');

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () => stockService.updateLocation(item.warehouse.id, item.product.id, locationCode.trim()),
      'Emplacement mis à jour.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="sm"
      title="Emplacement de stockage"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="location-form" disabled={busy || !locationCode.trim()}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="location-form" onSubmit={handleSubmit} className="space-y-3">
        <p className="text-sm text-gray-600">
          {item.product.reference} – {item.product.name}
          <br />
          Dépôt : {item.warehouse.name}
        </p>
        <Field label="Code emplacement" hint="Exemple : AL-B3-R1 (allée, travée, rayon).">
          <Input value={locationCode} onChange={(e) => setLocationCode(e.target.value)} required />
        </Field>
      </form>
    </Modal>
  );
}

export default function StockPage() {
  const [searchParams] = useSearchParams();
  const list = usePaginatedList(stockService.list, {
    warehouseId: searchParams.get('warehouseId') ?? '',
  });
  const { options: warehouseOptions } = useWarehouses();
  const { options: categoryOptions } = useCategories();
  const [locationTarget, setLocationTarget] = useState(null);

  const columns = [
    { header: 'Dépôt', cell: (row) => row.warehouse.name },
    {
      header: 'Article',
      cell: (row) => (
        <span>
          <span className="font-medium">{row.product.reference}</span> – {row.product.name}
        </span>
      ),
    },
    { header: 'Famille', cell: (row) => row.product.category.name },
    { header: 'Emplacement', cell: (row) => row.locationCode ?? '—' },
    { header: 'Quantité', cell: (row) => formatNumber(row.quantity), className: 'text-right' },
    { header: 'Réservé', cell: (row) => formatNumber(row.reservedQuantity), className: 'text-right' },
    { header: 'Disponible', cell: (row) => formatNumber(row.availableQuantity), className: 'text-right' },
    { header: 'Valeur', cell: (row) => formatCurrency(row.valuation), className: 'text-right' },
    { header: 'Alerte', cell: (row) => <StatusBadge map={ALERT_LEVELS} value={row.alertLevel} /> },
    {
      header: '',
      cell: (row) => (
        <Button variant="ghost" size="sm" onClick={() => setLocationTarget(row)} aria-label="Emplacement">
          <Pencil size={15} />
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Niveaux de stock"
        description="Quantités par dépôt, alertes de rupture et de seuil critique."
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(value) => list.setFilter('search', value)}
            placeholder="Article, dépôt, emplacement…"
          />
          <Select
            value={list.filters.warehouseId ?? ''}
            onChange={(e) => list.setFilter('warehouseId', e.target.value)}
            options={warehouseOptions}
            placeholder="Tous les dépôts"
          />
          <Select
            value={list.filters.categoryId ?? ''}
            onChange={(e) => list.setFilter('categoryId', e.target.value)}
            options={categoryOptions}
            placeholder="Toutes les familles"
          />
          <div className="flex flex-wrap items-center gap-4">
            <Checkbox
              label="Ruptures"
              checked={Boolean(list.filters.outOfStockOnly)}
              onChange={(e) => list.setFilter('outOfStockOnly', e.target.checked || '')}
            />
            <Checkbox
              label="Sous le seuil"
              checked={Boolean(list.filters.belowThresholdOnly)}
              onChange={(e) => list.setFilter('belowThresholdOnly', e.target.checked || '')}
            />
          </div>
        </FilterBar>
        <DataTable columns={columns} rows={list.items} loading={list.loading} />
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </Card>

      {locationTarget && (
        <LocationModal
          item={locationTarget}
          onClose={() => setLocationTarget(null)}
          onSaved={() => {
            setLocationTarget(null);
            list.reload();
          }}
        />
      )}
    </div>
  );
}
