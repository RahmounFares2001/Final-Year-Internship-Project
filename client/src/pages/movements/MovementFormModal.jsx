import { useState } from 'react';
import ItemsEditor, {
  buildItems,
  emptyItem,
  validateItems,
} from '../../components/forms/ItemsEditor';
import Button from '../../components/ui/Button';
import { Checkbox, Field, Input, Select, Textarea } from '../../components/ui/Form';
import Modal from '../../components/ui/Modal';
import { useAction } from '../../hooks/useAction';
import { useProducts, useWarehouses } from '../../hooks/useLookups';
import { movementsService } from '../../services/stock.service';
import { DESTINATION_TYPES, toOptions } from '../../utils/constants';
import { toast } from '../../utils/toast';

const MODE_TITLES = {
  ENTRY: 'Nouvelle entrée en stock',
  EXIT: 'Nouvelle sortie de stock',
  RETURN: 'Nouveau retour matériel',
  DISPOSAL: 'Mise au rebut / Déclassement',
};

export default function MovementFormModal({ mode, onClose, onSaved }) {
  const { busy, run } = useAction();
  const { options: warehouseOptions } = useWarehouses();
  const { products } = useProducts();

  const [form, setForm] = useState({
    warehouseId: '',
    destinationType: 'DEPARTMENT',
    destinationName: '',
    recipientName: '',
    requiresApproval: false,
    disposalType: 'DISPOSAL',
    reason: '',
    notes: '',
  });
  const [items, setItems] = useState([emptyItem()]);

  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const error = validateItems(items, products, { serials: true });
    if (error) {
      toast.error(error);
      return;
    }

    const mappedItems = buildItems(items, {
      price: mode === 'ENTRY',
      serials: true,
    });

    let action;
    if (mode === 'ENTRY') {
      action = () =>
        movementsService.createEntry({
          warehouseId: form.warehouseId,
          reason: form.reason,
          notes: form.notes,
          items: mappedItems,
        });
    } else if (mode === 'EXIT') {
      action = () =>
        movementsService.createExit({
          warehouseId: form.warehouseId,
          destinationType: form.destinationType,
          destinationName: form.destinationName,
          recipientName: form.recipientName,
          requiresApproval: form.requiresApproval,
          reason: form.reason,
          notes: form.notes,
          items: mappedItems,
        });
    } else if (mode === 'RETURN') {
      action = () =>
        movementsService.createReturn({
          warehouseId: form.warehouseId,
          destinationType: form.destinationType,
          destinationName: form.destinationName,
          recipientName: form.recipientName,
          reason: form.reason,
          notes: form.notes,
          items: mappedItems,
        });
    } else {
      action = () =>
        movementsService.createDisposal({
          warehouseId: form.warehouseId,
          type: form.disposalType,
          reason: form.reason,
          notes: form.notes,
          items: mappedItems,
        });
    }

    const { ok } = await run(action, 'Mouvement enregistré.');
    if (ok) onSaved();
  }

  return (
    <Modal
      open
      size="lg"
      title={MODE_TITLES[mode]}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="movement-form" disabled={busy}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="movement-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Dépôt" required>
            <Select
              value={form.warehouseId}
              onChange={set('warehouseId')}
              options={warehouseOptions}
              placeholder="Sélectionner un dépôt…"
              required
            />
          </Field>

          {mode === 'DISPOSAL' && (
            <Field label="Type d’opération" required>
              <Select
                value={form.disposalType}
                onChange={set('disposalType')}
                options={[
                  { value: 'DISPOSAL', label: 'Mise au rebut (DISPOSAL)' },
                  { value: 'DOWNGRADE', label: 'Déclassement (DOWNGRADE)' },
                ]}
              />
            </Field>
          )}

          {(mode === 'EXIT' || mode === 'RETURN') && (
            <>
              <Field label="Type de destination" required={mode === 'EXIT'}>
                <Select
                  value={form.destinationType}
                  onChange={set('destinationType')}
                  options={toOptions(DESTINATION_TYPES)}
                />
              </Field>
              <Field label="Service / Agence / Équipe" required={mode === 'EXIT'}>
                <Input
                  value={form.destinationName}
                  onChange={set('destinationName')}
                  required={mode === 'EXIT'}
                />
              </Field>
              <Field label="Bénéficiaire (Décharge)">
                <Input value={form.recipientName} onChange={set('recipientName')} />
              </Field>
            </>
          )}

          <Field label="Motif" required={mode === 'DISPOSAL'}>
            <Input
              value={form.reason}
              onChange={set('reason')}
              required={mode === 'DISPOSAL'}
            />
          </Field>
        </div>

        {mode === 'EXIT' && (
          <Checkbox
            label="Soumettre à approbation (réserve le stock jusqu’à validation)"
            checked={form.requiresApproval}
            onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })}
          />
        )}

        <Field label="Articles" required>
          <ItemsEditor
            products={products}
            items={items}
            onChange={setItems}
            showPrice={mode === 'ENTRY'}
            showSerials
          />
        </Field>

        <Field label="Observations">
          <Textarea value={form.notes} onChange={set('notes')} rows={2} />
        </Field>
      </form>
    </Modal>
  );
}
