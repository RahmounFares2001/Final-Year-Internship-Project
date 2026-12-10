import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Boxes,
  Clock,
  Coins,
  Package,
  ShoppingCart,
  Truck,
  Warehouse,
} from 'lucide-react';
import DataTable from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Form';
import { Card, CardHeader, PageHeader, StatCard } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';
import { useFetch } from '../hooks/useData';
import { useWarehouses } from '../hooks/useLookups';
import { dashboardService } from '../services/operations.service';
import { DESTINATION_TYPES, canManage } from '../utils/constants';
import { formatCurrency, formatNumber, toDateInput } from '../utils/helpers';

function defaultFrom() {
  const date = new Date();
  date.setMonth(date.getMonth() - 5, 1);
  return toDateInput(date);
}

const alertColumns = [
  { header: 'Référence', cell: (row) => row.reference },
  { header: 'Désignation', cell: (row) => row.name },
  { header: 'Stock', cell: (row) => formatNumber(row.totalQuantity), className: 'text-right' },
  { header: 'Seuil min.', cell: (row) => formatNumber(row.minStockThreshold), className: 'text-right' },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const manager = canManage(user);
  const { options: warehouseOptions } = useWarehouses();

  const [warehouseId, setWarehouseId] = useState('');
  const [dateFrom, setDateFrom] = useState(defaultFrom());
  const [dateTo, setDateTo] = useState(toDateInput(new Date()));
  const [granularity, setGranularity] = useState('month');

  const range = {
    warehouseId,
    dateFrom,
    dateTo: dateTo ? `${dateTo}T23:59:59.999Z` : '',
  };

  const overview = useFetch(() => dashboardService.overview({ warehouseId }), [warehouseId]);
  const series = useFetch(
    () => (manager ? dashboardService.movementsOverTime({ ...range, granularity }) : Promise.resolve(null)),
    [warehouseId, dateFrom, dateTo, granularity, manager],
  );
  const topConsumed = useFetch(
    () => (manager ? dashboardService.topConsumed({ ...range, limit: 5 }) : Promise.resolve([])),
    [warehouseId, dateFrom, dateTo, manager],
  );
  const departments = useFetch(
    () => (manager ? dashboardService.consumptionByDepartment(range) : Promise.resolve([])),
    [warehouseId, dateFrom, dateTo, manager],
  );

  const kpis = overview.data?.kpis;
  const alerts = overview.data?.alerts;
  const chartData = (series.data?.series ?? []).map((point) => ({
    period: point.period,
    Entrées: point.entriesQty,
    Sorties: point.exitsQty,
  }));

  return (
    <div>
      <PageHeader
        title="Tableau de bord"
        description="Vue d’ensemble du stock et des alertes."
        actions={
          <Select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            options={warehouseOptions}
            placeholder="Tous les dépôts"
          />
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Coins} label="Valeur du stock" value={formatCurrency(kpis?.totalStockValue)} />
        <StatCard icon={Boxes} label="Unités en stock" value={formatNumber(kpis?.totalUnits)} tone="green" />
        <StatCard icon={Package} label="Articles actifs" value={formatNumber(kpis?.totalProducts)} />
        <StatCard icon={Warehouse} label="Dépôts actifs" value={formatNumber(kpis?.totalWarehouses)} tone="gray" />
        <StatCard icon={Clock} label="Sorties à approuver" value={formatNumber(kpis?.pendingMovementApprovals)} tone="amber" />
        <StatCard icon={ShoppingCart} label="Commandes en cours" value={formatNumber(kpis?.pendingPurchaseOrders)} />
        <StatCard icon={Truck} label="Transferts en cours" value={formatNumber(kpis?.inProgressTransfers)} tone="green" />
        <StatCard
          icon={AlertTriangle}
          label="Alertes de stock"
          value={formatNumber((alerts?.outOfStockCount ?? 0) + (alerts?.criticalThresholdCount ?? 0))}
          tone="amber"
        />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title={`Ruptures de stock (${alerts?.outOfStockCount ?? 0})`}
            actions={<Link to="/stock" className="text-xs text-brand-700 hover:underline">Voir le stock</Link>}
          />
          <DataTable
            columns={alertColumns}
            rows={(alerts?.outOfStock ?? []).slice(0, 8)}
            loading={overview.loading}
            emptyMessage="Aucune rupture."
          />
        </Card>
        <Card>
          <CardHeader title={`Seuil critique atteint (${alerts?.criticalThresholdCount ?? 0})`} />
          <DataTable
            columns={[
              ...alertColumns,
              {
                header: 'Niveau',
                cell: (row) => (
                  <Badge tone="amber">{row.alertLevel === 'CRITICAL' ? 'Critique' : 'Sécurité'}</Badge>
                ),
              },
            ]}
            rows={(alerts?.criticalThreshold ?? []).slice(0, 8)}
            loading={overview.loading}
            emptyMessage="Aucun article sous le seuil."
          />
        </Card>
      </div>

      {manager && (
        <>
          <Card className="mb-6">
            <CardHeader title="Entrées et sorties dans le temps" />
            <div className="grid grid-cols-1 gap-3 border-b border-gray-200 p-4 sm:grid-cols-3">
              <Field label="Du">
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </Field>
              <Field label="Au">
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </Field>
              <Field label="Regroupement">
                <Select
                  value={granularity}
                  onChange={(e) => setGranularity(e.target.value)}
                  options={[
                    { value: 'day', label: 'Par jour' },
                    { value: 'week', label: 'Par semaine' },
                    { value: 'month', label: 'Par mois' },
                  ]}
                />
              </Field>
            </div>
            <div className="h-72 p-4">
              {chartData.length === 0 ? (
                <p className="py-20 text-center text-sm text-gray-500">
                  {series.loading ? 'Chargement…' : 'Aucun mouvement sur la période.'}
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Entrées" fill="#6aae2f" isAnimationActive={false} />
                    <Bar dataKey="Sorties" fill="#0f67ad" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Articles les plus consommés" />
              <DataTable
                loading={topConsumed.loading}
                rows={topConsumed.data ?? []}
                emptyMessage="Aucune sortie sur la période."
                columns={[
                  { header: 'Article', cell: (row) => `${row.product.reference} – ${row.product.name}` },
                  { header: 'Quantité', cell: (row) => formatNumber(row.totalQuantity), className: 'text-right' },
                  { header: 'Valeur', cell: (row) => formatCurrency(row.totalValue), className: 'text-right' },
                ]}
              />
            </Card>
            <Card>
              <CardHeader title="Consommation par service / agence" />
              <DataTable
                loading={departments.loading}
                rows={(departments.data ?? []).map((row, index) => ({ ...row, id: index }))}
                emptyMessage="Aucune sortie sur la période."
                columns={[
                  { header: 'Destination', cell: (row) => row.destinationName },
                  {
                    header: 'Type',
                    cell: (row) => DESTINATION_TYPES[row.destinationType] ?? row.destinationType,
                  },
                  { header: 'Quantité', cell: (row) => formatNumber(row.totalQuantity), className: 'text-right' },
                  { header: 'Valeur', cell: (row) => formatCurrency(row.totalValue), className: 'text-right' },
                ]}
              />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
