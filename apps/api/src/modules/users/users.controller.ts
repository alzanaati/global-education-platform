import { type Paginated, Permission, type PublicUser, type UserProfile } from '@gep/types';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';
import { buildPaginated } from '@/common/utils/pagination.util';
import { AuditService } from '@/modules/audit/audit.service';

import {
  AssignRolesDto,
  ListUsersQueryDto,
  UpdateProfileDto,
  UpdateUserStatusDto,
} from './dto/users.dto';
import { toPublicUser, toUserProfile } from './user.mapper';
import { UsersService } from './users.service';

/**
 * User profile (self-service) and administrative user management. All routes
 * require authentication (global guard); admin routes additionally require
 * fine-grained permissions.
 */
@ApiTags('users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Get my profile' })
  async me(@CurrentUser('id') userId: string): Promise<UserProfile> {
    return toUserProfile(await this.users.getByIdOrThrow(userId));
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update my profile' })
  async updateMe(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    const updated = await this.users.updateProfile(userId, dto);
    return toUserProfile(updated);
  }

  @Get()
  @RequirePermissions(Permission.USER_READ)
  @ApiOperation({ summary: 'List users (admin)' })
  async list(@Query() query: ListUsersQueryDto): Promise<Paginated<PublicUser>> {
    const { items, total } = await this.users.list({
      skip: query.skip,
      take: query.take,
      search: query.search,
      status: query.status,
      role: query.role,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return buildPaginated(items.map(toPublicUser), total, query.page, query.pageSize);
  }

  @Get(':id')
  @RequirePermissions(Permission.USER_READ)
  @ApiOperation({ summary: 'Get a user by id (admin)' })
  async getOne(@Param('id', ParseUUIDPipe) id: string): Promise<PublicUser> {
    return toPublicUser(await this.users.getByIdOrThrow(id));
  }

  @Patch(':id/status')
  @RequirePermissions(Permission.USER_WRITE)
  @ApiOperation({ summary: 'Change a user status (admin)' })
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
  ): Promise<PublicUser> {
    if (id === actorId) {
      throw new ForbiddenException('You cannot change your own account status');
    }
    const target = await this.users.getByIdOrThrow(id);
    const updated = await this.users.setStatus(id, dto.status);
    await this.audit.record({
      actorId,
      action: 'user.status.change',
      entityType: 'User',
      entityId: id,
      metadata: { from: target.status, to: dto.status },
      ipAddress: ip,
    });
    return toPublicUser(updated);
  }

  @Patch(':id/roles')
  @RequirePermissions(Permission.USER_WRITE)
  @ApiOperation({ summary: 'Assign roles to a user (admin)' })
  async setRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignRolesDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
  ): Promise<PublicUser> {
    if (id === actorId) {
      throw new BadRequestException('You cannot change your own roles');
    }
    const target = await this.users.getByIdOrThrow(id);
    const updated = await this.users.setRoles(id, dto.roles);
    await this.audit.record({
      actorId,
      action: 'user.roles.change',
      entityType: 'User',
      entityId: id,
      metadata: { from: target.roles, to: dto.roles },
      ipAddress: ip,
    });
    return toPublicUser(updated);
  }
}
