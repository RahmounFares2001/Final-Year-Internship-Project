import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { InventoryType } from '@prisma/client';

export class CreateInventoryDto {
  @IsEnum(InventoryType)
  type!: InventoryType;

  @IsUUID()
  warehouseId!: string;

  @ValidateIf((o) => o.type === InventoryType.CATEGORY)
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsDateString()
  inventoryDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
