import { type CheckoutResult, type OrderDto, type Paginated, Permission } from '@gep/types';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { buildPaginated } from '@/common/utils/pagination.util';

import { CheckoutDto, ConfirmOrderDto } from './dto/order.dto';
import { toOrderDto } from './order.mapper';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@ApiBearerAuth('access-token')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('checkout')
  @ApiOperation({ summary: 'Checkout a course (free → enroll; paid → order)' })
  async checkout(
    @CurrentUser('id') userId: string,
    @Body() dto: CheckoutDto,
  ): Promise<CheckoutResult> {
    const outcome = await this.orders.checkout(userId, dto.courseId);
    return {
      enrolled: outcome.enrolled,
      order: outcome.order ? toOrderDto(outcome.order) : null,
      payment: outcome.payment,
    };
  }

  @Get()
  @ApiOperation({ summary: 'List my orders' })
  async listMine(
    @CurrentUser('id') userId: string,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<OrderDto>> {
    const { items, total } = await this.orders.listMine(userId, query.skip, query.take);
    return buildPaginated(items.map(toOrderDto), total, query.page, query.pageSize);
  }

  @RequirePermissions(Permission.PLATFORM_ADMIN)
  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirm payment (PSP webhook / admin)' })
  async confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmOrderDto,
  ): Promise<OrderDto> {
    return toOrderDto(await this.orders.confirm(id, dto.providerRef));
  }

  @RequirePermissions(Permission.PLATFORM_ADMIN)
  @Post(':id/refund')
  @ApiOperation({ summary: 'Refund a paid order (admin)' })
  async refund(@Param('id', ParseUUIDPipe) id: string): Promise<OrderDto> {
    return toOrderDto(await this.orders.refund(id));
  }
}
