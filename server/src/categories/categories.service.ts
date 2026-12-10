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
import { CreateCategoryDto } from './dto/create-category.dto';
import { QueryCategoriesDto } from './dto/query-categories.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCategoryDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.category.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Category code "${code}" already exists`);
    }

    if (dto.parentId) {
      await this.ensureActiveCategory(dto.parentId, 'Parent category');
    }

    return this.prisma.category.create({
      data: {
        code,
        name: dto.name.trim(),
        description: dto.description?.trim(),
        parentId: dto.parentId ?? null,
      },
      include: {
        parent: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async findAll(query: QueryCategoriesDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.CategoryWhereInput = {};

    if (!query.includeArchived) {
      where.archivedAt = null;
    }
    if (query.onlyRoots) {
      where.parentId = null;
    } else if (query.parentId) {
      where.parentId = query.parentId;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [categories, total] = await Promise.all([
      this.prisma.category.findMany({
        where,
        include: {
          parent: { select: { id: true, code: true, name: true } },
          _count: { select: { children: true, products: true } },
        },
        orderBy: [{ parentId: 'asc' }, { name: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.category.count({ where }),
    ]);

    return buildPaginatedResponse(categories, total, page, limit);
  }

  async findTree() {
    const categories = await this.prisma.category.findMany({
      where: { archivedAt: null },
      include: {
        _count: { select: { products: true } },
      },
      orderBy: { name: 'asc' },
    });

    type TreeNode = (typeof categories)[number] & { children: TreeNode[] };
    const map = new Map<string, TreeNode>();
    const roots: TreeNode[] = [];

    for (const cat of categories) {
      map.set(cat.id, { ...cat, children: [] });
    }

    for (const node of map.values()) {
      if (node.parentId && map.has(node.parentId)) {
        map.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, code: true, name: true } },
        children: {
          where: { archivedAt: null },
          select: { id: true, code: true, name: true },
        },
        _count: { select: { products: true, children: true } },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOne(id);

    let normalizedCode: string | undefined;
    if (dto.code !== undefined) {
      normalizedCode = dto.code.trim().toUpperCase();
      const existing = await this.prisma.category.findUnique({
        where: { code: normalizedCode },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Category code "${normalizedCode}" already exists`,
        );
      }
    }

    if (dto.parentId !== undefined && dto.parentId !== null) {
      if (dto.parentId === id) {
        throw new BadRequestException('A category cannot be its own parent');
      }
      await this.ensureActiveCategory(dto.parentId, 'Parent category');
      await this.ensureNoCycle(id, dto.parentId);
    }

    return this.prisma.category.update({
      where: { id },
      data: {
        code: normalizedCode,
        name: dto.name?.trim(),
        description: dto.description?.trim(),
        parentId: dto.parentId,
      },
      include: {
        parent: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async archive(id: string) {
    const category = await this.findOne(id);
    if (category.archivedAt) {
      throw new BadRequestException('Category is already archived');
    }

    const [activeChildren, activeProducts] = await Promise.all([
      this.prisma.category.count({ where: { parentId: id, archivedAt: null } }),
      this.prisma.product.count({ where: { categoryId: id, archivedAt: null } }),
    ]);

    if (activeChildren > 0) {
      throw new BadRequestException(
        'Cannot archive a category that still has active subcategories',
      );
    }
    if (activeProducts > 0) {
      throw new BadRequestException(
        'Cannot archive a category that still has active products',
      );
    }

    return this.prisma.category.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  async restore(id: string) {
    const category = await this.findOne(id);
    if (!category.archivedAt) {
      throw new BadRequestException('Category is not archived');
    }

    if (category.parentId) {
      await this.ensureActiveCategory(category.parentId, 'Parent category');
    }

    return this.prisma.category.update({
      where: { id },
      data: { archivedAt: null },
    });
  }

  private async ensureActiveCategory(id: string, label = 'Category') {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category || category.archivedAt) {
      throw new BadRequestException(`${label} not found or is archived`);
    }
    return category;
  }

  // Walk up from candidate parent to make sure we don't create a hierarchy loop
  private async ensureNoCycle(categoryId: string, candidateParentId: string) {
    let cursorId: string | null = candidateParentId;
    const visited = new Set<string>();

    while (cursorId) {
      if (cursorId === categoryId) {
        throw new BadRequestException(
          'Invalid parent: would create a circular category hierarchy',
        );
      }
      if (visited.has(cursorId)) {
        break;
      }
      visited.add(cursorId);

      const current = await this.prisma.category.findUnique({
        where: { id: cursorId },
        select: { parentId: true },
      });
      cursorId = current?.parentId ?? null;
    }
  }
}
