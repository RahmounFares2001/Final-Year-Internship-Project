import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PurchaseOrderStatus } from '@prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSupplierContactDto } from './dto/create-supplier-contact.dto';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { QuerySuppliersDto } from './dto/query-suppliers.dto';
import { UpdateSupplierContactDto } from './dto/update-supplier-contact.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSupplierDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.supplier.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Supplier code "${code}" already exists`);
    }

    const contacts = dto.contacts ?? [];
    const primaryCount = contacts.filter((c) => c.isPrimary).length;
    if (primaryCount > 1) {
      throw new BadRequestException('Only one primary contact can be set');
    }

    return this.prisma.supplier.create({
      data: {
        code,
        name: dto.name.trim(),
        email: dto.email?.trim().toLowerCase(),
        phone: dto.phone?.trim(),
        address: dto.address?.trim(),
        city: dto.city?.trim(),
        taxId: dto.taxId?.trim(),
        notes: dto.notes?.trim(),
        contacts: contacts.length
          ? {
              create: contacts.map((c) => ({
                fullName: c.fullName.trim(),
                role: c.role?.trim(),
                email: c.email?.trim().toLowerCase(),
                phone: c.phone?.trim(),
                isPrimary: c.isPrimary ?? false,
              })),
            }
          : undefined,
      },
      include: {
        contacts: { orderBy: [{ isPrimary: 'desc' }, { fullName: 'asc' }] },
      },
    });
  }

  async findAll(query: QuerySuppliersDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.SupplierWhereInput = {};

    if (!query.includeArchived) {
      where.archivedAt = null;
    }
    if (query.city?.trim()) {
      where.city = { contains: query.city.trim(), mode: 'insensitive' };
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
        { taxId: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [suppliers, total] = await Promise.all([
      this.prisma.supplier.findMany({
        where,
        include: {
          contacts: {
            where: { isPrimary: true },
            take: 1,
          },
          _count: { select: { contacts: true, purchaseOrders: true } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.supplier.count({ where }),
    ]);

    return buildPaginatedResponse(suppliers, total, page, limit);
  }

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        contacts: { orderBy: [{ isPrimary: 'desc' }, { fullName: 'asc' }] },
        _count: { select: { purchaseOrders: true } },
      },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier not found');
    }

    return supplier;
  }

  async update(id: string, dto: UpdateSupplierDto) {
    await this.findOne(id);

    let code: string | undefined;
    if (dto.code !== undefined) {
      code = dto.code.trim().toUpperCase();
      const existing = await this.prisma.supplier.findUnique({
        where: { code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(`Supplier code "${code}" already exists`);
      }
    }

    return this.prisma.supplier.update({
      where: { id },
      data: {
        code,
        name: dto.name?.trim(),
        email: dto.email?.trim().toLowerCase(),
        phone: dto.phone?.trim(),
        address: dto.address?.trim(),
        city: dto.city?.trim(),
        taxId: dto.taxId?.trim(),
        notes: dto.notes?.trim(),
      },
      include: {
        contacts: { orderBy: [{ isPrimary: 'desc' }, { fullName: 'asc' }] },
      },
    });
  }

  async archive(id: string) {
    const supplier = await this.findOne(id);
    if (supplier.archivedAt) {
      throw new BadRequestException('Supplier is already archived');
    }

    const openOrders = await this.prisma.purchaseOrder.count({
      where: {
        supplierId: id,
        status: {
          in: [PurchaseOrderStatus.EN_ATTENTE, PurchaseOrderStatus.PARTIELLE],
        },
      },
    });

    if (openOrders > 0) {
      throw new BadRequestException(
        'Cannot archive supplier with pending or partial purchase orders',
      );
    }

    return this.prisma.supplier.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  async restore(id: string) {
    const supplier = await this.findOne(id);
    if (!supplier.archivedAt) {
      throw new BadRequestException('Supplier is not archived');
    }

    return this.prisma.supplier.update({
      where: { id },
      data: { archivedAt: null },
    });
  }

  async addContact(supplierId: string, dto: CreateSupplierContactDto) {
    const supplier = await this.findOne(supplierId);
    if (supplier.archivedAt) {
      throw new BadRequestException(
        'Cannot add contacts to an archived supplier',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.supplierContact.updateMany({
          where: { supplierId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.supplierContact.create({
        data: {
          supplierId,
          fullName: dto.fullName.trim(),
          role: dto.role?.trim(),
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          isPrimary: dto.isPrimary ?? false,
        },
      });
    });
  }

  async updateContact(
    supplierId: string,
    contactId: string,
    dto: UpdateSupplierContactDto,
  ) {
    await this.findOne(supplierId);
    const contact = await this.prisma.supplierContact.findFirst({
      where: { id: contactId, supplierId },
    });
    if (!contact) {
      throw new NotFoundException('Supplier contact not found');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.supplierContact.updateMany({
          where: { supplierId, isPrimary: true, id: { not: contactId } },
          data: { isPrimary: false },
        });
      }

      return tx.supplierContact.update({
        where: { id: contactId },
        data: {
          fullName: dto.fullName?.trim(),
          role: dto.role?.trim(),
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          isPrimary: dto.isPrimary,
        },
      });
    });
  }

  async removeContact(supplierId: string, contactId: string) {
    await this.findOne(supplierId);
    const contact = await this.prisma.supplierContact.findFirst({
      where: { id: contactId, supplierId },
    });
    if (!contact) {
      throw new NotFoundException('Supplier contact not found');
    }

    await this.prisma.supplierContact.delete({ where: { id: contactId } });
    return { message: 'Supplier contact removed' };
  }

  async getDeliveryHistory(supplierId: string, query: PaginationQueryDto) {
    await this.findOne(supplierId);
    const { page, limit, skip } = getPaginationParams(query);

    const where: Prisma.PurchaseOrderWhereInput = { supplierId };
    if (query.search?.trim()) {
      where.orderNumber = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const [orders, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
          items: {
            include: {
              product: {
                select: { id: true, reference: true, name: true, unit: true },
              },
            },
          },
          movements: {
            select: {
              id: true,
              reference: true,
              type: true,
              movementDate: true,
              createdBy: {
                select: { id: true, firstName: true, lastName: true },
              },
            },
            orderBy: { movementDate: 'desc' },
          },
        },
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);

    return buildPaginatedResponse(orders, total, page, limit);
  }
}
