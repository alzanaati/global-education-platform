import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';

export class UpsertLessonProgressDto {
  @ApiPropertyOptional({ description: 'Mark the lesson complete/incomplete.' })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiPropertyOptional({ minimum: 0, description: 'Total seconds watched.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  secondsWatched?: number;

  @ApiPropertyOptional({ minimum: 0, description: 'Current playback position (s).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lastPositionSeconds?: number;
}
