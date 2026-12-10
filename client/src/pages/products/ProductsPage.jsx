import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import ProductFormModal from '../../components/products/ProductFormModal';
import ArchiveDialog from '../../components/ui/ArchiveDialog';
import Badge, { ArchivedBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Checkbox, Select } from '../../components/ui/Form';
import Pagination from '../../components/ui/Pagination';
import RowActions from '../../components/ui/RowActions';
import SearchInput from '../../components/ui/SearchInput';
import { useAuth } from '../../context/AuthContext';
import { usePaginatedList } from '../../hooks/useData';
import { useCategories } from '../../hooks/useLookups';
import { productsService } from '../../services/catalog.service';
import { canManage } from '../../utils/constants';
import { formatCurrency, formatNumber } from '../../utils/helpers';

export default function ProductsPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const navigate = useNavigate();
  const list = usePaginatedList(productsService.list);
  const { options: categoryOptions } = useCategories();

  const [formTarget, setFormTarget] = useState(null); // { product } | null
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = [
    { header: 'Référence', cell: (row) => <span className="font-medium">{row.reference}</span> },
    { header: 'Désignation', cell: (row) => row.name },
    {
      header: 'Famille',
      cell: (row) =>
        row.category.parent ? `${row.category.parent.name} › ${row.category.name}` : row.category.name,
    },
    { header: 'Prix unitaire', cell: (row) => formatCurrency(row.unitPrice), className: 'text-right' },
    {
      header: 'Stock',
      className: 'text-right',
      cell: (row) => (
        <span className={row.totalStock <= row.minStockThreshold ? 'font-semibold text-red-600' : ''}>
          {formatNumber(row.totalStock)} {row.unit}
        </span>
      ),
    },
    { header: 'Seuil / Sécurité', cell: (row) => `${row.minStockThreshold} / ${row.safetyStock}`, className: 'text-right' },
    {
      header: 'N° série',
      cell: (row) => (row.isSerialized ? <Badge tone="blue">Oui</Badge> : <Badge>Non</Badge>),
    },
    { header: 'Statut', cell: (row) => <ArchivedBadge archivedAt={row.archivedAt} /> },
  ];
  if (manager) {
    columns.push({
      header: '',
      cell: (row) => (
        <RowActions
          row={row}
          onEdit={(product) => setFormTarget({ product })}
          onToggleArchive={setArchiveTarget}
        />
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Articles et équipements"
        description="Catalogue des articles avec seuils d’alerte et suivi par numéro de série."
        actions={
          manager && (
            <Button onClick={() => setFormTarget({ product: null })}>
              <Plus size={16} /> Nouvel article
            </Button>
          )
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(value) => list.setFilter('search', value)}
            placeholder="Référence, désignation…"
          />
          <Select
            value={list.filters.categoryId ?? ''}
            onChange={(e) => list.setFilter('categoryId', e.target.value)}
            options={categoryOptions}
            placeholder="Toutes les familles"
          />
          <Select
            value={list.filters.isSerialized ?? ''}
            onChange={(e) => list.setFilter('isSerialized', e.target.value)}
            options={[
              { value: 'true', label: 'Avec numéro de série' },
              { value: 'false', label: 'Sans numéro de série' },
            ]}
            placeholder="Suivi par série : tous"
          />
          <div className="flex flex-wrap items-center gap-4">
            <Checkbox
              label="Sous le seuil"
              checked={Boolean(list.filters.lowStockOnly)}
              onChange={(e) => list.setFilter('lowStockOnly', e.target.checked || '')}
            />
            <Checkbox
              label="Archivés"
              checked={Boolean(list.filters.includeArchived)}
              onChange={(e) => list.setFilter('includeArchived', e.target.checked || '')}
            />
          </div>
        </FilterBar>
        <DataTable
          columns={columns}
          rows={list.items}
          loading={list.loading}
          onRowClick={(row) => navigate(`/products/${row.id}`)}
        />
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </Card>

      {formTarget && (
        <ProductFormModal
          product={formTarget.product}
          onClose={() => setFormTarget(null)}
          onSaved={() => {
            setFormTarget(null);
            list.reload();
          }}
        />
      )}
      <ArchiveDialog
        target={archiveTarget}
        noun="l’article"
        service={productsService}
        onClose={() => setArchiveTarget(null)}
        onDone={() => {
          setArchiveTarget(null);
          list.reload();
        }}
      />
    </div>
  );
}
