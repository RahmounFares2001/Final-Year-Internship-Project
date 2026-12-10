import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class QueryStockGlobalReportDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsDateString()
  asOfDate?: string;
}
