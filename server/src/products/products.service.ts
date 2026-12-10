import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { QuerySerialsDto } from './dto/query-serials.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProductDto) {
    const reference = dto.reference.trim().toUpperCase();
    const existing = await this.prisma.product.findUnique({
      where: { reference },
    });
    if (existing) {
      throw new ConflictException(
        `Product reference "${reference}" already exists`,
      );
    }

    await this.ensureActiveCategory(dto.categoryId);

    return this.prisma.product.create({
      data: {
        reference,
        name: dto.name.trim(),
        description: dto.description?.trim(),
        unit: dto.unit?.trim().toUpperCase() ?? 'PIECE',
        unitPrice: new Prisma.Decimal(dto.unitPrice),
        minStockThreshold: dto.minStockThreshold ?? 0,
        safetyStock: dto.safetyStock ?? 0,
        isSerialized: dto.isSerialized ?? false,
        categoryId: dto.categoryId,
      },
      include: {
        category: {
          select: {
            id: true,
            code: true,
            name: true,
            parent: { select: { id: true, code: true, name: true } },
          },
        },
      },
    });
  }

  async findAll(query: QueryProductsDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.ProductWhereInput = {};

    if (!query.includeArchived) {
      where.archivedAt = null;
    }
    if (query.categoryId) {
      // Match products in the selected family or any direct subfamily
      where.OR = [
        { categoryId: query.categoryId },
        { category: { parentId: query.categoryId } },
      ];
    }
    if (query.isSerialized !== undefined) {
      where.isSerialized = query.isSerialized;
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.unitPrice = {};
      if (query.minPrice !== undefined) {
        where.unitPrice.gte = new Prisma.Decimal(query.minPrice);
      }
      if (query.maxPrice !== undefined) {
        where.unitPrice.lte = new Prisma.Decimal(query.maxPrice);
      }
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      const searchFilter: Prisma.ProductWhereInput = {
        OR: [
          { reference: { contains: term, mode: 'insensitive' } },
          { name: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
          { category: { name: { contains: term, mode: 'insensitive' } } },
        ],
      };
      where.AND = Array.isArray(where.AND)
        ? [...where.AND, searchFilter]
        : [searchFilter];
    }

    const include = {
      category: {
        select: {
          id: true,
          code: true,
          name: true,
          parent: { select: { id: true, code: true, name: true } },
        },
      },
      stockItems: {
        select: { quantity: true, reservedQuantity: true },
      },
    };

    if (query.lowStockOnly) {
      const candidates = await this.prisma.product.findMany({
        where,
        include,
        orderBy: { name: 'asc' },
      });

      const enriched = candidates
        .map((p) => this.withTotalStock(p))
        .filter((p) => p.totalStock <= p.minStockThreshold);

      const paginated = enriched.slice(skip, skip + limit);
      return buildPaginatedResponse(paginated, enriched.length, page, limit);
    }

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(
      products.map((p) => this.withTotalStock(p)),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: {
            id: true,
            code: true,
            name: true,
            parent: { select: { id: true, code: true, name: true } },
          },
        },
        stockItems: {
          include: {
            warehouse: {
              select: { id: true, code: true, name: true, type: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const totalStock = product.stockItems.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );

    return { ...product, totalStock };
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);

    let reference: string | undefined;
    if (dto.reference !== undefined) {
      reference = dto.reference.trim().toUpperCase();
      const existing = await this.prisma.product.findUnique({
        where: { reference },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Product reference "${reference}" already exists`,
        );
      }
    }

    if (dto.categoryId) {
      await this.ensureActiveCategory(dto.categoryId);
    }

    return this.prisma.product.update({
      where: { id },
      data: {
        reference,
        name: dto.name?.trim(),
        description: dto.description?.trim(),
        unit: dto.unit?.trim().toUpperCase(),
        unitPrice:
          dto.unitPrice !== undefined
            ? new Prisma.Decimal(dto.unitPrice)
            : undefined,
        minStockThreshold: dto.minStockThreshold,
        safetyStock: dto.safetyStock,
        isSerialized: dto.isSerialized,
        categoryId: dto.categoryId,
      },
      include: {
        category: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async archive(id: string) {
    const product = await this.findOne(id);
    if (product.archivedAt) {
      throw new BadRequestException('Product is already archived');
    }

    if (product.totalStock > 0) {
      throw new BadRequestException(
        'Cannot archive a product while stock is still available in warehouses',
      );
    }

    return this.prisma.product.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  async restore(id: string) {
    const product = await this.findOne(id);
    if (!product.archivedAt) {
      throw new BadRequestException('Product is not archived');
    }

    await this.ensureActiveCategory(product.categoryId);

    return this.prisma.product.update({
      where: { id },
      data: { archivedAt: null },
    });
  }

  async findSerials(productId: string, query: QuerySerialsDto) {
    await this.findOne(productId);
    const { page, limit, skip } = getPaginationParams(query);

    const where: Prisma.ProductSerialNumberWhereInput = { productId };
    if (query.warehouseId) {
      where.warehouseId = query.warehouseId;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.search?.trim()) {
      where.serialNumber = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const [serials, total] = await Promise.all([
      this.prisma.productSerialNumber.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.productSerialNumber.count({ where }),
    ]);

    return buildPaginatedResponse(serials, total, page, limit);
  }

  private withTotalStock<
    T extends { stockItems: { quantity: number; reservedQuantity: number }[] },
  >(product: T) {
    const totalStock = product.stockItems.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );
    const { stockItems: _, ...rest } = product;
    return { ...rest, totalStock };
  }

  private async ensureActiveCategory(categoryId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!category || category.archivedAt) {
      throw new BadRequestException('Category not found or is archived');
    }
  }
}
