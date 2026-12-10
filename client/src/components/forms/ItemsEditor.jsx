import { Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { splitSerials } from '../../utils/helpers';

export const emptyItem = () => ({ productId: '', quantity: 1, unitPrice: '', serials: '' });

// Converts the form rows to the API shape. Only sends what the page asks for.
export function buildItems(items, { price = false, serials = false } = {}) {
  return items.map((item) => ({
    productId: item.productId,
    quantity: Number(item.quantity),
    ...(price && item.unitPrice !== '' ? { unitPrice: Number(item.unitPrice) } : {}),
    ...(serials && item.serials.trim() ? { serialNumbers: splitSerials(item.serials) } : {}),
  }));
}

// Returns an error message, or null when the rows look valid
export function validateItems(items, products, { serials = false } = {}) {
  if (items.length === 0) return 'Ajoutez au moins un article.';
  const seen = new Set();
  for (const item of items) {
    if (!item.productId) return 'Sélectionnez un article pour chaque ligne.';
    if (seen.has(item.productId)) return 'Un même article ne peut apparaître qu’une seule fois.';
    seen.add(item.productId);
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
      return 'Les quantités doivent être des entiers supérieurs à 0.';
    }
    const product = products.find((p) => p.id === item.productId);
    if (serials && product?.isSerialized) {
      const count = splitSerials(item.serials).length;
      if (count !== Number(item.quantity)) {
        return `${product.reference} : ${item.quantity} numéro(s) de série requis, ${count} saisi(s).`;
      }
    }
  }
  return null;
}

export default function ItemsEditor({
  products,
  items,
  onChange,
  showPrice = false,
  priceLabel = 'Prix unitaire',
  showSerials = false,
}) {
  const productOptions = products.map((p) => ({ value: p.id, label: `${p.reference} – ${p.name}` }));

  function update(index, patch) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const product = products.find((p) => p.id === item.productId);
        return (
          <div key={index} className="rounded-md border border-gray-200 bg-gray-50 p-3">
            <div className="grid grid-cols-12 gap-2">
              <Field label="Article" className="col-span-12 sm:col-span-6">
                <Select
                  value={item.productId}
                  onChange={(e) => update(index, { productId: e.target.value })}
                  options={productOptions}
                  placeholder="Sélectionner…"
                />
              </Field>
              <Field label="Quantité" className="col-span-6 sm:col-span-2">
                <Input
                  type="number"
                  min="1"
                  value={item.quantity}
                  onChange={(e) => update(index, { quantity: e.target.value })}
                />
              </Field>
              {showPrice && (
                <Field label={priceLabel} className="col-span-6 sm:col-span-3">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => update(index, { unitPrice: e.target.value })}
                    placeholder={product ? String(Number(product.unitPrice)) : ''}
                  />
                </Field>
              )}
              <div className="col-span-12 flex items-end justify-end sm:col-span-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                  disabled={items.length === 1}
                  aria-label="Supprimer la ligne"
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
            {showSerials && product?.isSerialized && (
              <Field
                label="Numéros de série"
                className="mt-2"
                hint="Un numéro par ligne (ou séparés par des virgules)."
              >
                <Textarea
                  rows={2}
                  value={item.serials}
                  onChange={(e) => update(index, { serials: e.target.value })}
                />
              </Field>
            )}
          </div>
        );
      })}
      <Button variant="secondary" size="sm" onClick={() => onChange([...items, emptyItem()])}>
        <Plus size={14} /> Ajouter un article
      </Button>
    </div>
  );
}
