import {
  type AuthenticatedUser,
  type CourseDetail,
  type CourseSummary,
  type Paginated,
  Permission,
} from '@gep/types';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';
import { buildPaginated } from '@/common/utils/pagination.util';

import { toCourseDetail, toCourseSummary } from './catalog.mapper';
import { CoursesService } from './courses.service';
import {
  ChangeCourseStatusDto,
  CreateCourseDto,
  ListCoursesQueryDto,
  UpdateCourseDto,
} from './dto/course.dto';

@ApiTags('courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  // --- Public browse --------------------------------------------------------

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse published courses' })
  async browse(@Query() query: ListCoursesQueryDto): Promise<Paginated<CourseSummary>> {
    const { items, total } = await this.courses.listPublic(query);
    return buildPaginated(items.map(toCourseSummary), total, query.page, query.pageSize);
  }

  @Public()
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get a published course by slug' })
  async detailBySlug(@Param('slug') slug: string): Promise<CourseDetail> {
    const course = await this.courses.getPublicDetailBySlug(slug);
    return toCourseDetail(course, false);
  }

  // --- Authoring ------------------------------------------------------------

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_READ)
  @Get('authoring')
  @ApiOperation({ summary: 'List courses I can manage' })
  async listAuthoring(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListCoursesQueryDto,
  ): Promise<Paginated<CourseSummary>> {
    const { items, total } = await this.courses.listForManage(actor, query);
    return buildPaginated(items.map(toCourseSummary), total, query.page, query.pageSize);
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_WRITE)
  @Post()
  @ApiOperation({ summary: 'Create a course (instructor)' })
  async create(
    @CurrentUser('id') instructorId: string,
    @Body() dto: CreateCourseDto,
  ): Promise<CourseSummary> {
    return toCourseSummary(await this.courses.create(instructorId, dto));
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_READ)
  @Get(':id')
  @ApiOperation({ summary: 'Get a course I manage (any status)' })
  async manageDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CourseDetail> {
    const course = await this.courses.getManageDetail(id, actor);
    return toCourseDetail(course, this.courses.canViewContent(course, actor));
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_WRITE)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a course' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateCourseDto,
  ): Promise<CourseSummary> {
    return toCourseSummary(await this.courses.update(id, actor, dto));
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_WRITE)
  @Patch(':id/status')
  @ApiOperation({ summary: 'Change course status (publish workflow)' })
  async changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ChangeCourseStatusDto,
  ): Promise<CourseSummary> {
    return toCourseSummary(await this.courses.changeStatus(id, actor, dto.status));
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_WRITE)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Archive/soft-delete a course' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<void> {
    await this.courses.remove(id, actor);
  }
}
