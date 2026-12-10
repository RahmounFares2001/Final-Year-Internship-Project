import { useState } from 'react';
import { Card, CardHeader, PageHeader } from '../components/ui/Card';
import { Field, Input, Select } from '../components/ui/Form';
import PdfButton from '../components/ui/PdfButton';
import { useWarehouses } from '../hooks/useLookups';

export default function ReportsPage() {
  const { options: warehouseOptions } = useWarehouses();
  const now = new Date();

  const [stockFilter, setStockFilter] = useState({ warehouseId: '', asOfDate: '' });
  const [lowStockWh, setLowStockWh] = useState('');
  const [periodic, setPeriodic] = useState({
    periodType: 'monthly',
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    quarter: Math.floor(now.getMonth() / 3) + 1,
    warehouseId: '',
  });

  return (
    <div>
      <PageHeader
        title="Rapports PDF"
        description="Génération des rapports officiels Algérie Télécom au format PDF."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="État global des stocks valorisé" />
          <div className="space-y-4 p-4">
            <Field label="Dépôt">
              <Select
                value={stockFilter.warehouseId}
                onChange={(e) =>
                  setStockFilter({ ...stockFilter, warehouseId: e.target.value })
                }
                options={warehouseOptions}
                placeholder="Tous les dépôts"
              />
            </Field>
            <Field
              label="Date de situation"
              hint="Laisser vide pour la situation actuelle."
            >
              <Input
                type="date"
                value={stockFilter.asOfDate}
                onChange={(e) =>
                  setStockFilter({ ...stockFilter, asOfDate: e.target.value })
                }
              />
            </Field>
            <PdfButton
              path="stock-global"
              params={{
                warehouseId: stockFilter.warehouseId,
                asOfDate: stockFilter.asOfDate
                  ? `${stockFilter.asOfDate}T23:59:59.999Z`
                  : '',
              }}
              filename="etat-stock-global.pdf"
              label="Télécharger le PDF"
              size="md"
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Articles sous le seuil d’alerte" />
          <div className="space-y-4 p-4">
            <Field label="Dépôt">
              <Select
                value={lowStockWh}
                onChange={(e) => setLowStockWh(e.target.value)}
                options={warehouseOptions}
                placeholder="Tous les dépôts"
              />
            </Field>
            <PdfButton
              path="low-stock"
              params={{ warehouseId: lowStockWh }}
              filename="rapport-seuil-alerte.pdf"
              label="Télécharger le PDF"
              size="md"
            />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Rapport périodique des mouvements" />
          <div className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Field label="Périodicité">
                <Select
                  value={periodic.periodType}
                  onChange={(e) =>
                    setPeriodic({ ...periodic, periodType: e.target.value })
                  }
                  options={[
                    { value: 'monthly', label: 'Mensuel' },
                    { value: 'quarterly', label: 'Trimestriel' },
                    { value: 'annual', label: 'Annuel' },
                  ]}
                />
              </Field>
              <Field label="Année">
                <Input
                  type="number"
                  min={2020}
                  max={2100}
                  value={periodic.year}
                  onChange={(e) =>
                    setPeriodic({ ...periodic, year: Number(e.target.value) })
                  }
                />
              </Field>
              {periodic.periodType === 'monthly' && (
                <Field label="Mois (1–12)">
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={periodic.month}
                    onChange={(e) =>
                      setPeriodic({ ...periodic, month: Number(e.target.value) })
                    }
                  />
                </Field>
              )}
              {periodic.periodType === 'quarterly' && (
                <Field label="Trimestre (1–4)">
                  <Input
                    type="number"
                    min={1}
                    max={4}
                    value={periodic.quarter}
                    onChange={(e) =>
                      setPeriodic({ ...periodic, quarter: Number(e.target.value) })
                    }
                  />
                </Field>
              )}
              <Field label="Dépôt">
                <Select
                  value={periodic.warehouseId}
                  onChange={(e) =>
                    setPeriodic({ ...periodic, warehouseId: e.target.value })
                  }
                  options={warehouseOptions}
                  placeholder="Tous les dépôts"
                />
              </Field>
            </div>
            <PdfButton
              path="movements-periodic"
              params={{
                periodType: periodic.periodType,
                year: periodic.year,
                ...(periodic.periodType === 'monthly' ? { month: periodic.month } : {}),
                ...(periodic.periodType === 'quarterly'
                  ? { quarter: periodic.quarter }
                  : {}),
                warehouseId: periodic.warehouseId,
              }}
              filename={`rapport-mouvements-${periodic.periodType}-${periodic.year}.pdf`}
              label="Télécharger le PDF"
              size="md"
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
