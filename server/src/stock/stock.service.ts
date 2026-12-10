import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { QueryStockDto } from './dto/query-stock.dto';
import { UpdateStockLocationDto } from './dto/update-stock-location.dto';

export type StockAlertLevel = 'OUT_OF_STOCK' | 'CRITICAL' | 'LOW_SAFETY' | 'OK';

export interface StockAlertItem {
  productId: string;
  reference: string;
  name: string;
  category: { id: string; code: string; name: string };
  totalQuantity: number;
  minStockThreshold: number;
  safetyStock: number;
  alertLevel: StockAlertLevel;
}

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryStockDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.StockItemWhereInput = {
      product: { archivedAt: null },
      warehouse: { archivedAt: null },
    };

    if (query.warehouseId) {
      where.warehouseId = query.warehouseId;
    }
    if (query.productId) {
      where.productId = query.productId;
    }
    if (query.categoryId) {
      where.product = {
        archivedAt: null,
        OR: [
          { categoryId: query.categoryId },
          { category: { parentId: query.categoryId } },
        ],
      };
    }
    if (query.outOfStockOnly) {
      where.quantity = { lte: 0 };
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { locationCode: { contains: term, mode: 'insensitive' } },
        { product: { reference: { contains: term, mode: 'insensitive' } } },
        { product: { name: { contains: term, mode: 'insensitive' } } },
        { warehouse: { code: { contains: term, mode: 'insensitive' } } },
        { warehouse: { name: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const include = {
      product: {
        select: {
          id: true,
          reference: true,
          name: true,
          unit: true,
          unitPrice: true,
          minStockThreshold: true,
          safetyStock: true,
          isSerialized: true,
          category: { select: { id: true, code: true, name: true } },
        },
      },
      warehouse: {
        select: {
          id: true,
          code: true,
          name: true,
          type: true,
          region: true,
        },
      },
    };

    if (query.belowThresholdOnly) {
      const allItems = await this.prisma.stockItem.findMany({
        where,
        include,
        orderBy: [{ quantity: 'asc' }, { updatedAt: 'desc' }],
      });

      const filtered = allItems
        .map((item) => this.enrichStockItem(item))
        .filter((item) => item.alertLevel !== 'OK');

      return buildPaginatedResponse(
        filtered.slice(skip, skip + limit),
        filtered.length,
        page,
        limit,
      );
    }

    const [items, total] = await Promise.all([
      this.prisma.stockItem.findMany({
        where,
        include,
        orderBy: [{ warehouse: { name: 'asc' } }, { product: { name: 'asc' } }],
        skip,
        take: limit,
      }),
      this.prisma.stockItem.count({ where }),
    ]);

    return buildPaginatedResponse(
      items.map((item) => this.enrichStockItem(item)),
      total,
      page,
      limit,
    );
  }

  async getAlerts(warehouseId?: string) {
    if (warehouseId) {
      const warehouse = await this.prisma.warehouse.findUnique({
        where: { id: warehouseId },
      });
      if (!warehouse) {
        throw new NotFoundException('Warehouse not found');
      }
    }

    const products = await this.prisma.product.findMany({
      where: { archivedAt: null },
      include: {
        category: { select: { id: true, code: true, name: true } },
        stockItems: {
          where: warehouseId ? { warehouseId } : { warehouse: { archivedAt: null } },
          include: {
            warehouse: { select: { id: true, code: true, name: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const outOfStock: StockAlertItem[] = [];
    const criticalThreshold: StockAlertItem[] = [];

    for (const product of products) {
      const totalQuantity = product.stockItems.reduce(
        (sum, s) => sum + s.quantity,
        0,
      );

      if (totalQuantity <= 0) {
        outOfStock.push({
          productId: product.id,
          reference: product.reference,
          name: product.name,
          category: product.category,
          totalQuantity,
          minStockThreshold: product.minStockThreshold,
          safetyStock: product.safetyStock,
          alertLevel: 'OUT_OF_STOCK',
        });
      } else if (
        totalQuantity <= product.minStockThreshold ||
        totalQuantity <= product.safetyStock
      ) {
        criticalThreshold.push({
          productId: product.id,
          reference: product.reference,
          name: product.name,
          category: product.category,
          totalQuantity,
          minStockThreshold: product.minStockThreshold,
          safetyStock: product.safetyStock,
          alertLevel:
            totalQuantity <= product.minStockThreshold
              ? 'CRITICAL'
              : 'LOW_SAFETY',
        });
      }
    }

    return {
      warehouseId: warehouseId ?? null,
      outOfStockCount: outOfStock.length,
      criticalThresholdCount: criticalThreshold.length,
      outOfStock,
      criticalThreshold,
    };
  }

  async updateLocation(
    warehouseId: string,
    productId: string,
    dto: UpdateStockLocationDto,
  ) {
    const [warehouse, product] = await Promise.all([
      this.prisma.warehouse.findUnique({ where: { id: warehouseId } }),
      this.prisma.product.findUnique({ where: { id: productId } }),
    ]);

    if (!warehouse || warehouse.archivedAt) {
      throw new NotFoundException('Warehouse not found or is archived');
    }
    if (!product || product.archivedAt) {
      throw new NotFoundException('Product not found or is archived');
    }

    return this.prisma.stockItem.upsert({
      where: {
        productId_warehouseId: { productId, warehouseId },
      },
      update: { locationCode: dto.locationCode.trim() },
      create: {
        productId,
        warehouseId,
        quantity: 0,
        reservedQuantity: 0,
        locationCode: dto.locationCode.trim(),
      },
      include: {
        product: { select: { id: true, reference: true, name: true } },
        warehouse: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async increaseStockInTx(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    productId: string,
    quantity: number,
  ) {
    if (quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than zero');
    }

    return tx.stockItem.upsert({
      where: { productId_warehouseId: { productId, warehouseId } },
      update: { quantity: { increment: quantity } },
      create: {
        productId,
        warehouseId,
        quantity,
        reservedQuantity: 0,
      },
    });
  }

  async decreaseStockInTx(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    productId: string,
    quantity: number,
  ) {
    if (quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than zero');
    }

    const stock = await tx.stockItem.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
      include: {
        product: { select: { reference: true, name: true } },
      },
    });

    const available = (stock?.quantity ?? 0) - (stock?.reservedQuantity ?? 0);
    if (!stock || available < quantity) {
      const label = stock?.product.reference ?? productId;
      throw new BadRequestException(
        `Insufficient available stock for product ${label} (available: ${available}, requested: ${quantity})`,
      );
    }

    return tx.stockItem.update({
      where: { productId_warehouseId: { productId, warehouseId } },
      data: { quantity: { decrement: quantity } },
    });
  }

  async reserveStockInTx(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    productId: string,
    quantity: number,
  ) {
    if (quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than zero');
    }

    const stock = await tx.stockItem.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
      include: { product: { select: { reference: true } } },
    });

    const available = (stock?.quantity ?? 0) - (stock?.reservedQuantity ?? 0);
    if (!stock || available < quantity) {
      const label = stock?.product.reference ?? productId;
      throw new BadRequestException(
        `Insufficient available stock to reserve for ${label} (available: ${available}, requested: ${quantity})`,
      );
    }

    return tx.stockItem.update({
      where: { productId_warehouseId: { productId, warehouseId } },
      data: { reservedQuantity: { increment: quantity } },
    });
  }

  async releaseReservedStockInTx(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    productId: string,
    quantity: number,
    deductPhysical = false,
  ) {
    const stock = await tx.stockItem.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });

    if (!stock || stock.reservedQuantity < quantity) {
      throw new BadRequestException('Reserved stock balance mismatch');
    }

    return tx.stockItem.update({
      where: { productId_warehouseId: { productId, warehouseId } },
      data: {
        reservedQuantity: { decrement: quantity },
        ...(deductPhysical ? { quantity: { decrement: quantity } } : {}),
      },
    });
  }

  private enrichStockItem<
    T extends {
      quantity: number;
      reservedQuantity: number;
      product: {
        unitPrice: Prisma.Decimal;
        minStockThreshold: number;
        safetyStock: number;
      };
    },
  >(item: T) {
    const availableQuantity = item.quantity - item.reservedQuantity;
    const valuation = Number(item.product.unitPrice) * item.quantity;

    let alertLevel: StockAlertLevel = 'OK';
    if (item.quantity <= 0) {
      alertLevel = 'OUT_OF_STOCK';
    } else if (item.quantity <= item.product.minStockThreshold) {
      alertLevel = 'CRITICAL';
    } else if (item.quantity <= item.product.safetyStock) {
      alertLevel = 'LOW_SAFETY';
    }

    return {
      ...item,
      availableQuantity,
      valuation: Number(valuation.toFixed(2)),
      alertLevel,
    };
  }
}
