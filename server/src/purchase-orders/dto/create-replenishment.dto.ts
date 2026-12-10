import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateReplenishmentDto {
  @IsUUID()
  productId!: string;

  @IsUUID()
  warehouseId!: string;

  @IsInt()
  @Min(1)
  requestedQty!: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
