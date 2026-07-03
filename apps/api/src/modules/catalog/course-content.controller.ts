import { type AuthenticatedUser, type LessonDto, type ModuleDto, Permission } from '@gep/types';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type CourseModule, type Lesson } from '@prisma/client';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';

import { CourseContentService } from './course-content.service';
import {
  CreateLessonDto,
  CreateModuleDto,
  UpdateLessonDto,
  UpdateModuleDto,
} from './dto/content.dto';

function toModuleDto(module: CourseModule, lessons: Lesson[] = []): ModuleDto {
  return {
    id: module.id,
    title: module.title,
    position: module.position,
    lessons: lessons.map(toLessonDto),
  };
}

function toLessonDto(lesson: Lesson): LessonDto {
  return {
    id: lesson.id,
    title: lesson.title,
    position: lesson.position,
    durationSeconds: lesson.durationSeconds,
    isPreview: lesson.isPreview,
    contentKey: lesson.contentKey,
  };
}

@ApiTags('course-content')
@ApiBearerAuth('access-token')
@RequirePermissions(Permission.COURSE_WRITE)
@Controller('courses/:courseId/modules')
export class CourseContentController {
  constructor(private readonly content: CourseContentService) {}

  @Post()
  @ApiOperation({ summary: 'Add a module' })
  async createModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateModuleDto,
  ): Promise<ModuleDto> {
    return toModuleDto(await this.content.createModule(courseId, actor, dto));
  }

  @Patch(':moduleId')
  @ApiOperation({ summary: 'Update or reorder a module' })
  async updateModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateModuleDto,
  ): Promise<ModuleDto> {
    return toModuleDto(await this.content.updateModule(courseId, moduleId, actor, dto));
  }

  @Delete(':moduleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a module' })
  async deleteModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<void> {
    await this.content.deleteModule(courseId, moduleId, actor);
  }

  @Post(':moduleId/lessons')
  @ApiOperation({ summary: 'Add a lesson' })
  async createLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateLessonDto,
  ): Promise<LessonDto> {
    return toLessonDto(await this.content.createLesson(courseId, moduleId, actor, dto));
  }

  @Patch(':moduleId/lessons/:lessonId')
  @ApiOperation({ summary: 'Update or reorder a lesson' })
  async updateLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateLessonDto,
  ): Promise<LessonDto> {
    return toLessonDto(await this.content.updateLesson(courseId, moduleId, lessonId, actor, dto));
  }

  @Delete(':moduleId/lessons/:lessonId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a lesson' })
  async deleteLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<void> {
    await this.content.deleteLesson(courseId, moduleId, lessonId, actor);
  }
}
