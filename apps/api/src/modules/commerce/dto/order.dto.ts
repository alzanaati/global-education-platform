import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CheckoutDto {
  @ApiProperty({ description: 'Course to purchase/enroll in.' })
  @IsUUID()
  courseId!: string;
}

export class ConfirmOrderDto {
  @ApiPropertyOptional({ description: 'Provider payment reference (from the PSP webhook).' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  providerRef?: string;
}
