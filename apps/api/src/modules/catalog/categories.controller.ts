import { type CategoryDto, Permission } from '@gep/types';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '@/common/decorators/public.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';

import { toCategoryDto } from './catalog.mapper';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List all categories' })
  async list(): Promise<CategoryDto[]> {
    const categories = await this.categories.findAll();
    return categories.map(toCategoryDto);
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_WRITE)
  @Post()
  @ApiOperation({ summary: 'Create a category (admin)' })
  async create(@Body() dto: CreateCategoryDto): Promise<CategoryDto> {
    return toCategoryDto(await this.categories.create(dto));
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_WRITE)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a category (admin)' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    return toCategoryDto(await this.categories.update(id, dto));
  }

  @ApiBearerAuth('access-token')
  @RequirePermissions(Permission.COURSE_DELETE)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a category (admin)' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.categories.remove(id);
  }
}
