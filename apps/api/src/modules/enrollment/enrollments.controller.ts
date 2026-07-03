import { type CourseProgressDto, type EnrollmentDto, type Paginated, Permission } from '@gep/types';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type Enrollment, type LessonProgress } from '@prisma/client';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { buildPaginated } from '@/common/utils/pagination.util';

import { EnrollDto } from './dto/enrollment.dto';
import { UpsertLessonProgressDto } from './dto/progress.dto';
import { toEnrollmentDto, toLessonProgressDto } from './enrollment.mapper';
import { EnrollmentsService } from './enrollments.service';
import { ProgressService } from './progress.service';

function toCourseProgressDto(result: {
  enrollment: Enrollment;
  lessons: LessonProgress[];
}): CourseProgressDto {
  const { enrollment, lessons } = result;
  return {
    enrollment: {
      id: enrollment.id,
      status: enrollment.status,
      progressPct: enrollment.progressPct,
      completedAt: enrollment.completedAt ? enrollment.completedAt.toISOString() : null,
      createdAt: enrollment.createdAt.toISOString(),
    },
    lessons: lessons.map(toLessonProgressDto),
  };
}

@ApiTags('enrollments')
@ApiBearerAuth('access-token')
@Controller('enrollments')
export class EnrollmentsController {
  constructor(
    private readonly enrollments: EnrollmentsService,
    private readonly progress: ProgressService,
  ) {}

  @RequirePermissions(Permission.ENROLLMENT_WRITE)
  @Post()
  @ApiOperation({ summary: 'Enroll in a published course' })
  async enroll(@CurrentUser('id') userId: string, @Body() dto: EnrollDto): Promise<EnrollmentDto> {
    return toEnrollmentDto(await this.enrollments.enroll(userId, dto.courseId));
  }

  @RequirePermissions(Permission.ENROLLMENT_READ)
  @Get()
  @ApiOperation({ summary: 'List my enrollments' })
  async listMine(
    @CurrentUser('id') userId: string,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<EnrollmentDto>> {
    const { items, total } = await this.enrollments.listMine(userId, query);
    return buildPaginated(items.map(toEnrollmentDto), total, query.page, query.pageSize);
  }

  @RequirePermissions(Permission.ENROLLMENT_WRITE)
  @Delete(':courseId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel an enrollment' })
  async unenroll(
    @CurrentUser('id') userId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<void> {
    await this.enrollments.unenroll(userId, courseId);
  }

  @RequirePermissions(Permission.ENROLLMENT_READ)
  @Get(':courseId/progress')
  @ApiOperation({ summary: 'Get my progress in a course' })
  async courseProgress(
    @CurrentUser('id') userId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CourseProgressDto> {
    return toCourseProgressDto(await this.progress.getCourseProgress(userId, courseId));
  }

  @RequirePermissions(Permission.ENROLLMENT_WRITE)
  @Put(':courseId/lessons/:lessonId/progress')
  @ApiOperation({ summary: 'Record lesson progress' })
  async recordProgress(
    @CurrentUser('id') userId: string,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: UpsertLessonProgressDto,
  ): Promise<CourseProgressDto> {
    return toCourseProgressDto(
      await this.progress.upsertLessonProgress(userId, courseId, lessonId, dto),
    );
  }
}
