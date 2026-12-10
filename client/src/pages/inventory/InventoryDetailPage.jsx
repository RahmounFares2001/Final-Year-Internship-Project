import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import Badge, { StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardHeader, PageHeader } from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Form';
import PdfButton from '../../components/ui/PdfButton';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useData';
import { inventoryService } from '../../services/operations.service';
import {
  INVENTORY_STATUS,
  INVENTORY_TYPES,
  canManage,
  isAdmin,
} from '../../utils/constants';
import { formatDate, formatNumber, fullName } from '../../utils/helpers';
import { toast } from '../../utils/toast';

export default function InventoryDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const inv = useFetch(() => inventoryService.get(id), [id]);
  const saveAction = useAction();
  const validateAction = useAction();

  const [counts, setCounts] = useState({});
  const [confirmValidate, setConfirmValidate] = useState(false);

  const data = inv.data;

  useEffect(() => {
    if (!data?.items) return;
    const map = {};
    for (const item of data.items) {
      map[item.productId] = {
        physicalQty: item.physicalQty ?? item.theoreticalQty,
        justification: item.justification ?? '',
      };
    }
    setCounts(map);
  }, [data]);

  if (!data) {
    return (
      <p className="text-gray-500">
        {inv.loading ? 'Chargement…' : 'Inventaire introuvable.'}
      </p>
    );
  }

  const locked = data.status === 'VALIDE';

  function updateCount(productId, patch) {
    setCounts((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], ...patch },
    }));
  }

  async function saveCounts(finalize) {
    const items = data.items.map((item) => {
      const entry = counts[item.productId] ?? {};
      return {
        productId: item.productId,
        physicalQty: Number(entry.physicalQty ?? 0),
        ...(entry.justification?.trim()
          ? { justification: entry.justification.trim() }
          : {}),
      };
    });

    if (items.some((i) => !Number.isInteger(i.physicalQty) || i.physicalQty < 0)) {
      toast.error('Les quantités physiques doivent être des entiers >= 0.');
      return;
    }

    const { ok } = await saveAction.run(
      () => inventoryService.recordCounts(id, { finalize, items }),
      finalize ? 'Inventaire finalisé.' : 'Comptages enregistrés.',
    );
    if (ok) inv.reload();
  }

  async function handleValidate() {
    const { ok } = await validateAction.run(
      () => inventoryService.validate(id),
      'Inventaire validé et stock régularisé.',
    );
    if (ok) {
      setConfirmValidate(false);
      inv.reload();
    }
  }

  return (
    <div>
      <Link
        to="/inventory"
        className="mb-3 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"
      >
        <ArrowLeft size={14} /> Retour aux inventaires
      </Link>

      <PageHeader
        title={`Inventaire ${data.reference}`}
        description={`${data.warehouse.name} — ${formatDate(data.inventoryDate)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canManage(user) && (
              <PdfButton
                path={`inventory/${data.id}`}
                filename={`inventaire-${data.reference}.pdf`}
                label="Fiche & Écarts PDF"
                size="md"
              />
            )}
            {!locked && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => saveCounts(false)}
                  disabled={saveAction.busy}
                >
                  <Save size={15} /> Enregistrer brouillon
                </Button>
                <Button onClick={() => saveCounts(true)} disabled={saveAction.busy}>
                  Finaliser le comptage
                </Button>
              </>
            )}
            {!locked && isAdmin(user) && (
              <Button
                variant="success"
                onClick={() => setConfirmValidate(true)}
                disabled={validateAction.busy}
              >
                <CheckCircle2 size={15} /> Valider & régulariser
              </Button>
            )}
          </div>
        }
      />

      <Card className="mb-6">
        <dl className="grid grid-cols-2 gap-4 p-4 md:grid-cols-5">
          <div>
            <dt className="text-xs uppercase text-gray-500">Type</dt>
            <dd className="mt-1"><StatusBadge map={INVENTORY_TYPES} value={data.type} /></dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-gray-500">Statut</dt>
            <dd className="mt-1"><StatusBadge map={INVENTORY_STATUS} value={data.status} /></dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-gray-500">Catégorie</dt>
            <dd className="mt-1 text-sm">{data.category?.name ?? 'Général'}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-gray-500">Créé par</dt>
            <dd className="mt-1 text-sm">{fullName(data.createdBy)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-gray-500">Validé par</dt>
            <dd className="mt-1 text-sm">
              {data.validatedBy ? fullName(data.validatedBy) : 'En attente'}
            </dd>
          </div>
        </dl>
      </Card>

      <Card>
        <CardHeader title="Feuille de comptage et écarts" />
        <DataTable
          rows={data.items}
          columns={[
            {
              header: 'Article',
              cell: (item) => (
                <span>
                  <span className="font-medium">{item.product.reference}</span> –{' '}
                  {item.product.name}
                </span>
              ),
            },
            {
              header: 'Théorique',
              className: 'text-right',
              cell: (item) => formatNumber(item.theoreticalQty),
            },
            {
              header: 'Physique',
              cell: (item) =>
                locked ? (
                  <span className="block text-right">{formatNumber(item.physicalQty)}</span>
                ) : (
                  <Input
                    type="number"
                    min={0}
                    value={counts[item.productId]?.physicalQty ?? ''}
                    onChange={(e) =>
                      updateCount(item.productId, { physicalQty: e.target.value })
                    }
                    className="w-24"
                  />
                ),
            },
            {
              header: 'Écart',
              className: 'text-right',
              cell: (item) => {
                const current = counts[item.productId]?.physicalQty;
                const diff =
                  locked
                    ? item.discrepancy
                    : current !== undefined
                      ? Number(current) - item.theoreticalQty
                      : null;
                if (diff === null) return '—';
                return (
                  <span
                    className={
                      diff === 0
                        ? 'text-gray-500'
                        : diff > 0
                          ? 'font-semibold text-accent-600'
                          : 'font-semibold text-red-600'
                    }
                  >
                    {diff > 0 ? `+${diff}` : diff}
                  </span>
                );
              },
            },
            {
              header: 'Justification',
              cell: (item) =>
                locked ? (
                  <span>{item.justification ?? '—'}</span>
                ) : (
                  <Input
                    value={counts[item.productId]?.justification ?? ''}
                    onChange={(e) =>
                      updateCount(item.productId, { justification: e.target.value })
                    }
                    placeholder="Obligatoire si écart ≠ 0"
                  />
                ),
            },
            {
              header: 'Ajusté',
              cell: (item) =>
                item.isAdjusted ? <Badge tone="green">Oui</Badge> : <Badge>Non</Badge>,
            },
          ]}
        />
      </Card>

      <ConfirmDialog
        open={confirmValidate}
        title="Valider l’inventaire"
        message="La validation mettra à jour définitivement les quantités en stock selon les écarts justifiés. Cette action est irréversible."
        confirmLabel="Valider"
        variant="success"
        busy={validateAction.busy}
        onConfirm={handleValidate}
        onCancel={() => setConfirmValidate(false)}
      />
    </div>
  );
}
