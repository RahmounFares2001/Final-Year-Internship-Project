import { IsOptional, IsString } from 'class-validator';

export class RejectMovementDto {
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
