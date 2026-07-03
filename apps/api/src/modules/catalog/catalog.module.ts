import { Module } from '@nestjs/common';

import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { CourseContentController } from './course-content.controller';
import { CourseContentService } from './course-content.service';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

/**
 * Catalog domain: categories, courses, and course curriculum (modules &
 * lessons), including the publish workflow and public browse endpoints.
 */
@Module({
  controllers: [CategoriesController, CoursesController, CourseContentController],
  providers: [CategoriesService, CoursesService, CourseContentService],
  exports: [CoursesService, CategoriesService],
})
export class CatalogModule {}
