import { type AuthenticatedUser, CourseStatus, Permission, UserRole } from '@gep/types';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type Course, type Prisma } from '@prisma/client';

import { uniqueSlug } from '@/common/utils/slug.util';
import { PrismaService } from '@/infra/prisma/prisma.service';

import { type CourseWithDetail, type CourseWithSummary } from './catalog.mapper';
import {
  type CreateCourseDto,
  type ListCoursesQueryDto,
  type UpdateCourseDto,
} from './dto/course.dto';

/** Legal course status transitions. */
const TRANSITIONS: Record<CourseStatus, CourseStatus[]> = {
  [CourseStatus.DRAFT]: [CourseStatus.IN_REVIEW, CourseStatus.PUBLISHED, CourseStatus.ARCHIVED],
  [CourseStatus.IN_REVIEW]: [CourseStatus.DRAFT, CourseStatus.PUBLISHED, CourseStatus.ARCHIVED],
  [CourseStatus.PUBLISHED]: [CourseStatus.ARCHIVED, CourseStatus.DRAFT],
  [CourseStatus.ARCHIVED]: [CourseStatus.DRAFT, CourseStatus.PUBLISHED],
};

const SUMMARY_INCLUDE = { instructor: true, category: true } as const;
const DETAIL_INCLUDE = {
  instructor: true,
  category: true,
  modules: { include: { lessons: true } },
} as const;

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Authoring ------------------------------------------------------------

  async create(instructorId: string, dto: CreateCourseDto): Promise<CourseWithSummary> {
    if (dto.categoryId) await this.assertCategoryExists(dto.categoryId);
    const slug = await uniqueSlug(dto.title, (candidate) => this.slugExists(candidate));

    return this.prisma.course.create({
      data: {
        title: dto.title,
        slug,
        subtitle: dto.subtitle ?? null,
        description: dto.description ?? null,
        language: dto.language ?? 'en',
        priceCents: dto.priceCents ?? 0,
        currency: dto.currency ?? 'USD',
        instructorId,
        categoryId: dto.categoryId ?? null,
      },
      include: SUMMARY_INCLUDE,
    });
  }

  async update(
    id: string,
    actor: AuthenticatedUser,
    dto: UpdateCourseDto,
  ): Promise<CourseWithSummary> {
    const course = await this.getOwnedOrThrow(id, actor);
    if (dto.categoryId) await this.assertCategoryExists(dto.categoryId);

    return this.prisma.course.update({
      where: { id: course.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.language !== undefined ? { language: dto.language } : {}),
        ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
      },
      include: SUMMARY_INCLUDE,
    });
  }

  async changeStatus(
    id: string,
    actor: AuthenticatedUser,
    target: CourseStatus,
  ): Promise<CourseWithSummary> {
    const course = await this.getOwnedOrThrow(id, actor);
    const current = course.status;

    if (current === target) return this.reloadSummary(course.id);
    if (!TRANSITIONS[current].includes(target)) {
      throw new BadRequestException(`Cannot transition course from ${current} to ${target}`);
    }
    if (target === CourseStatus.PUBLISHED) {
      if (!actor.permissions.includes(Permission.COURSE_PUBLISH)) {
        throw new ForbiddenException('You are not allowed to publish courses');
      }
      const lessons = await this.prisma.lesson.count({ where: { module: { courseId: id } } });
      if (lessons === 0) {
        throw new BadRequestException('A course must have at least one lesson to be published');
      }
    }

    return this.prisma.course.update({
      where: { id: course.id },
      data: {
        status: target,
        ...(target === CourseStatus.PUBLISHED && !course.publishedAt
          ? { publishedAt: new Date() }
          : {}),
      },
      include: SUMMARY_INCLUDE,
    });
  }

  async remove(id: string, actor: AuthenticatedUser): Promise<void> {
    const course = await this.getOwnedOrThrow(id, actor);
    await this.prisma.course.update({
      where: { id: course.id },
      data: { deletedAt: new Date(), status: CourseStatus.ARCHIVED },
    });
  }

  /** Manage-view listing: instructors see their own; admins see everything. */
  async listForManage(
    actor: AuthenticatedUser,
    query: ListCoursesQueryDto,
  ): Promise<{ items: CourseWithSummary[]; total: number }> {
    const isAdmin = this.isAdmin(actor);
    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      ...(isAdmin ? {} : { instructorId: actor.id }),
      ...(query.status ? { status: query.status } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.instructorId && isAdmin ? { instructorId: query.instructorId } : {}),
      ...(query.search ? { title: { contains: query.search, mode: 'insensitive' } } : {}),
    };
    return this.paginate(where, query);
  }

  // --- Public browse --------------------------------------------------------

  async listPublic(
    query: ListCoursesQueryDto,
  ): Promise<{ items: CourseWithSummary[]; total: number }> {
    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      status: CourseStatus.PUBLISHED,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { subtitle: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.paginate(where, query, { publishedAt: 'desc' });
  }

  async getPublicDetailBySlug(slug: string): Promise<CourseWithDetail> {
    const course = await this.prisma.course.findFirst({
      where: { slug, deletedAt: null, status: CourseStatus.PUBLISHED },
      include: DETAIL_INCLUDE,
    });
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  /** Full detail for authoring (any status), owner/admin only. */
  async getManageDetail(id: string, actor: AuthenticatedUser): Promise<CourseWithDetail> {
    const course = await this.prisma.course.findFirst({
      where: { id, deletedAt: null },
      include: DETAIL_INCLUDE,
    });
    if (!course) throw new NotFoundException('Course not found');
    this.assertCanManage(course, actor);
    return course;
  }

  /** Whether a viewer may see protected (non-preview) lesson content. */
  canViewContent(course: { instructorId: string }, viewer?: AuthenticatedUser): boolean {
    if (!viewer) return false;
    return this.isAdmin(viewer) || course.instructorId === viewer.id;
  }

  // --- Internals ------------------------------------------------------------

  private async paginate(
    where: Prisma.CourseWhereInput,
    query: ListCoursesQueryDto,
    fallbackOrder: Prisma.CourseOrderByWithRelationInput = { createdAt: 'desc' },
  ): Promise<{ items: CourseWithSummary[]; total: number }> {
    const orderBy: Prisma.CourseOrderByWithRelationInput = query.sortBy
      ? { [query.sortBy]: query.sortOrder }
      : fallbackOrder;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where,
        include: SUMMARY_INCLUDE,
        orderBy,
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.course.count({ where }),
    ]);
    return { items, total };
  }

  /** Public ownership gate reused by the course-content service. */
  async getOwnedOrThrow(id: string, actor: AuthenticatedUser): Promise<Course> {
    const course = await this.prisma.course.findFirst({ where: { id, deletedAt: null } });
    if (!course) throw new NotFoundException('Course not found');
    this.assertCanManage(course, actor);
    return course;
  }

  private assertCanManage(course: { instructorId: string }, actor: AuthenticatedUser): void {
    if (this.isAdmin(actor)) return;
    if (course.instructorId === actor.id) return;
    throw new ForbiddenException('You do not have access to this course');
  }

  private isAdmin(actor: AuthenticatedUser): boolean {
    return actor.roles.includes(UserRole.ADMIN) || actor.roles.includes(UserRole.SUPER_ADMIN);
  }

  private reloadSummary(id: string): Promise<CourseWithSummary> {
    return this.prisma.course.findUniqueOrThrow({ where: { id }, include: SUMMARY_INCLUDE });
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const found = await this.prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!found) throw new BadRequestException('Category does not exist');
  }

  private async slugExists(slug: string): Promise<boolean> {
    const found = await this.prisma.course.findUnique({ where: { slug }, select: { id: true } });
    return found !== null;
  }
}
