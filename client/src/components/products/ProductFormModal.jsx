import { useState } from 'react';
import Button from '../ui/Button';
import { Checkbox, Field, Input, Select, Textarea } from '../ui/Form';
import Modal from '../ui/Modal';
import { useAction } from '../../hooks/useAction';
import { useCategories } from '../../hooks/useLookups';
import { productsService } from '../../services/catalog.service';

const UNITS = ['PIECE', 'METRE', 'KG', 'LITRE', 'LOT', 'BOBINE', 'BOITE', 'CARTON'];

export default function ProductFormModal({ product, onClose, onSaved }) {
  const { busy, run } = useAction();
  const { options: categoryOptions } = useCategories();
  const editing = Boolean(product);

  const [form, setForm] = useState({
    reference: product?.reference ?? '',
    name: product?.name ?? '',
    description: product?.description ?? '',
    unit: product?.unit ?? 'PIECE',
    unitPrice: product ? Number(product.unitPrice) : '',
    minStockThreshold: product?.minStockThreshold ?? 0,
    safetyStock: product?.safetyStock ?? 0,
    isSerialized: product?.isSerialized ?? false,
    categoryId: product?.categoryId ?? '',
  });

  // Keep a unit that was created through the API even if it isn't in our list
  const unitOptions = (UNITS.includes(form.unit) ? UNITS : [form.unit, ...UNITS]).map((unit) => ({
    value: unit,
    label: unit,
  }));

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      ...form,
      unitPrice: Number(form.unitPrice),
      minStockThreshold: Number(form.minStockThreshold),
      safetyStock: Number(form.safetyStock),
    };
    const { ok } = await run(
      () => (editing ? productsService.update(product.id, payload) : productsService.create(payload)),
      editing ? 'Article modifié.' : 'Article créé.',
    );
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title={editing ? 'Modifier l’article' : 'Nouvel article'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="product-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Référence" required>
            <Input value={form.reference} onChange={set('reference')} required />
          </Field>
          <Field label="Désignation" required>
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="Famille / sous-famille" required>
            <Select
              value={form.categoryId}
              onChange={set('categoryId')}
              options={categoryOptions}
              placeholder="Sélectionner…"
              required
            />
          </Field>
          <Field label="Unité de mesure" required>
            <Select value={form.unit} onChange={set('unit')} options={unitOptions} />
          </Field>
          <Field label="Prix unitaire (DZD)" required>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.unitPrice}
              onChange={set('unitPrice')}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Seuil minimum">
              <Input
                type="number"
                min="0"
                value={form.minStockThreshold}
                onChange={set('minStockThreshold')}
              />
            </Field>
            <Field label="Stock de sécurité">
              <Input type="number" min="0" value={form.safetyStock} onChange={set('safetyStock')} />
            </Field>
          </div>
        </div>
        <Field label="Description">
          <Textarea value={form.description} onChange={set('description')} />
        </Field>
        <Checkbox
          label="Suivi par numéro de série (équipements sensibles ou coûteux)"
          checked={form.isSerialized}
          onChange={(e) => setForm({ ...form, isSerialized: e.target.checked })}
        />
      </form>
    </Modal>
  );
}
