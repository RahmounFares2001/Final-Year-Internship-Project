import { useState } from 'react';
import Button from '../ui/Button';
import { Field, Input, Textarea } from '../ui/Form';
import Modal from '../ui/Modal';
import { useAction } from '../../hooks/useAction';
import { suppliersService } from '../../services/partners.service';

export default function SupplierFormModal({ supplier, onClose, onSaved }) {
  const { busy, run } = useAction();
  const editing = Boolean(supplier);
  const [form, setForm] = useState({
    code: supplier?.code ?? '',
    name: supplier?.name ?? '',
    email: supplier?.email ?? '',
    phone: supplier?.phone ?? '',
    city: supplier?.city ?? '',
    address: supplier?.address ?? '',
    taxId: supplier?.taxId ?? '',
    notes: supplier?.notes ?? '',
  });

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const { ok } = await run(
      () => (editing ? suppliersService.update(supplier.id, form) : suppliersService.create(form)),
      editing ? 'Fournisseur modifié.' : 'Fournisseur créé.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title={editing ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="supplier-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Code" required>
            <Input value={form.code} onChange={set('code')} required />
          </Field>
          <Field label="Raison sociale" required>
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Téléphone">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="Ville">
            <Input value={form.city} onChange={set('city')} />
          </Field>
          <Field label="N° d’identification fiscale">
            <Input value={form.taxId} onChange={set('taxId')} />
          </Field>
        </div>
        <Field label="Adresse">
          <Input value={form.address} onChange={set('address')} />
        </Field>
        <Field label="Notes">
          <Textarea value={form.notes} onChange={set('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
