import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/helpers/pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export const BCRYPT_SALT_ROUNDS = 10;

export const USER_SAFE_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  department: true,
  role: true,
  isActive: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone?.trim(),
        department: dto.department?.trim(),
        role: dto.role ?? Role.MAGASINIER,
      },
      select: USER_SAFE_SELECT,
    });
  }

  async findAll(query: QueryUsersDto) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.UserWhereInput = {};

    if (!query.includeArchived) {
      where.archivedAt = null;
    }
    if (query.role) {
      where.role = query.role;
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { email: { contains: term, mode: 'insensitive' } },
        { firstName: { contains: term, mode: 'insensitive' } },
        { lastName: { contains: term, mode: 'insensitive' } },
        { department: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SAFE_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return buildPaginatedResponse(users, total, page, limit);
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SAFE_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async update(id: string, dto: UpdateUserDto, actorId: string) {
    await this.findOne(id);

    if (id === actorId && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        firstName: dto.firstName?.trim(),
        lastName: dto.lastName?.trim(),
        phone: dto.phone?.trim(),
        department: dto.department?.trim(),
        role: dto.role,
        isActive: dto.isActive,
      },
      select: USER_SAFE_SELECT,
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    await this.findOne(userId);

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: dto.firstName?.trim(),
        lastName: dto.lastName?.trim(),
        phone: dto.phone?.trim(),
        department: dto.department?.trim(),
      },
      select: USER_SAFE_SELECT,
    });
  }

  async archive(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('You cannot archive your own account');
    }

    const user = await this.findOne(id);
    if (user.archivedAt) {
      throw new BadRequestException('User is already archived');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        archivedAt: new Date(),
        isActive: false,
      },
      select: USER_SAFE_SELECT,
    });
  }

  async restore(id: string) {
    const user = await this.findOne(id);
    if (!user.archivedAt) {
      throw new BadRequestException('User is not archived');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        archivedAt: null,
        isActive: true,
      },
      select: USER_SAFE_SELECT,
    });
  }
}
