import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class QueryPeriodicMovementsReportDto {
  @IsIn(['monthly', 'quarterly', 'annual'])
  periodType!: 'monthly' | 'quarterly' | 'annual';

  @IsInt()
  @Min(2020)
  @Max(2100)
  year!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  quarter?: number;

  @IsOptional()
  @IsUUID()
  warehouseId?: string;
}
