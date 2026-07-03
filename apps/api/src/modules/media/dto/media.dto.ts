import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LessonUploadUrlDto {
  @ApiProperty({ example: 'lecture-01.mp4' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  filename!: string;

  @ApiProperty({ example: 'video/mp4' })
  @IsString()
  @Matches(/^[\w.+-]+\/[\w.+-]+$/, { message: 'contentType must be a valid MIME type' })
  @MaxLength(127)
  contentType!: string;
}
