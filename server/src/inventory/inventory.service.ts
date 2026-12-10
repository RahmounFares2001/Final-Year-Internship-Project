import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryStatus,
  InventoryType,
  MovementApprovalStatus,
  MovementType,
  Prisma,
} from '@prisma/client';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { generateDocumentReference } from '../common/helpers/reference.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInventoryDto } from './dto/create-inventory.dto';
import { QueryInventoriesDto } from './dto/query-inventories.dto';
import { RecordInventoryCountsDto } from './dto/record-inventory-counts.dto';

const INVENTORY_DETAIL_INCLUDE = {
  warehouse: { select: { id: true, code: true, name: true, type: true } },
  category: { select: { id: true, code: true, name: true } },
  createdBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  validatedBy: {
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
          unitPrice: true,
        },
      },
    },
    orderBy: { product: { name: 'asc' as const } },
  },
} satisfies Prisma.InventoryInclude;

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateInventoryDto, userId: string) {
    if (dto.type === InventoryType.GENERAL && dto.categoryId) {
      throw new BadRequestException(
        'categoryId should only be provided for CATEGORY inventories',
      );
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: dto.warehouseId },
    });
    if (!warehouse || warehouse.archivedAt || !warehouse.isActive) {
      throw new BadRequestException(
        'Warehouse not found, inactive, or archived',
      );
    }

    if (dto.type === InventoryType.CATEGORY) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId! },
      });
      if (!category || category.archivedAt) {
        throw new BadRequestException('Category not found or is archived');
      }
    }

    const productWhere: Prisma.ProductWhereInput = { archivedAt: null };
    if (dto.type === InventoryType.CATEGORY && dto.categoryId) {
      productWhere.OR = [
        { categoryId: dto.categoryId },
        { category: { parentId: dto.categoryId } },
      ];
    }

    const [products, stockItems] = await Promise.all([
      this.prisma.product.findMany({
        where: productWhere,
        select: { id: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.stockItem.findMany({
        where: { warehouseId: dto.warehouseId },
        select: { productId: true, quantity: true },
      }),
    ]);

    if (products.length === 0) {
      throw new BadRequestException(
        'No active products found for the selected inventory scope',
      );
    }

    const stockMap = new Map(stockItems.map((s) => [s.productId, s.quantity]));

    return this.prisma.inventory.create({
      data: {
        reference: generateDocumentReference('INV'),
        type: dto.type,
        status: InventoryStatus.BROUILLON,
        warehouseId: dto.warehouseId,
        categoryId: dto.type === InventoryType.CATEGORY ? dto.categoryId : null,
        inventoryDate: dto.inventoryDate
          ? new Date(dto.inventoryDate)
          : new Date(),
        notes: dto.notes?.trim(),
        createdById: userId,
        items: {
          create: products.map((p) => ({
            productId: p.id,
            theoreticalQty: stockMap.get(p.id) ?? 0,
          })),
        },
      },
      include: INVENTORY_DETAIL_INCLUDE,
    });
  }

  async recordCounts(id: string, dto: RecordInventoryCountsDto) {
    return this.prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!inventory) {
        throw new NotFoundException('Inventory not found');
      }
      if (inventory.status === InventoryStatus.VALIDE) {
        throw new BadRequestException(
          'Validated inventory cannot be modified',
        );
      }

      const productIds = dto.items.map((i) => i.productId);
      if (new Set(productIds).size !== productIds.length) {
        throw new BadRequestException(
          'Duplicate product entries in counts payload are not allowed',
        );
      }

      const itemMap = new Map(inventory.items.map((i) => [i.productId, i]));

      for (const entry of dto.items) {
        const invItem = itemMap.get(entry.productId);
        if (!invItem) {
          throw new BadRequestException(
            `Product ${entry.productId} is not part of this inventory`,
          );
        }

        const discrepancy = entry.physicalQty - invItem.theoreticalQty;
        await tx.inventoryItem.update({
          where: { id: invItem.id },
          data: {
            physicalQty: entry.physicalQty,
            discrepancy,
            justification: entry.justification?.trim() ?? invItem.justification,
          },
        });
      }

      let nextStatus: InventoryStatus = InventoryStatus.EN_COURS;
      if (dto.finalize) {
        const updatedItems = await tx.inventoryItem.findMany({
          where: { inventoryId: id },
        });
        const missingCount = updatedItems.some((i) => i.physicalQty === null);
        if (missingCount) {
          throw new BadRequestException(
            'All inventory items must be counted before finalizing',
          );
        }
        nextStatus = InventoryStatus.TERMINE;
      }

      return tx.inventory.update({
        where: { id },
        data: { status: nextStatus },
        include: INVENTORY_DETAIL_INCLUDE,
      });
    });
  }

  async validate(id: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({
        where: { id },
        include: {
          warehouse: true,
          items: { include: { product: true } },
        },
      });

      if (!inventory) {
        throw new NotFoundException('Inventory not found');
      }
      if (inventory.status === InventoryStatus.VALIDE) {
        throw new BadRequestException('Inventory is already validated');
      }

      for (const item of inventory.items) {
        if (item.physicalQty === null) {
          throw new BadRequestException(
            `Product ${item.product.reference} has not been counted yet`,
          );
        }
        const discrepancy = item.physicalQty - item.theoreticalQty;
        if (discrepancy !== 0 && !item.justification?.trim()) {
          throw new BadRequestException(
            `Justification is required for discrepancy on product ${item.product.reference}`,
          );
        }
      }

      const itemsToAdjust = inventory.items.filter(
        (i) => (i.physicalQty ?? i.theoreticalQty) !== i.theoreticalQty,
      );

      if (itemsToAdjust.length > 0) {
        const movement = await tx.stockMovement.create({
          data: {
            reference: generateDocumentReference('MVT'),
            type: MovementType.ADJUSTMENT,
            reason: `Régularisation inventaire ${inventory.reference}`,
            warehouseId: inventory.warehouseId,
            inventoryId: inventory.id,
            createdById: adminId,
            approvedById: adminId,
            approvedAt: new Date(),
            approvalStatus: MovementApprovalStatus.APPROVED,
          },
        });

        for (const item of itemsToAdjust) {
          const physicalQty = item.physicalQty!;
          const discrepancy = physicalQty - item.theoreticalQty;

          const existingStock = await tx.stockItem.findUnique({
            where: {
              productId_warehouseId: {
                productId: item.productId,
                warehouseId: inventory.warehouseId,
              },
            },
          });

          if (existingStock && physicalQty < existingStock.reservedQuantity) {
            throw new BadRequestException(
              `Cannot adjust ${item.product.reference} to ${physicalQty}; ${existingStock.reservedQuantity} unit(s) are currently reserved`,
            );
          }

          await tx.stockItem.upsert({
            where: {
              productId_warehouseId: {
                productId: item.productId,
                warehouseId: inventory.warehouseId,
              },
            },
            update: { quantity: physicalQty },
            create: {
              productId: item.productId,
              warehouseId: inventory.warehouseId,
              quantity: physicalQty,
              reservedQuantity: 0,
            },
          });

          await tx.inventoryItem.update({
            where: { id: item.id },
            data: { isAdjusted: true },
          });

          await tx.stockMovementItem.create({
            data: {
              movementId: movement.id,
              productId: item.productId,
              quantity: Math.abs(discrepancy),
              unitPrice: item.product.unitPrice,
              notes: `${discrepancy > 0 ? '+' : ''}${discrepancy} (${item.justification})`,
            },
          });
        }
      }

      return tx.inventory.update({
        where: { id },
        data: {
          status: InventoryStatus.VALIDE,
          validatedById: adminId,
          validatedAt: new Date(),
        },
        include: INVENTORY_DETAIL_INCLUDE,
      });
    });
  }

  async findAll(query: QueryInventoriesDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.InventoryWhereInput = {};

    if (query.warehouseId) {
      where.warehouseId = query.warehouseId;
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { reference: { contains: term, mode: 'insensitive' } },
        { notes: { contains: term, mode: 'insensitive' } },
        { warehouse: { name: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [inventories, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
          category: { select: { id: true, code: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          validatedBy: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { items: true } },
        },
        orderBy: { inventoryDate: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.inventory.count({ where }),
    ]);

    return buildPaginatedResponse(inventories, total, page, limit);
  }

  async findOne(id: string) {
    const inventory = await this.prisma.inventory.findUnique({
      where: { id },
      include: INVENTORY_DETAIL_INCLUDE,
    });

    if (!inventory) {
      throw new NotFoundException('Inventory not found');
    }

    return inventory;
  }
}
