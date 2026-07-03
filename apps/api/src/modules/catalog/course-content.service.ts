import { type AuthenticatedUser } from '@gep/types';
import { Injectable, NotFoundException } from '@nestjs/common';
import { type CourseModule, type Lesson } from '@prisma/client';

import { PrismaService } from '@/infra/prisma/prisma.service';

import { CoursesService } from './courses.service';
import {
  type CreateLessonDto,
  type CreateModuleDto,
  type UpdateLessonDto,
  type UpdateModuleDto,
} from './dto/content.dto';

const TEMP_POSITION = -1;

/**
 * Manages a course's curriculum (modules & lessons), including ordinal
 * positioning. All mutations verify the actor owns (or administers) the parent
 * course. Reordering is conflict-free under the `(parent, position)` unique
 * constraints via a sentinel + single-statement shift.
 */
@Injectable()
export class CourseContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courses: CoursesService,
  ) {}

  // --- Modules --------------------------------------------------------------

  async createModule(
    courseId: string,
    actor: AuthenticatedUser,
    dto: CreateModuleDto,
  ): Promise<CourseModule> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    const position = await this.prisma.courseModule.count({ where: { courseId } });
    return this.prisma.courseModule.create({ data: { courseId, title: dto.title, position } });
  }

  async updateModule(
    courseId: string,
    moduleId: string,
    actor: AuthenticatedUser,
    dto: UpdateModuleDto,
  ): Promise<CourseModule> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    const module = await this.getModuleOrThrow(courseId, moduleId);

    if (dto.position !== undefined && dto.position !== module.position) {
      await this.moveModule(courseId, module, dto.position);
    }
    if (dto.title !== undefined) {
      await this.prisma.courseModule.update({
        where: { id: moduleId },
        data: { title: dto.title },
      });
    }
    return this.prisma.courseModule.findUniqueOrThrow({ where: { id: moduleId } });
  }

  async deleteModule(courseId: string, moduleId: string, actor: AuthenticatedUser): Promise<void> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    const module = await this.getModuleOrThrow(courseId, moduleId);
    await this.prisma.$transaction([
      this.prisma.courseModule.delete({ where: { id: moduleId } }),
      this.prisma.courseModule.updateMany({
        where: { courseId, position: { gt: module.position } },
        data: { position: { decrement: 1 } },
      }),
    ]);
  }

  // --- Lessons --------------------------------------------------------------

  async createLesson(
    courseId: string,
    moduleId: string,
    actor: AuthenticatedUser,
    dto: CreateLessonDto,
  ): Promise<Lesson> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    await this.getModuleOrThrow(courseId, moduleId);
    const position = await this.prisma.lesson.count({ where: { moduleId } });
    return this.prisma.lesson.create({
      data: {
        moduleId,
        title: dto.title,
        position,
        contentKey: dto.contentKey ?? null,
        durationSeconds: dto.durationSeconds ?? 0,
        isPreview: dto.isPreview ?? false,
      },
    });
  }

  async updateLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    actor: AuthenticatedUser,
    dto: UpdateLessonDto,
  ): Promise<Lesson> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    const lesson = await this.getLessonOrThrow(courseId, moduleId, lessonId);

    if (dto.position !== undefined && dto.position !== lesson.position) {
      await this.moveLesson(moduleId, lesson, dto.position);
    }
    const data = {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.contentKey !== undefined ? { contentKey: dto.contentKey } : {}),
      ...(dto.durationSeconds !== undefined ? { durationSeconds: dto.durationSeconds } : {}),
      ...(dto.isPreview !== undefined ? { isPreview: dto.isPreview } : {}),
    };
    if (Object.keys(data).length > 0) {
      await this.prisma.lesson.update({ where: { id: lessonId }, data });
    }
    return this.prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } });
  }

  async deleteLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    const lesson = await this.getLessonOrThrow(courseId, moduleId, lessonId);
    await this.prisma.$transaction([
      this.prisma.lesson.delete({ where: { id: lessonId } }),
      this.prisma.lesson.updateMany({
        where: { moduleId, position: { gt: lesson.position } },
        data: { position: { decrement: 1 } },
      }),
    ]);
  }

  // --- Internals ------------------------------------------------------------

  private async moveModule(courseId: string, module: CourseModule, target: number): Promise<void> {
    const count = await this.prisma.courseModule.count({ where: { courseId } });
    const to = Math.max(0, Math.min(target, count - 1));
    if (to === module.position) return;

    await this.prisma.$transaction(async (tx) => {
      await tx.courseModule.update({ where: { id: module.id }, data: { position: TEMP_POSITION } });
      if (to > module.position) {
        await tx.courseModule.updateMany({
          where: { courseId, position: { gt: module.position, lte: to } },
          data: { position: { decrement: 1 } },
        });
      } else {
        await tx.courseModule.updateMany({
          where: { courseId, position: { gte: to, lt: module.position } },
          data: { position: { increment: 1 } },
        });
      }
      await tx.courseModule.update({ where: { id: module.id }, data: { position: to } });
    });
  }

  private async moveLesson(moduleId: string, lesson: Lesson, target: number): Promise<void> {
    const count = await this.prisma.lesson.count({ where: { moduleId } });
    const to = Math.max(0, Math.min(target, count - 1));
    if (to === lesson.position) return;

    await this.prisma.$transaction(async (tx) => {
      await tx.lesson.update({ where: { id: lesson.id }, data: { position: TEMP_POSITION } });
      if (to > lesson.position) {
        await tx.lesson.updateMany({
          where: { moduleId, position: { gt: lesson.position, lte: to } },
          data: { position: { decrement: 1 } },
        });
      } else {
        await tx.lesson.updateMany({
          where: { moduleId, position: { gte: to, lt: lesson.position } },
          data: { position: { increment: 1 } },
        });
      }
      await tx.lesson.update({ where: { id: lesson.id }, data: { position: to } });
    });
  }

  private async getModuleOrThrow(courseId: string, moduleId: string): Promise<CourseModule> {
    const module = await this.prisma.courseModule.findFirst({ where: { id: moduleId, courseId } });
    if (!module) throw new NotFoundException('Module not found');
    return module;
  }

  private async getLessonOrThrow(
    courseId: string,
    moduleId: string,
    lessonId: string,
  ): Promise<Lesson> {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, moduleId, module: { courseId } },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    return lesson;
  }
}
