import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import SupplierFormModal from '../../components/suppliers/SupplierFormModal';
import Badge, { ArchivedBadge, StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardHeader, PageHeader } from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import { Checkbox, Field, Input } from '../../components/ui/Form';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useFetch, usePaginatedList } from '../../hooks/useData';
import { suppliersService } from '../../services/partners.service';
import { PURCHASE_ORDER_STATUS, canManage } from '../../utils/constants';
import { formatCurrency, formatDate } from '../../utils/helpers';

function ContactFormModal({ supplierId, contact, onClose, onSaved }) {
  const { busy, run } = useAction();
  const editing = Boolean(contact);
  const [form, setForm] = useState({
    fullName: contact?.fullName ?? '',
    role: contact?.role ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    isPrimary: contact?.isPrimary ?? false,
  });

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () =>
        editing
          ? suppliersService.updateContact(supplierId, contact.id, form)
          : suppliersService.addContact(supplierId, form),
      editing ? 'Contact modifié.' : 'Contact ajouté.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      title={editing ? 'Modifier le contact' : 'Nouveau contact'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="contact-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="contact-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nom complet" required>
            <Input
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </Field>
          <Field label="Fonction">
            <Input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
          </Field>
          <Field label="E-mail">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
          <Field label="Téléphone">
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
        </div>
        <Checkbox
          label="Contact principal"
          checked={form.isPrimary}
          onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
        />
      </form>
    </Modal>
  );
}

export default function SupplierDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const manager = canManage(user);
  const supplier = useFetch(() => suppliersService.get(id), [id]);
  const deliveries = usePaginatedList((params) => suppliersService.deliveries(id, params), {
    limit: 5,
  });
  const removeAction = useAction();

  const [editing, setEditing] = useState(false);
  const [contactTarget, setContactTarget] = useState(null); // { contact } | null
  const [contactToDelete, setContactToDelete] = useState(null);

  const data = supplier.data;
  if (!data) {
    return <p className="text-gray-500">{supplier.loading ? 'Chargement…' : 'Fournisseur introuvable.'}</p>;
  }

  async function removeContact() {
    const { ok } = await removeAction.run(
      () => suppliersService.removeContact(id, contactToDelete.id),
      'Contact supprimé.',
    );
    if (ok) {
      setContactToDelete(null);
      supplier.reload();
    }
  }

  const contactColumns = [
    {
      header: 'Nom',
      cell: (row) => (
        <span className="flex items-center gap-2">
          {row.fullName} {row.isPrimary && <Badge tone="green">Principal</Badge>}
        </span>
      ),
    },
    { header: 'Fonction', cell: (row) => row.role ?? '—' },
    { header: 'E-mail', cell: (row) => row.email ?? '—' },
    { header: 'Téléphone', cell: (row) => row.phone ?? '—' },
  ];
  if (manager) {
    contactColumns.push({
      header: '',
      cell: (row) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => setContactTarget({ contact: row })}>
            <Pencil size={15} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setContactToDelete(row)}>
            <Trash2 size={15} />
          </Button>
        </div>
      ),
    });
  }

  return (
    <div>
      <Link to="/suppliers" className="mb-3 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
        <ArrowLeft size={14} /> Retour aux fournisseurs
      </Link>
      <PageHeader
        title={`${data.code} – ${data.name}`}
        description={[data.address, data.city].filter(Boolean).join(', ')}
        actions={
          manager && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={14} /> Modifier
            </Button>
          )
        }
      />

      <Card className="mb-6">
        <dl className="grid grid-cols-2 gap-4 p-4 md:grid-cols-4">
          {[
            ['E-mail', data.email],
            ['Téléphone', data.phone],
            ['Identification fiscale', data.taxId],
            ['Notes', data.notes],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs uppercase text-gray-500">{label}</dt>
              <dd className="mt-0.5 text-sm text-gray-900">{value || '-'}</dd>
            </div>
          ))}
          <div>
            <dt className="text-xs uppercase text-gray-500">Statut</dt>
            <dd className="mt-0.5">
              <ArchivedBadge archivedAt={data.archivedAt} />
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="mb-6">
        <CardHeader
          title="Personnes à contacter"
          actions={
            manager && (
              <Button size="sm" onClick={() => setContactTarget({ contact: null })}>
                <Plus size={14} /> Ajouter
              </Button>
            )
          }
        />
        <DataTable columns={contactColumns} rows={data.contacts} emptyMessage="Aucun contact." />
      </Card>

      <Card>
        <CardHeader title="Historique des livraisons (commandes)" />
        <DataTable
          rows={deliveries.items}
          loading={deliveries.loading}
          emptyMessage="Aucune commande pour ce fournisseur."
          columns={[
            { header: 'N° commande', cell: (row) => <span className="font-medium">{row.orderNumber}</span> },
            { header: 'Date', cell: (row) => formatDate(row.orderDate) },
            { header: 'Dépôt', cell: (row) => row.warehouse.name },
            {
              header: 'Commandé / Reçu',
              className: 'text-right',
              cell: (row) => {
                const ordered = row.items.reduce((sum, i) => sum + i.quantityOrdered, 0);
                const received = row.items.reduce((sum, i) => sum + i.quantityReceived, 0);
                return `${received} / ${ordered}`;
              },
            },
            { header: 'Montant', cell: (row) => formatCurrency(row.totalAmount), className: 'text-right' },
            { header: 'Statut', cell: (row) => <StatusBadge map={PURCHASE_ORDER_STATUS} value={row.status} /> },
          ]}
        />
        <Pagination meta={deliveries.meta} onPageChange={deliveries.setPage} />
      </Card>

      {editing && (
        <SupplierFormModal
          supplier={data}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            supplier.reload();
          }}
        />
      )}
      {contactTarget && (
        <ContactFormModal
          supplierId={id}
          contact={contactTarget.contact}
          onClose={() => setContactTarget(null)}
          onSaved={() => {
            setContactTarget(null);
            supplier.reload();
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(contactToDelete)}
        title="Supprimer le contact"
        message={`Supprimer ${contactToDelete?.fullName} de ce fournisseur ?`}
        confirmLabel="Supprimer"
        variant="danger"
        busy={removeAction.busy}
        onConfirm={removeContact}
        onCancel={() => setContactToDelete(null)}
      />
    </div>
  );
}
