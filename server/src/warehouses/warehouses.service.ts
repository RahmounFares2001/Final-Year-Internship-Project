import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransferStatus } from '@prisma/client';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { QueryWarehousesDto } from './dto/query-warehouses.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateWarehouseDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.warehouse.findUnique({
      where: { code },
    });
    if (existing) {
      throw new ConflictException(`Warehouse code "${code}" already exists`);
    }

    return this.prisma.warehouse.create({
      data: {
        code,
        name: dto.name.trim(),
        type: dto.type,
        address: dto.address?.trim(),
        city: dto.city?.trim(),
        region: dto.region?.trim(),
        isActive: dto.isActive ?? true,
      },
    });
  }

  async findAll(query: QueryWarehousesDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.WarehouseWhereInput = {};

    if (!query.includeArchived) {
      where.archivedAt = null;
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.region?.trim()) {
      where.region = { contains: query.region.trim(), mode: 'insensitive' };
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
        { region: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [warehouses, total] = await Promise.all([
      this.prisma.warehouse.findMany({
        where,
        include: {
          _count: { select: { stockItems: true } },
        },
        orderBy: [{ type: 'asc' }, { name: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.warehouse.count({ where }),
    ]);

    return buildPaginatedResponse(warehouses, total, page, limit);
  }

  async findOne(id: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            stockItems: true,
            movements: true,
            inventories: true,
          },
        },
      },
    });

    if (!warehouse) {
      throw new NotFoundException('Warehouse not found');
    }

    return warehouse;
  }

  async update(id: string, dto: UpdateWarehouseDto) {
    await this.findOne(id);

    let code: string | undefined;
    if (dto.code !== undefined) {
      code = dto.code.trim().toUpperCase();
      const existing = await this.prisma.warehouse.findUnique({
        where: { code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(`Warehouse code "${code}" already exists`);
      }
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: {
        code,
        name: dto.name?.trim(),
        type: dto.type,
        address: dto.address?.trim(),
        city: dto.city?.trim(),
        region: dto.region?.trim(),
        isActive: dto.isActive,
      },
    });
  }

  async archive(id: string) {
    const warehouse = await this.findOne(id);
    if (warehouse.archivedAt) {
      throw new BadRequestException('Warehouse is already archived');
    }

    const [nonEmptyStock, activeTransfers] = await Promise.all([
      this.prisma.stockItem.count({
        where: { warehouseId: id, quantity: { gt: 0 } },
      }),
      this.prisma.transfer.count({
        where: {
          status: TransferStatus.EN_COURS,
          OR: [{ sourceWarehouseId: id }, { destinationWarehouseId: id }],
        },
      }),
    ]);

    if (nonEmptyStock > 0) {
      throw new BadRequestException(
        'Cannot archive warehouse while it still holds stock',
      );
    }
    if (activeTransfers > 0) {
      throw new BadRequestException(
        'Cannot archive warehouse with in-progress transfers',
      );
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false },
    });
  }

  async restore(id: string) {
    const warehouse = await this.findOne(id);
    if (!warehouse.archivedAt) {
      throw new BadRequestException('Warehouse is not archived');
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: { archivedAt: null, isActive: true },
    });
  }
}
