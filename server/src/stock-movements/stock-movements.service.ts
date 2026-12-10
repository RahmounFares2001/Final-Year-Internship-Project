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
  Product,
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
import { CreateDisposalMovementDto } from './dto/create-disposal-movement.dto';
import { CreateEntryMovementDto } from './dto/create-entry-movement.dto';
import { CreateExitMovementDto } from './dto/create-exit-movement.dto';
import { CreateReturnMovementDto } from './dto/create-return-movement.dto';
import { MovementItemInputDto } from './dto/movement-item-input.dto';
import { QueryStockMovementsDto } from './dto/query-stock-movements.dto';
import { RejectMovementDto } from './dto/reject-movement.dto';

const MOVEMENT_DETAIL_INCLUDE = {
  warehouse: { select: { id: true, code: true, name: true, type: true } },
  createdBy: {
    select: { id: true, firstName: true, lastName: true, email: true, role: true },
  },
  approvedBy: {
    select: { id: true, firstName: true, lastName: true, email: true, role: true },
  },
  purchaseOrder: { select: { id: true, orderNumber: true } },
  transfer: { select: { id: true, reference: true } },
  inventory: { select: { id: true, reference: true } },
  items: {
    include: {
      product: {
        select: { id: true, reference: true, name: true, unit: true, isSerialized: true },
      },
      serials: {
        include: {
          serialNumber: {
            select: { id: true, serialNumber: true, status: true },
          },
        },
      },
    },
  },
} satisfies Prisma.StockMovementInclude;

@Injectable()
export class StockMovementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockService: StockService,
  ) {}

  async createEntry(dto: CreateEntryMovementDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const productMap = await this.loadAndValidateContext(
        tx,
        dto.warehouseId,
        dto.items,
      );

      if (dto.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: dto.purchaseOrderId },
        });
        if (!po) {
          throw new NotFoundException('Purchase order not found');
        }
      }

      const movement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: MovementType.ENTRY,
          reason: dto.reason?.trim() ?? 'Réception stock',
          warehouseId: dto.warehouseId,
          purchaseOrderId: dto.purchaseOrderId ?? null,
          notes: dto.notes?.trim(),
          createdById: userId,
          approvalStatus: MovementApprovalStatus.NOT_REQUIRED,
        },
      });

      for (const item of dto.items) {
        const product = productMap.get(item.productId)!;
        const serials = this.validateSerialInput(product, item);

        await this.stockService.increaseStockInTx(
          tx,
          dto.warehouseId,
          item.productId,
          item.quantity,
        );

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: movement.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(
              item.unitPrice ?? product.unitPrice.toString(),
            ),
            notes: item.notes?.trim(),
          },
        });

        if (serials.length > 0) {
          const existingSerials = await tx.productSerialNumber.findMany({
            where: { serialNumber: { in: serials } },
            select: { serialNumber: true },
          });
          if (existingSerials.length > 0) {
            throw new ConflictException(
              `Serial number(s) already registered: ${existingSerials.map((s) => s.serialNumber).join(', ')}`,
            );
          }

          for (const sn of serials) {
            const createdSerial = await tx.productSerialNumber.create({
              data: {
                serialNumber: sn,
                productId: item.productId,
                warehouseId: dto.warehouseId,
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

      return tx.stockMovement.findUniqueOrThrow({
        where: { id: movement.id },
        include: MOVEMENT_DETAIL_INCLUDE,
      });
    });
  }

  async createExit(dto: CreateExitMovementDto, userId: string) {
    const requiresApproval = dto.requiresApproval ?? false;

    return this.prisma.$transaction(async (tx) => {
      const productMap = await this.loadAndValidateContext(
        tx,
        dto.warehouseId,
        dto.items,
      );

      const movement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: MovementType.EXIT,
          reason: dto.reason?.trim() ?? 'Sortie de stock',
          warehouseId: dto.warehouseId,
          destinationType: dto.destinationType.trim().toUpperCase(),
          destinationName: dto.destinationName.trim(),
          recipientName: dto.recipientName?.trim(),
          requiresApproval,
          approvalStatus: requiresApproval
            ? MovementApprovalStatus.PENDING
            : MovementApprovalStatus.NOT_REQUIRED,
          notes: dto.notes?.trim(),
          createdById: userId,
        },
      });

      for (const item of dto.items) {
        const product = productMap.get(item.productId)!;
        const serials = this.validateSerialInput(product, item);

        if (requiresApproval) {
          await this.stockService.reserveStockInTx(
            tx,
            dto.warehouseId,
            item.productId,
            item.quantity,
          );
        } else {
          await this.stockService.decreaseStockInTx(
            tx,
            dto.warehouseId,
            item.productId,
            item.quantity,
          );
        }

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: movement.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(
              item.unitPrice ?? product.unitPrice.toString(),
            ),
            notes: item.notes?.trim(),
          },
        });

        if (serials.length > 0) {
          const serialRecords = await this.findAndVerifyWarehouseSerials(
            tx,
            item.productId,
            dto.warehouseId,
            serials,
            [SerialStatus.IN_STOCK],
          );

          for (const rec of serialRecords) {
            if (requiresApproval) {
              const pendingUse = await tx.stockMovementItemSerial.findFirst({
                where: {
                  serialNumberId: rec.id,
                  movementItem: {
                    movement: { approvalStatus: MovementApprovalStatus.PENDING },
                  },
                },
              });
              if (pendingUse) {
                throw new BadRequestException(
                  `Serial ${rec.serialNumber} is already reserved by another pending movement`,
                );
              }
            } else {
              await tx.productSerialNumber.update({
                where: { id: rec.id },
                data: { status: SerialStatus.ISSUED, warehouseId: null },
              });
            }

            await tx.stockMovementItemSerial.create({
              data: {
                movementItemId: movementItem.id,
                serialNumberId: rec.id,
              },
            });
          }
        }
      }

      return tx.stockMovement.findUniqueOrThrow({
        where: { id: movement.id },
        include: MOVEMENT_DETAIL_INCLUDE,
      });
    });
  }

  async approveExit(id: string, approverId: string) {
    return this.prisma.$transaction(async (tx) => {
      const movement = await tx.stockMovement.findUnique({
        where: { id },
        include: {
          items: { include: { serials: { include: { serialNumber: true } } } },
        },
      });

      if (!movement) {
        throw new NotFoundException('Stock movement not found');
      }
      if (movement.approvalStatus !== MovementApprovalStatus.PENDING) {
        throw new BadRequestException(
          'Only pending movements can be approved',
        );
      }

      for (const item of movement.items) {
        await this.stockService.releaseReservedStockInTx(
          tx,
          movement.warehouseId,
          item.productId,
          item.quantity,
          true,
        );

        for (const s of item.serials) {
          if (s.serialNumber.status !== SerialStatus.IN_STOCK) {
            throw new BadRequestException(
              `Serial ${s.serialNumber.serialNumber} is no longer available in stock`,
            );
          }
          await tx.productSerialNumber.update({
            where: { id: s.serialNumberId },
            data: { status: SerialStatus.ISSUED, warehouseId: null },
          });
        }
      }

      return tx.stockMovement.update({
        where: { id },
        data: {
          approvalStatus: MovementApprovalStatus.APPROVED,
          approvedById: approverId,
          approvedAt: new Date(),
        },
        include: MOVEMENT_DETAIL_INCLUDE,
      });
    });
  }

  async rejectExit(id: string, approverId: string, dto: RejectMovementDto) {
    return this.prisma.$transaction(async (tx) => {
      const movement = await tx.stockMovement.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!movement) {
        throw new NotFoundException('Stock movement not found');
      }
      if (movement.approvalStatus !== MovementApprovalStatus.PENDING) {
        throw new BadRequestException(
          'Only pending movements can be rejected',
        );
      }

      for (const item of movement.items) {
        await this.stockService.releaseReservedStockInTx(
          tx,
          movement.warehouseId,
          item.productId,
          item.quantity,
          false,
        );
      }

      return tx.stockMovement.update({
        where: { id },
        data: {
          approvalStatus: MovementApprovalStatus.REJECTED,
          approvedById: approverId,
          approvedAt: new Date(),
          rejectionReason: dto.rejectionReason?.trim(),
        },
        include: MOVEMENT_DETAIL_INCLUDE,
      });
    });
  }

  async createReturn(dto: CreateReturnMovementDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const productMap = await this.loadAndValidateContext(
        tx,
        dto.warehouseId,
        dto.items,
      );

      const movement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: MovementType.RETURN,
          reason: dto.reason?.trim() ?? 'Retour matériel',
          warehouseId: dto.warehouseId,
          destinationType: dto.destinationType?.trim().toUpperCase(),
          destinationName: dto.destinationName?.trim(),
          recipientName: dto.recipientName?.trim(),
          notes: dto.notes?.trim(),
          createdById: userId,
          approvalStatus: MovementApprovalStatus.NOT_REQUIRED,
        },
      });

      for (const item of dto.items) {
        const product = productMap.get(item.productId)!;
        const serials = this.validateSerialInput(product, item);

        await this.stockService.increaseStockInTx(
          tx,
          dto.warehouseId,
          item.productId,
          item.quantity,
        );

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: movement.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(
              item.unitPrice ?? product.unitPrice.toString(),
            ),
            notes: item.notes?.trim(),
          },
        });

        if (serials.length > 0) {
          const found = await tx.productSerialNumber.findMany({
            where: {
              productId: item.productId,
              serialNumber: { in: serials },
            },
          });
          if (found.length !== serials.length) {
            throw new BadRequestException(
              'One or more returned serial numbers were not found for this product',
            );
          }

          for (const rec of found) {
            if (
              rec.status !== SerialStatus.ISSUED &&
              rec.status !== SerialStatus.DEFECTIVE
            ) {
              throw new BadRequestException(
                `Serial ${rec.serialNumber} cannot be returned (status: ${rec.status})`,
              );
            }
            await tx.productSerialNumber.update({
              where: { id: rec.id },
              data: {
                status: SerialStatus.IN_STOCK,
                warehouseId: dto.warehouseId,
              },
            });
            await tx.stockMovementItemSerial.create({
              data: {
                movementItemId: movementItem.id,
                serialNumberId: rec.id,
              },
            });
          }
        }
      }

      return tx.stockMovement.findUniqueOrThrow({
        where: { id: movement.id },
        include: MOVEMENT_DETAIL_INCLUDE,
      });
    });
  }

  async createDisposal(dto: CreateDisposalMovementDto, userId: string) {
    const targetSerialStatus =
      dto.type === MovementType.DISPOSAL
        ? SerialStatus.DISPOSED
        : SerialStatus.DEFECTIVE;

    return this.prisma.$transaction(async (tx) => {
      const productMap = await this.loadAndValidateContext(
        tx,
        dto.warehouseId,
        dto.items,
      );

      const movement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: dto.type,
          reason: dto.reason.trim(),
          warehouseId: dto.warehouseId,
          notes: dto.notes?.trim(),
          createdById: userId,
          approvalStatus: MovementApprovalStatus.NOT_REQUIRED,
        },
      });

      for (const item of dto.items) {
        const product = productMap.get(item.productId)!;
        const serials = this.validateSerialInput(product, item);

        await this.stockService.decreaseStockInTx(
          tx,
          dto.warehouseId,
          item.productId,
          item.quantity,
        );

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: movement.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(
              item.unitPrice ?? product.unitPrice.toString(),
            ),
            notes: item.notes?.trim(),
          },
        });

        if (serials.length > 0) {
          const serialRecords = await this.findAndVerifyWarehouseSerials(
            tx,
            item.productId,
            dto.warehouseId,
            serials,
            [SerialStatus.IN_STOCK, SerialStatus.DEFECTIVE],
          );

          for (const rec of serialRecords) {
            await tx.productSerialNumber.update({
              where: { id: rec.id },
              data: { status: targetSerialStatus, warehouseId: null },
            });
            await tx.stockMovementItemSerial.create({
              data: {
                movementItemId: movementItem.id,
                serialNumberId: rec.id,
              },
            });
          }
        }
      }

      return tx.stockMovement.findUniqueOrThrow({
        where: { id: movement.id },
        include: MOVEMENT_DETAIL_INCLUDE,
      });
    });
  }

  async findAll(query: QueryStockMovementsDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.StockMovementWhereInput = {};

    if (query.warehouseId) {
      where.warehouseId = query.warehouseId;
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.approvalStatus) {
      where.approvalStatus = query.approvalStatus;
    }
    if (query.productId) {
      where.items = { some: { productId: query.productId } };
    }
    if (query.dateFrom || query.dateTo) {
      where.movementDate = {};
      if (query.dateFrom) {
        where.movementDate.gte = new Date(query.dateFrom);
      }
      if (query.dateTo) {
        where.movementDate.lte = new Date(query.dateTo);
      }
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { reference: { contains: term, mode: 'insensitive' } },
        { reason: { contains: term, mode: 'insensitive' } },
        { destinationName: { contains: term, mode: 'insensitive' } },
        { recipientName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [movements, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        include: MOVEMENT_DETAIL_INCLUDE,
        orderBy: { movementDate: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return buildPaginatedResponse(movements, total, page, limit);
  }

  async findOne(id: string) {
    const movement = await this.prisma.stockMovement.findUnique({
      where: { id },
      include: MOVEMENT_DETAIL_INCLUDE,
    });

    if (!movement) {
      throw new NotFoundException('Stock movement not found');
    }

    return movement;
  }

  private async loadAndValidateContext(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    items: MovementItemInputDto[],
  ): Promise<Map<string, Product>> {
    const warehouse = await tx.warehouse.findUnique({
      where: { id: warehouseId },
    });
    if (!warehouse || warehouse.archivedAt || !warehouse.isActive) {
      throw new BadRequestException(
        'Warehouse not found, inactive, or archived',
      );
    }

    const productIds = items.map((i) => i.productId);
    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException(
        'Duplicate product entries in movement items are not allowed',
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

    return new Map(products.map((p) => [p.id, p]));
  }

  private validateSerialInput(
    product: Product,
    item: MovementItemInputDto,
  ): string[] {
    return validateProductSerialInput(product, item.quantity, item.serialNumbers);
  }

  private async findAndVerifyWarehouseSerials(
    tx: Prisma.TransactionClient,
    productId: string,
    warehouseId: string,
    serials: string[],
    allowedStatuses: SerialStatus[],
  ) {
    const found = await tx.productSerialNumber.findMany({
      where: {
        productId,
        warehouseId,
        serialNumber: { in: serials },
        status: { in: allowedStatuses },
      },
    });

    if (found.length !== serials.length) {
      throw new BadRequestException(
        'One or more serial numbers are missing, in another warehouse, or have an invalid status',
      );
    }

    return found;
  }
}
