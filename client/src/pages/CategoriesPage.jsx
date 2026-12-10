import { useState } from 'react';
import { Plus } from 'lucide-react';
import ArchiveDialog from '../components/ui/ArchiveDialog';
import Button from '../components/ui/Button';
import { ArchivedBadge } from '../components/ui/Badge';
import { Card, FilterBar, PageHeader } from '../components/ui/Card';
import DataTable from '../components/ui/DataTable';
import { Checkbox, Field, Input, Select, Textarea } from '../components/ui/Form';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import RowActions from '../components/ui/RowActions';
import SearchInput from '../components/ui/SearchInput';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';
import { usePaginatedList } from '../hooks/useData';
import { useCategories } from '../hooks/useLookups';
import { categoriesService } from '../services/catalog.service';
import { canManage } from '../utils/constants';

function CategoryFormModal({ category, parentOptions, onClose, onSaved }) {
  const { busy, run } = useAction();
  const editing = Boolean(category);
  const [form, setForm] = useState({
    code: category?.code ?? '',
    name: category?.name ?? '',
    description: category?.description ?? '',
    parentId: category?.parentId ?? '',
  });

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () =>
        editing
          ? categoriesService.update(category.id, { ...form, parentId: form.parentId || null })
          : categoriesService.create(form),
      editing ? 'Famille modifiée.' : 'Famille créée.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      title={editing ? 'Modifier la famille' : 'Nouvelle famille'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="category-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Code" required>
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
          </Field>
          <Field label="Désignation" required>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </Field>
        </div>
        <Field label="Famille parente" hint="Laisser vide pour créer une famille principale.">
          <Select
            value={form.parentId}
            onChange={(e) => setForm({ ...form, parentId: e.target.value })}
            options={parentOptions.filter((option) => option.value !== category?.id)}
            placeholder="Aucune (famille principale)"
          />
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function CategoriesPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const list = usePaginatedList(categoriesService.list);
  const { options: parentOptions, reload: reloadOptions } = useCategories();

  const [formTarget, setFormTarget] = useState(null); // { category } | null
  const [archiveTarget, setArchiveTarget] = useState(null);

  function refresh() {
    list.reload();
    reloadOptions();
  }

  const columns = [
    { header: 'Code', cell: (row) => <span className="font-medium">{row.code}</span> },
    { header: 'Désignation', cell: (row) => row.name },
    { header: 'Famille parente', cell: (row) => row.parent?.name ?? '—' },
    { header: 'Sous-familles', cell: (row) => row._count?.children ?? 0, className: 'text-right' },
    { header: 'Articles', cell: (row) => row._count?.products ?? 0, className: 'text-right' },
    { header: 'Statut', cell: (row) => <ArchivedBadge archivedAt={row.archivedAt} /> },
  ];
  if (manager) {
    columns.push({
      header: '',
      cell: (row) => (
        <RowActions
          row={row}
          onEdit={(category) => setFormTarget({ category })}
          onToggleArchive={setArchiveTarget}
        />
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Familles et sous-familles"
        description="Classification des articles (réseau, modems / ONT, fibre optique, informatique, outillage…)."
        actions={
          manager && (
            <Button onClick={() => setFormTarget({ category: null })}>
              <Plus size={16} /> Nouvelle famille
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
            value={list.filters.parentId ?? ''}
            onChange={(e) => list.setFilter('parentId', e.target.value)}
            options={parentOptions}
            placeholder="Toutes les familles"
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
        <CategoryFormModal
          category={formTarget.category}
          parentOptions={parentOptions}
          onClose={() => setFormTarget(null)}
          onSaved={() => {
            setFormTarget(null);
            refresh();
          }}
        />
      )}
      <ArchiveDialog
        target={archiveTarget}
        noun="la famille"
        service={categoriesService}
        onClose={() => setArchiveTarget(null)}
        onDone={() => {
          setArchiveTarget(null);
          refresh();
        }}
      />
    </div>
  );
}
