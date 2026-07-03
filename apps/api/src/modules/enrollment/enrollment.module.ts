import { Module } from '@nestjs/common';

import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';
import { ProgressService } from './progress.service';

/**
 * Enrollment domain: enrolling in courses and tracking lesson/course progress.
 */
@Module({
  controllers: [EnrollmentsController],
  providers: [EnrollmentsService, ProgressService],
  exports: [EnrollmentsService],
})
export class EnrollmentModule {}
