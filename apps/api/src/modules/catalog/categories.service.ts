import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { type Category } from '@prisma/client';

import { slugify, uniqueSlug } from '@/common/utils/slug.util';
import { PrismaService } from '@/infra/prisma/prisma.service';

import { type CreateCategoryDto, type UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }

  async getByIdOrThrow(id: string): Promise<Category> {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    if (dto.parentId) await this.getByIdOrThrow(dto.parentId);
    const slug = await uniqueSlug(dto.name, (candidate) => this.slugExists(candidate));
    return this.prisma.category.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description ?? null,
        parentId: dto.parentId ?? null,
      },
    });
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
    await this.getByIdOrThrow(id);
    if (dto.parentId) {
      if (dto.parentId === id) throw new ConflictException('A category cannot be its own parent');
      await this.getByIdOrThrow(dto.parentId);
    }
    return this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name, slug: slugify(dto.name) } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId } : {}),
      },
    });
  }

  async remove(id: string): Promise<void> {
    await this.getByIdOrThrow(id);
    // Children and courses have onDelete: SetNull for this FK, so removal is safe.
    await this.prisma.category.delete({ where: { id } });
  }

  private async slugExists(slug: string): Promise<boolean> {
    const found = await this.prisma.category.findUnique({ where: { slug }, select: { id: true } });
    return found !== null;
  }
}
