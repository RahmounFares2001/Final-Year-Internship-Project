import { Injectable } from '@nestjs/common';
import {
  MovementApprovalStatus,
  MovementType,
  Prisma,
  PurchaseOrderStatus,
  TransferStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StockService } from '../stock/stock.service';
import { QueryDashboardDto } from './dto/query-dashboard.dto';

const EXECUTED_APPROVAL_STATUSES: MovementApprovalStatus[] = [
  MovementApprovalStatus.NOT_REQUIRED,
  MovementApprovalStatus.APPROVED,
];

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockService: StockService,
  ) {}

  async getOverview(warehouseId?: string) {
    const stockWhere: Prisma.StockItemWhereInput = {
      product: { archivedAt: null },
      warehouse: { archivedAt: null },
      ...(warehouseId ? { warehouseId } : {}),
    };

    const [
      stockItems,
      totalProducts,
      totalWarehouses,
      pendingMovementApprovals,
      pendingPurchaseOrders,
      inProgressTransfers,
      alerts,
    ] = await Promise.all([
      this.prisma.stockItem.findMany({
        where: stockWhere,
        select: {
          quantity: true,
          product: { select: { unitPrice: true } },
        },
      }),
      this.prisma.product.count({ where: { archivedAt: null } }),
      this.prisma.warehouse.count({
        where: { archivedAt: null, isActive: true },
      }),
      this.prisma.stockMovement.count({
        where: {
          approvalStatus: MovementApprovalStatus.PENDING,
          ...(warehouseId ? { warehouseId } : {}),
        },
      }),
      this.prisma.purchaseOrder.count({
        where: {
          status: {
            in: [PurchaseOrderStatus.EN_ATTENTE, PurchaseOrderStatus.PARTIELLE],
          },
          ...(warehouseId ? { warehouseId } : {}),
        },
      }),
      this.prisma.transfer.count({
        where: {
          status: TransferStatus.EN_COURS,
          ...(warehouseId
            ? {
                OR: [
                  { sourceWarehouseId: warehouseId },
                  { destinationWarehouseId: warehouseId },
                ],
              }
            : {}),
        },
      }),
      this.stockService.getAlerts(warehouseId),
    ]);

    let totalUnits = 0;
    let totalStockValue = 0;
    for (const item of stockItems) {
      totalUnits += item.quantity;
      totalStockValue += item.quantity * Number(item.product.unitPrice);
    }

    return {
      warehouseId: warehouseId ?? null,
      kpis: {
        totalStockValue: Number(totalStockValue.toFixed(2)),
        totalUnits,
        totalProducts,
        totalWarehouses,
        pendingMovementApprovals,
        pendingPurchaseOrders,
        inProgressTransfers,
      },
      alerts,
    };
  }

  async getMovementsOverTime(query: QueryDashboardDto) {
    const { dateFrom, dateTo } = this.resolveDateRange(query);
    const granularity = query.granularity ?? 'month';

    const movements = await this.prisma.stockMovement.findMany({
      where: {
        approvalStatus: { in: EXECUTED_APPROVAL_STATUSES },
        movementDate: { gte: dateFrom, lte: dateTo },
        ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      },
      select: {
        type: true,
        movementDate: true,
        items: {
          select: { quantity: true, unitPrice: true },
        },
      },
      orderBy: { movementDate: 'asc' },
    });

    const buckets = new Map<
      string,
      {
        period: string;
        entriesQty: number;
        entriesValue: number;
        exitsQty: number;
        exitsValue: number;
        returnsQty: number;
        disposalsQty: number;
      }
    >();

    for (const mvt of movements) {
      const period = this.formatPeriodKey(mvt.movementDate, granularity);
      let bucket = buckets.get(period);
      if (!bucket) {
        bucket = {
          period,
          entriesQty: 0,
          entriesValue: 0,
          exitsQty: 0,
          exitsValue: 0,
          returnsQty: 0,
          disposalsQty: 0,
        };
        buckets.set(period, bucket);
      }

      const qty = mvt.items.reduce((sum, i) => sum + i.quantity, 0);
      const val = mvt.items.reduce(
        (sum, i) => sum + i.quantity * Number(i.unitPrice),
        0,
      );

      if (
        mvt.type === MovementType.ENTRY ||
        mvt.type === MovementType.TRANSFER_IN
      ) {
        bucket.entriesQty += qty;
        bucket.entriesValue = Number((bucket.entriesValue + val).toFixed(2));
      } else if (
        mvt.type === MovementType.EXIT ||
        mvt.type === MovementType.TRANSFER_OUT
      ) {
        bucket.exitsQty += qty;
        bucket.exitsValue = Number((bucket.exitsValue + val).toFixed(2));
      } else if (mvt.type === MovementType.RETURN) {
        bucket.returnsQty += qty;
      } else if (
        mvt.type === MovementType.DISPOSAL ||
        mvt.type === MovementType.DOWNGRADE
      ) {
        bucket.disposalsQty += qty;
      }
    }

    return {
      granularity,
      dateFrom: dateFrom.toISOString(),
      dateTo: dateTo.toISOString(),
      series: Array.from(buckets.values()),
    };
  }

  async getTopConsumedProducts(query: QueryDashboardDto) {
    const { dateFrom, dateTo } = this.resolveDateRange(query);
    const limit = query.limit ?? 10;

    const items = await this.prisma.stockMovementItem.findMany({
      where: {
        movement: {
          type: MovementType.EXIT,
          approvalStatus: { in: EXECUTED_APPROVAL_STATUSES },
          movementDate: { gte: dateFrom, lte: dateTo },
          ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
        },
      },
      select: {
        quantity: true,
        unitPrice: true,
        product: {
          select: {
            id: true,
            reference: true,
            name: true,
            unit: true,
            category: { select: { id: true, name: true } },
          },
        },
      },
    });

    const grouped = new Map<
      string,
      {
        product: (typeof items)[number]['product'];
        totalQuantity: number;
        totalValue: number;
      }
    >();

    for (const item of items) {
      const existing = grouped.get(item.product.id);
      const value = item.quantity * Number(item.unitPrice);
      if (existing) {
        existing.totalQuantity += item.quantity;
        existing.totalValue = Number((existing.totalValue + value).toFixed(2));
      } else {
        grouped.set(item.product.id, {
          product: item.product,
          totalQuantity: item.quantity,
          totalValue: Number(value.toFixed(2)),
        });
      }
    }

    return Array.from(grouped.values())
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, limit);
  }

  async getConsumptionByDepartment(query: QueryDashboardDto) {
    const { dateFrom, dateTo } = this.resolveDateRange(query);

    const movements = await this.prisma.stockMovement.findMany({
      where: {
        type: MovementType.EXIT,
        approvalStatus: { in: EXECUTED_APPROVAL_STATUSES },
        movementDate: { gte: dateFrom, lte: dateTo },
        ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      },
      select: {
        destinationType: true,
        destinationName: true,
        items: { select: { quantity: true, unitPrice: true } },
      },
    });

    const grouped = new Map<
      string,
      {
        destinationType: string;
        destinationName: string;
        movementCount: number;
        totalQuantity: number;
        totalValue: number;
      }
    >();

    for (const mvt of movements) {
      const destType = mvt.destinationType ?? 'UNSPECIFIED';
      const destName = mvt.destinationName ?? 'Non spécifié';
      const key = `${destType}::${destName}`;

      const qty = mvt.items.reduce((sum, i) => sum + i.quantity, 0);
      const val = mvt.items.reduce(
        (sum, i) => sum + i.quantity * Number(i.unitPrice),
        0,
      );

      const existing = grouped.get(key);
      if (existing) {
        existing.movementCount += 1;
        existing.totalQuantity += qty;
        existing.totalValue = Number((existing.totalValue + val).toFixed(2));
      } else {
        grouped.set(key, {
          destinationType: destType,
          destinationName: destName,
          movementCount: 1,
          totalQuantity: qty,
          totalValue: Number(val.toFixed(2)),
        });
      }
    }

    return Array.from(grouped.values()).sort(
      (a, b) => b.totalQuantity - a.totalQuantity,
    );
  }

  private resolveDateRange(query: QueryDashboardDto) {
    const dateTo = query.dateTo ? new Date(query.dateTo) : new Date();
    const dateFrom = query.dateFrom
      ? new Date(query.dateFrom)
      : new Date(
          Date.UTC(dateTo.getUTCFullYear(), dateTo.getUTCMonth() - 5, 1),
        );
    return { dateFrom, dateTo };
  }

  private formatPeriodKey(
    date: Date,
    granularity: 'day' | 'week' | 'month',
  ): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');

    if (granularity === 'day') {
      return `${y}-${m}-${d}`;
    }
    if (granularity === 'month') {
      return `${y}-${m}`;
    }

    // ISO week calculation
    const utcDate = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
    const dayNum = utcDate.getUTCDay() || 7;
    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(
      ((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
    );
    return `${utcDate.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
}
