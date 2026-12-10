import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { InventoryStatus, InventoryType } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QueryInventoriesDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsEnum(InventoryType)
  type?: InventoryType;

  @IsOptional()
  @IsEnum(InventoryStatus)
  status?: InventoryStatus;
}
