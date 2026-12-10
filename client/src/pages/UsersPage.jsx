import { useState } from 'react';
import { Plus } from 'lucide-react';
import ArchiveDialog from '../components/ui/ArchiveDialog';
import Badge from '../components/ui/Badge';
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
import { usersService } from '../services/auth.service';
import { ROLE_LABELS, toOptions } from '../utils/constants';
import { fullName } from '../utils/helpers';

function UserFormModal({ userItem, onClose, onSaved }) {
  const { busy, run } = useAction();
  const editing = Boolean(userItem);
  const [form, setForm] = useState({
    email: userItem?.email ?? '',
    password: '',
    firstName: userItem?.firstName ?? '',
    lastName: userItem?.lastName ?? '',
    phone: userItem?.phone ?? '',
    department: userItem?.department ?? '',
    role: userItem?.role ?? 'MAGASINIER',
    isActive: userItem?.isActive ?? true,
  });

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () =>
        editing
          ? usersService.update(userItem.id, {
              firstName: form.firstName,
              lastName: form.lastName,
              phone: form.phone,
              department: form.department,
              role: form.role,
              isActive: form.isActive,
            })
          : usersService.create({
              email: form.email,
              password: form.password,
              firstName: form.firstName,
              lastName: form.lastName,
              phone: form.phone,
              department: form.department,
              role: form.role,
            }),
      editing ? 'Utilisateur modifié.' : 'Utilisateur créé.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title={editing ? 'Modifier l’utilisateur' : 'Nouvel utilisateur'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="user-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Adresse e-mail" required={!editing}>
            <Input
              type="email"
              value={form.email}
              onChange={set('email')}
              disabled={editing}
              required={!editing}
            />
          </Field>
          {!editing && (
            <Field label="Mot de passe" required hint="8 caractères minimum.">
              <Input
                type="password"
                minLength={8}
                value={form.password}
                onChange={set('password')}
                required
              />
            </Field>
          )}
          <Field label="Prénom" required>
            <Input value={form.firstName} onChange={set('firstName')} required />
          </Field>
          <Field label="Nom" required>
            <Input value={form.lastName} onChange={set('lastName')} required />
          </Field>
          <Field label="Rôle" required>
            <Select
              value={form.role}
              onChange={set('role')}
              options={toOptions(ROLE_LABELS)}
            />
          </Field>
          <Field label="Téléphone">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="Service / Dépôt">
            <Input value={form.department} onChange={set('department')} />
          </Field>
        </div>
        {editing && (
          <Checkbox
            label="Compte actif"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
        )}
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const list = usePaginatedList(usersService.list);

  const [formTarget, setFormTarget] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = [
    { header: 'Nom', cell: (r) => <span className="font-medium">{fullName(r)}</span> },
    { header: 'E-mail', cell: (r) => r.email },
    { header: 'Rôle', cell: (r) => <Badge tone="blue">{ROLE_LABELS[r.role]}</Badge> },
    { header: 'Service', cell: (r) => r.department ?? '—' },
    {
      header: 'Statut',
      cell: (r) =>
        r.archivedAt ? (
          <Badge>Archivé</Badge>
        ) : r.isActive ? (
          <Badge tone="green">Actif</Badge>
        ) : (
          <Badge tone="amber">Désactivé</Badge>
        ),
    },
    {
      header: '',
      cell: (r) => (
        <RowActions
          row={r}
          onEdit={(u) => setFormTarget({ userItem: u })}
          onToggleArchive={r.id !== currentUser?.id ? setArchiveTarget : undefined}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Utilisateurs et accès"
        description="Gestion des comptes et des rôles (ADMIN, GESTIONNAIRE_STOCK, MAGASINIER)."
        actions={
          <Button onClick={() => setFormTarget({ userItem: null })}>
            <Plus size={16} /> Nouvel utilisateur
          </Button>
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={list.filters.search}
            onChange={(v) => list.setFilter('search', v)}
            placeholder="Nom, e-mail, service…"
          />
          <Select
            value={list.filters.role ?? ''}
            onChange={(e) => list.setFilter('role', e.target.value)}
            options={toOptions(ROLE_LABELS)}
            placeholder="Tous les rôles"
          />
          <Select
            value={list.filters.isActive ?? ''}
            onChange={(e) => list.setFilter('isActive', e.target.value)}
            options={[
              { value: 'true', label: 'Actifs' },
              { value: 'false', label: 'Désactivés' },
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
        <UserFormModal
          userItem={formTarget.userItem}
          onClose={() => setFormTarget(null)}
          onSaved={() => {
            setFormTarget(null);
            list.reload();
          }}
        />
      )}

      <ArchiveDialog
        target={archiveTarget}
        noun="l’utilisateur"
        service={usersService}
        onClose={() => setArchiveTarget(null)}
        onDone={() => {
          setArchiveTarget(null);
          list.reload();
        }}
      />
    </div>
  );
}
