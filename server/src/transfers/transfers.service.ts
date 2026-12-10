import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MovementApprovalStatus,
  MovementType,
  Prisma,
  SerialStatus,
  TransferStatus,
} from '@prisma/client';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { generateDocumentReference } from '../common/helpers/reference.helper';
import { validateProductSerialInput } from '../common/helpers/serial.helper';
import { PrismaService } from '../prisma/prisma.service';
import { StockService } from '../stock/stock.service';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { QueryTransfersDto } from './dto/query-transfers.dto';
import { ReceiveTransferDto } from './dto/receive-transfer.dto';

const TRANSFER_DETAIL_INCLUDE = {
  sourceWarehouse: {
    select: { id: true, code: true, name: true, type: true },
  },
  destinationWarehouse: {
    select: { id: true, code: true, name: true, type: true },
  },
  initiatedBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  receivedBy: {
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
          isSerialized: true,
        },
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
} satisfies Prisma.TransferInclude;

@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockService: StockService,
  ) {}

  async create(dto: CreateTransferDto, userId: string) {
    if (dto.sourceWarehouseId === dto.destinationWarehouseId) {
      throw new BadRequestException(
        'Source and destination warehouses must be different',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const [source, destination] = await Promise.all([
        tx.warehouse.findUnique({ where: { id: dto.sourceWarehouseId } }),
        tx.warehouse.findUnique({ where: { id: dto.destinationWarehouseId } }),
      ]);

      if (!source || source.archivedAt || !source.isActive) {
        throw new BadRequestException(
          'Source warehouse not found, inactive, or archived',
        );
      }
      if (!destination || destination.archivedAt || !destination.isActive) {
        throw new BadRequestException(
          'Destination warehouse not found, inactive, or archived',
        );
      }

      const productIds = dto.items.map((i) => i.productId);
      if (new Set(productIds).size !== productIds.length) {
        throw new BadRequestException(
          'Duplicate products in transfer items are not allowed',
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

      const transfer = await tx.transfer.create({
        data: {
          reference: generateDocumentReference('TRF'),
          sourceWarehouseId: dto.sourceWarehouseId,
          destinationWarehouseId: dto.destinationWarehouseId,
          status: TransferStatus.EN_COURS,
          notes: dto.notes?.trim(),
          initiatedById: userId,
        },
      });

      const outMovement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: MovementType.TRANSFER_OUT,
          reason: `Transfert vers ${destination.code}`,
          warehouseId: dto.sourceWarehouseId,
          transferId: transfer.id,
          destinationType: 'WAREHOUSE',
          destinationName: destination.name,
          notes: dto.notes?.trim(),
          createdById: userId,
          approvalStatus: MovementApprovalStatus.NOT_REQUIRED,
        },
      });

      for (const item of dto.items) {
        const product = productMap.get(item.productId)!;
        const serials = validateProductSerialInput(
          product,
          item.quantity,
          item.serialNumbers,
        );

        await this.stockService.decreaseStockInTx(
          tx,
          dto.sourceWarehouseId,
          item.productId,
          item.quantity,
        );

        const transferItem = await tx.transferItem.create({
          data: {
            transferId: transfer.id,
            productId: item.productId,
            quantitySent: item.quantity,
          },
        });

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: outMovement.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: product.unitPrice,
          },
        });

        if (serials.length > 0) {
          const serialRecords = await tx.productSerialNumber.findMany({
            where: {
              productId: item.productId,
              warehouseId: dto.sourceWarehouseId,
              serialNumber: { in: serials },
              status: SerialStatus.IN_STOCK,
            },
          });

          if (serialRecords.length !== serials.length) {
            throw new BadRequestException(
              'One or more serial numbers are unavailable in the source warehouse',
            );
          }

          for (const rec of serialRecords) {
            await tx.productSerialNumber.update({
              where: { id: rec.id },
              data: { status: SerialStatus.IN_TRANSIT, warehouseId: null },
            });
            await tx.transferItemSerial.create({
              data: {
                transferItemId: transferItem.id,
                serialNumberId: rec.id,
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

      return tx.transfer.findUniqueOrThrow({
        where: { id: transfer.id },
        include: TRANSFER_DETAIL_INCLUDE,
      });
    });
  }

  async receive(id: string, dto: ReceiveTransferDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const transfer = await tx.transfer.findUnique({
        where: { id },
        include: {
          sourceWarehouse: true,
          destinationWarehouse: true,
          items: {
            include: {
              product: true,
              serials: { include: { serialNumber: true } },
            },
          },
        },
      });

      if (!transfer) {
        throw new NotFoundException('Transfer not found');
      }
      if (transfer.status !== TransferStatus.EN_COURS) {
        throw new BadRequestException('Transfer has already been received');
      }
      if (
        transfer.destinationWarehouse.archivedAt ||
        !transfer.destinationWarehouse.isActive
      ) {
        throw new BadRequestException(
          'Destination warehouse is inactive or archived',
        );
      }

      const receivedQtyByProduct = new Map<string, number>();
      for (const entry of dto.items ?? []) {
        receivedQtyByProduct.set(entry.productId, entry.quantityReceived);
      }

      const inMovement = await tx.stockMovement.create({
        data: {
          reference: generateDocumentReference('MVT'),
          type: MovementType.TRANSFER_IN,
          reason: `Réception transfert depuis ${transfer.sourceWarehouse.code}`,
          warehouseId: transfer.destinationWarehouseId,
          transferId: transfer.id,
          notes: dto.notes?.trim(),
          createdById: userId,
          approvalStatus: MovementApprovalStatus.NOT_REQUIRED,
        },
      });

      for (const item of transfer.items) {
        const qtyReceived =
          receivedQtyByProduct.get(item.productId) ?? item.quantitySent;

        if (qtyReceived <= 0 || qtyReceived > item.quantitySent) {
          throw new BadRequestException(
            `Invalid received quantity for product ${item.product.reference}`,
          );
        }
        if (item.product.isSerialized && qtyReceived !== item.quantitySent) {
          throw new BadRequestException(
            `Serialized product ${item.product.reference} must be received in full (${item.quantitySent})`,
          );
        }

        await this.stockService.increaseStockInTx(
          tx,
          transfer.destinationWarehouseId,
          item.productId,
          qtyReceived,
        );

        await tx.transferItem.update({
          where: { id: item.id },
          data: { quantityReceived: qtyReceived },
        });

        const movementItem = await tx.stockMovementItem.create({
          data: {
            movementId: inMovement.id,
            productId: item.productId,
            quantity: qtyReceived,
            unitPrice: item.product.unitPrice,
          },
        });

        for (const s of item.serials) {
          await tx.productSerialNumber.update({
            where: { id: s.serialNumberId },
            data: {
              status: SerialStatus.IN_STOCK,
              warehouseId: transfer.destinationWarehouseId,
            },
          });
          await tx.stockMovementItemSerial.create({
            data: {
              movementItemId: movementItem.id,
              serialNumberId: s.serialNumberId,
            },
          });
        }
      }

      return tx.transfer.update({
        where: { id },
        data: {
          status: TransferStatus.RECEPTIONNE,
          receivedById: userId,
          receivedAt: new Date(),
          notes: dto.notes?.trim() ?? transfer.notes,
        },
        include: TRANSFER_DETAIL_INCLUDE,
      });
    });
  }

  async findAll(query: QueryTransfersDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.TransferWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.sourceWarehouseId) {
      where.sourceWarehouseId = query.sourceWarehouseId;
    }
    if (query.destinationWarehouseId) {
      where.destinationWarehouseId = query.destinationWarehouseId;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { reference: { contains: term, mode: 'insensitive' } },
        { notes: { contains: term, mode: 'insensitive' } },
        { sourceWarehouse: { name: { contains: term, mode: 'insensitive' } } },
        {
          destinationWarehouse: {
            name: { contains: term, mode: 'insensitive' },
          },
        },
      ];
    }

    const [transfers, total] = await Promise.all([
      this.prisma.transfer.findMany({
        where,
        include: TRANSFER_DETAIL_INCLUDE,
        orderBy: { sentAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.transfer.count({ where }),
    ]);

    return buildPaginatedResponse(transfers, total, page, limit);
  }

  async findOne(id: string) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id },
      include: TRANSFER_DETAIL_INCLUDE,
    });

    if (!transfer) {
      throw new NotFoundException('Transfer not found');
    }

    return transfer;
  }
}
