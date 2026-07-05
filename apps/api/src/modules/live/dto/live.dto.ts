import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsString, MaxLength, MinLength } from 'class-validator';

export class ScheduleLiveSessionDto {
  @ApiProperty({ example: 'Live Q&A: Query Optimization' })
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title!: string;

  @ApiProperty({ example: '2026-07-10T18:00:00.000Z', description: 'ISO 8601 start time.' })
  @IsDateString()
  scheduledAt!: string;
}

export class GuestPermissionDto {
  @ApiProperty({ example: true, description: 'Grant (true) or revoke (false) publish rights.' })
  @IsBoolean()
  canPublish!: boolean;
}
