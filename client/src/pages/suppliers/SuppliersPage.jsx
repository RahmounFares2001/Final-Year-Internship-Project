import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import SupplierFormModal from '../../components/suppliers/SupplierFormModal';
import ArchiveDialog from '../../components/ui/ArchiveDialog';
import { ArchivedBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, FilterBar, PageHeader } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Checkbox, Input } from '../../components/ui/Form';
import Pagination from '../../components/ui/Pagination';
import RowActions from '../../components/ui/RowActions';
import SearchInput from '../../components/ui/SearchInput';
import { useAuth } from '../../context/AuthContext';
import { usePaginatedList } from '../../hooks/useData';
import { suppliersService } from '../../services/partners.service';
import { canManage } from '../../utils/constants';

export default function SuppliersPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const navigate = useNavigate();
  const list = usePaginatedList(suppliersService.list);

  const [formTarget, setFormTarget] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = [
    { header: 'Code', cell: (row) => <span className="font-medium">{row.code}</span> },
    { header: 'Raison sociale', cell: (row) => row.name },
    { header: 'Ville', cell: (row) => row.city ?? '—' },
    { header: 'Téléphone', cell: (row) => row.phone ?? '—' },
    { header: 'Contact principal', cell: (row) => row.contacts?.[0]?.fullName ?? '—' },
    { header: 'Commandes', cell: (row) => row._count?.purchaseOrders ?? 0, className: 'text-right' },
    { header: 'Statut', cell: (row) => <ArchivedBadge archivedAt={row.archivedAt} /> },
  ];
  if (manager) {
    columns.push({
      header: '',
      cell: (row) => (
        <RowActions
          row={row}
          onEdit={(supplier) => setFormTarget({ supplier })}
          onToggleArchive={setArchiveTarget}
        />
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Fournisseurs"
        description="Base fournisseurs, contacts et historique des livraisons."
        actions={
          manager && (
            <Button onClick={() => setFormTarget({ supplier: null })}>
              <Plus size={16} /> Nouveau fournisseur
            </Button>
          )
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(value) => list.setFilter('search', value)}
            placeholder="Code, nom, e-mail, ville…"
          />
          <Input
            placeholder="Filtrer par ville"
            value={list.filters.city ?? ''}
            onChange={(e) => list.setFilter('city', e.target.value)}
          />
          <div className="flex items-center">
            <Checkbox
              label="Afficher les archivés"
              checked={Boolean(list.filters.includeArchived)}
              onChange={(e) => list.setFilter('includeArchived', e.target.checked || '')}
            />
          </div>
        </FilterBar>
        <DataTable
          columns={columns}
          rows={list.items}
          loading={list.loading}
          onRowClick={(row) => navigate(`/suppliers/${row.id}`)}
        />
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </Card>

      {formTarget && (
        <SupplierFormModal
          supplier={formTarget.supplier}
          onClose={() => setFormTarget(null)}
          onSaved={() => {
            setFormTarget(null);
            list.reload();
          }}
        />
      )}
      <ArchiveDialog
        target={archiveTarget}
        noun="le fournisseur"
        service={suppliersService}
        onClose={() => setArchiveTarget(null)}
        onDone={() => {
          setArchiveTarget(null);
          list.reload();
        }}
      />
    </div>
  );
}
