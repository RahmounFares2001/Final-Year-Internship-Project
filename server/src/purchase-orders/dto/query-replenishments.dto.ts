import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ReplenishmentStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QueryReplenishmentsDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReplenishmentStatus)
  status?: ReplenishmentStatus;

  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsUUID()
  productId?: string;
}
