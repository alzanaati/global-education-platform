import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class EnrollDto {
  @ApiProperty({ description: 'Id of the published course to enroll in.' })
  @IsUUID()
  courseId!: string;
}
