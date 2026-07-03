import { type UserRole, type UserStatus } from '@gep/types';
import { Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma, type User } from '@prisma/client';

import { PrismaService } from '@/infra/prisma/prisma.service';

const SORTABLE_FIELDS = ['createdAt', 'email', 'lastName', 'status'] as const;
type SortableField = (typeof SORTABLE_FIELDS)[number];

export interface ListUsersParams {
  skip: number;
  take: number;
  search?: string;
  status?: UserStatus;
  role?: UserRole;
  sortBy?: string;
  sortOrder: 'asc' | 'desc';
}

/**
 * Data-access and lifecycle operations for users. Auth flows depend on this
 * service; it never deals with passwords in plaintext (hashing lives in
 * {@link PasswordService}).
 */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Look up by email (case-insensitive). Returns null when absent. */
  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  async getByIdOrThrow(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  create(input: {
    email: string;
    firstName: string;
    lastName: string;
    passwordHash?: string;
    roles?: UserRole[];
  }): Promise<User> {
    const data: Prisma.UserCreateInput = {
      email: input.email.toLowerCase(),
      firstName: input.firstName,
      lastName: input.lastName,
      ...(input.passwordHash ? { passwordHash: input.passwordHash } : {}),
      ...(input.roles ? { roles: input.roles } : {}),
    };
    return this.prisma.user.create({ data });
  }

  update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }

  markEmailVerified(id: string): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { emailVerified: true, status: 'ACTIVE' },
    });
  }

  recordLogin(id: string): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { lastLoginAt: new Date() },
    });
  }

  /** Update owner-editable profile fields. */
  updateProfile(
    id: string,
    data: Partial<Pick<User, 'firstName' | 'lastName' | 'avatarUrl' | 'locale' | 'timezone'>>,
  ): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }

  setStatus(id: string, status: UserStatus): Promise<User> {
    return this.prisma.user.update({ where: { id }, data: { status } });
  }

  setRoles(id: string, roles: UserRole[]): Promise<User> {
    return this.prisma.user.update({ where: { id }, data: { roles } });
  }

  /** Paginated, filterable, searchable admin listing (excludes soft-deleted). */
  async list(params: ListUsersParams): Promise<{ items: User[]; total: number }> {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.role ? { roles: { has: params.role } } : {}),
      ...(params.search
        ? {
            OR: [
              { email: { contains: params.search, mode: 'insensitive' } },
              { firstName: { contains: params.search, mode: 'insensitive' } },
              { lastName: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.UserOrderByWithRelationInput = {
      [this.resolveSort(params.sortBy)]: params.sortOrder,
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, orderBy, skip: params.skip, take: params.take }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total };
  }

  private resolveSort(sortBy?: string): SortableField {
    return SORTABLE_FIELDS.includes(sortBy as SortableField)
      ? (sortBy as SortableField)
      : 'createdAt';
  }
}
