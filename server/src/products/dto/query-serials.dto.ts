import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SerialStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QuerySerialsDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsEnum(SerialStatus)
  status?: SerialStatus;
}
