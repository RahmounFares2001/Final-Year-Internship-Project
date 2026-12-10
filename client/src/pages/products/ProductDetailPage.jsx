import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
import ProductFormModal from '../../components/products/ProductFormModal';
import Badge, { ArchivedBadge, StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardHeader, PageHeader } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Select } from '../../components/ui/Form';
import Pagination from '../../components/ui/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useFetch, usePaginatedList } from '../../hooks/useData';
import { productsService } from '../../services/catalog.service';
import { SERIAL_STATUS, WAREHOUSE_TYPES, canManage, toOptions } from '../../utils/constants';
import { formatCurrency, formatNumber } from '../../utils/helpers';

function InfoItem({ label, children }) {
  return (
    <div>
      <dt className="text-xs uppercase text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-900">{children || '-'}</dd>
    </div>
  );
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const product = useFetch(() => productsService.get(id), [id]);
  const serials = usePaginatedList((params) => productsService.serials(id, params));
  const [editing, setEditing] = useState(false);

  const data = product.data;
  if (!data) {
    return <p className="text-gray-500">{product.loading ? 'Chargement…' : 'Article introuvable.'}</p>;
  }

  return (
    <div>
      <Link to="/products" className="mb-3 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
        <ArrowLeft size={14} /> Retour aux articles
      </Link>
      <PageHeader
        title={`${data.reference} – ${data.name}`}
        description={data.description}
        actions={
          canManage(user) && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={14} /> Modifier
            </Button>
          )
        }
      />

      <Card className="mb-6">
        <dl className="grid grid-cols-2 gap-4 p-4 md:grid-cols-4">
          <InfoItem label="Famille">
            {data.category.parent ? `${data.category.parent.name} › ${data.category.name}` : data.category.name}
          </InfoItem>
          <InfoItem label="Unité">{data.unit}</InfoItem>
          <InfoItem label="Prix unitaire">{formatCurrency(data.unitPrice)}</InfoItem>
          <InfoItem label="Statut">
            <ArchivedBadge archivedAt={data.archivedAt} />
          </InfoItem>
          <InfoItem label="Stock total">{formatNumber(data.totalStock)}</InfoItem>
          <InfoItem label="Seuil minimum">{formatNumber(data.minStockThreshold)}</InfoItem>
          <InfoItem label="Stock de sécurité">{formatNumber(data.safetyStock)}</InfoItem>
          <InfoItem label="Suivi par n° de série">
            {data.isSerialized ? <Badge tone="blue">Oui</Badge> : <Badge>Non</Badge>}
          </InfoItem>
        </dl>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Stock par dépôt" />
        <DataTable
          rows={data.stockItems}
          emptyMessage="Aucun stock enregistré pour cet article."
          columns={[
            { header: 'Dépôt', cell: (row) => `${row.warehouse.code} – ${row.warehouse.name}` },
            { header: 'Type', cell: (row) => <StatusBadge map={WAREHOUSE_TYPES} value={row.warehouse.type} /> },
            { header: 'Emplacement', cell: (row) => row.locationCode ?? '—' },
            { header: 'Quantité', cell: (row) => formatNumber(row.quantity), className: 'text-right' },
            { header: 'Réservé', cell: (row) => formatNumber(row.reservedQuantity), className: 'text-right' },
          ]}
        />
      </Card>

      {data.isSerialized && (
        <Card>
          <CardHeader title="Numéros de série" />
          <div className="grid grid-cols-1 gap-3 border-b border-gray-200 p-4 sm:grid-cols-3">
            <Select
              value={serials.filters.status ?? ''}
              onChange={(e) => serials.setFilter('status', e.target.value)}
              options={toOptions(SERIAL_STATUS)}
              placeholder="Tous les statuts"
            />
          </div>
          <DataTable
            rows={serials.items}
            loading={serials.loading}
            emptyMessage="Aucun numéro de série."
            columns={[
              { header: 'N° de série', cell: (row) => <span className="font-mono">{row.serialNumber}</span> },
              { header: 'Statut', cell: (row) => <StatusBadge map={SERIAL_STATUS} value={row.status} /> },
              { header: 'Dépôt', cell: (row) => (row.warehouse ? row.warehouse.name : '—') },
            ]}
          />
          <Pagination meta={serials.meta} onPageChange={serials.setPage} />
        </Card>
      )}

      {editing && (
        <ProductFormModal
          product={data}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            product.reload();
          }}
        />
      )}
    </div>
  );
}
