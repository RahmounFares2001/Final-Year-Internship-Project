import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MovementApprovalStatus,
  MovementType,
  Prisma,
  PurchaseOrderStatus,
  ReplenishmentStatus,
  SerialStatus,
} from '@prisma/client';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { generateDocumentReference } from '../common/helpers/reference.helper';
import { validateProductSerialInput } from '../common/helpers/serial.helper';
import { PrismaService } from '../prisma/prisma.service';
import { StockService } from '../stock/stock.service';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { CreateReplenishmentDto } from './dto/create-replenishment.dto';
import { QueryPurchaseOrdersDto } from './dto/query-purchase-orders.dto';
import { QueryReplenishmentsDto } from './dto/query-replenishments.dto';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto';

const PURCHASE_ORDER_INCLUDE = {
  supplier: {
    select: { id: true, code: true, name: true, email: true, phone: true },
  },
  warehouse: {
    select: { id: true, code: true, name: true, type: true },
  },
  createdBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  items: {
    include: {
      product: {
        select: {
          id: true,
          reference: true,
          name: true,
          unit: true,
          isSerialized: true,
        },
      },
    },
  },
  movements: {
    select: {
      id: true,
      reference: true,
      type: true,
      movementDate: true,
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { movementDate: 'desc' as const },
  },
} satisfies Prisma.PurchaseOrderInclude;

@Injectable()
export class PurchaseOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockService: StockService,
  ) {}

  async create(dto: CreatePurchaseOrderDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const [supplier, warehouse] = await Promise.all([
        tx.supplier.findUnique({ where: { id: dto.supplierId } }),
        tx.warehouse.findUnique({ where: { id: dto.warehouseId } }),
      ]);

      if (!supplier || supplier.archivedAt) {
        throw new BadRequestException('Supplier not found or is archived');
      }
      if (!warehouse || warehouse.archivedAt || !warehouse.isActive) {
        throw new BadRequestException(
          'Warehouse not found, inactive, or archived',
        );
      }

      const productIds = dto.items.map((i) => i.productId);
      if (new Set(productIds).size !== productIds.length) {
        throw new BadRequestException(
          'Duplicate products in purchase order items are not allowed',
        );
      }

      const products = await tx.product.findMany({
        where: { id: { in: productIds }, archivedAt: null },
      });
      if (products.length !== productIds.length) {
        throw new BadRequestException(
          'One or more products were not found or are archived',
        );
      }
      const productMap = new Map(products.map((p) => [p.id, p]));

      let totalAmount = 0;
      const orderItems = dto.items.map((item) => {
        const product = productMap.get(item.productId)!;
        const unitPrice =
          item.unitPrice !== undefined
            ? item.unitPrice
            : Number(product.unitPrice);
        totalAmount += unitPrice * item.quantityOrdered;

        return {
          productId: item.productId,
          quantityOrdered: item.quantityOrdered,
          quantityReceived: 0,
          unitPrice: new Prisma.Decimal(unitPrice.toFixed(2)),
        };
      });

      const order = await tx.purchaseOrder.create({
        data: {
          orderNumber: generateDocumentReference('BC'),
          supplierId: dto.supplierId,
          warehouseId: dto.warehouseId,
          status: PurchaseOrderStatus.EN_ATTENTE,
          expectedDate: dto.expectedDate ? new Date(dto.expectedDate) : null,
          totalAmount: new Prisma.Decimal(totalAmount.toFixed(2)),
          notes: dto.notes?.trim(),
          createdById: userId,
          items: { create: orderItems },
        },
      });

      if (dto.replenishmentRequestIds?.length) {
        await tx.replenishmentRequest.updateMany({
          where: {
            id: { in: dto.replenishmentRequestIds },
            status: {
              in: [ReplenishmentStatus.EN_ATTENTE, ReplenishmentStatus.APPROUVEE],
            },
          },
          data: {
            status: ReplenishmentStatus.COMMANDEE,
            purchaseOrderId: order.id,
          },
        });
      }

      return tx.purchaseOrder.findUniqueOrThrow({
        where: { id: order.id },
        include: PURCHASE_ORDER_INCLUDE,
      });
    });
  }

  async receive(id: string, dto: ReceivePurchaseOrderDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.findUnique({
        where: { id },
        include: {
          items: { include: { product: true } },
          warehouse: true,
        },
      });

      if (!order) {
        throw new NotFoundException('Purchase order not found');
      }
      if (order.status === PurchaseOrderStatus.COMPLETE) {
        throw new BadRequestException('Purchase order is already complete');
      }
      if (order.warehouse.archivedAt || !order.warehouse.isActive) {
        throw new BadRequestException(
          'Destination warehouse is inactive or archived',
        );
      }

      const itemIds = dto.items.map((i) => i.productId);
      if (new Set(itemIds).size !== itemIds.length) {
        throw new BadRequestException(
          'Duplicate product entries in reception payload are not allowed',
        );
      }

      const orderItemMap = new Map(order.items.map((i) => [i.productId, i]));

      const movement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: MovementType.ENTRY,
          reason: `Réception commande ${order.orderNumber}`,
          warehouseId: order.warehouseId,
          purchaseOrderId: order.id,
          notes: dto.notes?.trim(),
          createdById: userId,
          approvalStatus: MovementApprovalStatus.NOT_REQUIRED,
        },
      });

      for (const incoming of dto.items) {
        const poItem = orderItemMap.get(incoming.productId);
        if (!poItem) {
          throw new BadRequestException(
            `Product ${incoming.productId} is not part of this purchase order`,
          );
        }

        const remaining = poItem.quantityOrdered - poItem.quantityReceived;
        if (incoming.quantityReceived > remaining) {
          throw new BadRequestException(
            `Cannot receive ${incoming.quantityReceived} for ${poItem.product.reference}; only ${remaining} remaining`,
          );
        }

        const serials = validateProductSerialInput(
          poItem.product,
          incoming.quantityReceived,
          incoming.serialNumbers,
        );

        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: { quantityReceived: { increment: incoming.quantityReceived } },
        });
        poItem.quantityReceived += incoming.quantityReceived;

        await this.stockService.increaseStockInTx(
          tx,
          order.warehouseId,
          incoming.productId,
          incoming.quantityReceived,
        );

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: movement.id,
            productId: incoming.productId,
            quantity: incoming.quantityReceived,
            unitPrice: poItem.unitPrice,
          },
        });

        if (serials.length > 0) {
          const existing = await tx.productSerialNumber.findMany({
            where: { serialNumber: { in: serials } },
            select: { serialNumber: true },
          });
          if (existing.length > 0) {
            throw new ConflictException(
              `Serial number(s) already registered: ${existing.map((s) => s.serialNumber).join(', ')}`,
            );
          }

          for (const sn of serials) {
            const createdSerial = await tx.productSerialNumber.create({
              data: {
                serialNumber: sn,
                productId: incoming.productId,
                warehouseId: order.warehouseId,
                status: SerialStatus.IN_STOCK,
              },
            });
            await tx.stockMovementItemSerial.create({
              data: {
                movementItemId: movementItem.id,
                serialNumberId: createdSerial.id,
              },
            });
          }
        }
      }

      const allComplete = order.items.every(
        (i) => i.quantityReceived >= i.quantityOrdered,
      );
      const anyReceived = order.items.some((i) => i.quantityReceived > 0);
      const nextStatus = allComplete
        ? PurchaseOrderStatus.COMPLETE
        : anyReceived
          ? PurchaseOrderStatus.PARTIELLE
          : PurchaseOrderStatus.EN_ATTENTE;

      return tx.purchaseOrder.update({
        where: { id },
        data: { status: nextStatus },
        include: PURCHASE_ORDER_INCLUDE,
      });
    });
  }

  async findAll(query: QueryPurchaseOrdersDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.PurchaseOrderWhereInput = {};

    if (query.supplierId) {
      where.supplierId = query.supplierId;
    }
    if (query.warehouseId) {
      where.warehouseId = query.warehouseId;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { orderNumber: { contains: term, mode: 'insensitive' } },
        { supplier: { name: { contains: term, mode: 'insensitive' } } },
        { notes: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [orders, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        where,
        include: PURCHASE_ORDER_INCLUDE,
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);

    return buildPaginatedResponse(orders, total, page, limit);
  }

  async findOne(id: string) {
    const order = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: PURCHASE_ORDER_INCLUDE,
    });

    if (!order) {
      throw new NotFoundException('Purchase order not found');
    }

    const items = order.items.map((item) => ({
      ...item,
      remainingQuantity: item.quantityOrdered - item.quantityReceived,
    }));

    return { ...order, items };
  }

  async createReplenishment(dto: CreateReplenishmentDto, userId: string) {
    const [product, warehouse, stockItem] = await Promise.all([
      this.prisma.product.findUnique({ where: { id: dto.productId } }),
      this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } }),
      this.prisma.stockItem.findUnique({
        where: {
          productId_warehouseId: {
            productId: dto.productId,
            warehouseId: dto.warehouseId,
          },
        },
      }),
    ]);

    if (!product || product.archivedAt) {
      throw new BadRequestException('Product not found or is archived');
    }
    if (!warehouse || warehouse.archivedAt || !warehouse.isActive) {
      throw new BadRequestException(
        'Warehouse not found, inactive, or archived',
      );
    }

    return this.prisma.replenishmentRequest.create({
      data: {
        reference: generateDocumentReference('REP'),
        productId: dto.productId,
        warehouseId: dto.warehouseId,
        requestedQty: dto.requestedQty,
        currentQty: stockItem?.quantity ?? 0,
        status: ReplenishmentStatus.EN_ATTENTE,
        notes: dto.notes?.trim(),
        requestedById: userId,
      },
      include: {
        product: { select: { id: true, reference: true, name: true } },
        warehouse: { select: { id: true, code: true, name: true } },
        requestedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async findAllReplenishments(query: QueryReplenishmentsDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.ReplenishmentRequestWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.warehouseId) {
      where.warehouseId = query.warehouseId;
    }
    if (query.productId) {
      where.productId = query.productId;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { reference: { contains: term, mode: 'insensitive' } },
        { product: { reference: { contains: term, mode: 'insensitive' } } },
        { product: { name: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [requests, total] = await Promise.all([
      this.prisma.replenishmentRequest.findMany({
        where,
        include: {
          product: { select: { id: true, reference: true, name: true } },
          warehouse: { select: { id: true, code: true, name: true } },
          requestedBy: { select: { id: true, firstName: true, lastName: true } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
          purchaseOrder: { select: { id: true, orderNumber: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.replenishmentRequest.count({ where }),
    ]);

    return buildPaginatedResponse(requests, total, page, limit);
  }

  async updateReplenishmentStatus(
    id: string,
    status: 'APPROUVEE' | 'REJETEE',
    approverId: string,
  ) {
    const req = await this.prisma.replenishmentRequest.findUnique({
      where: { id },
    });
    if (!req) {
      throw new NotFoundException('Replenishment request not found');
    }
    if (req.status !== ReplenishmentStatus.EN_ATTENTE) {
      throw new BadRequestException(
        'Only pending replenishment requests can be updated',
      );
    }

    return this.prisma.replenishmentRequest.update({
      where: { id },
      data: { status, approvedById: approverId },
    });
  }
}
