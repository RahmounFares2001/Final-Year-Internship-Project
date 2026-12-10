import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class RecordCountItemDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(0)
  physicalQty!: number;

  @IsOptional()
  @IsString()
  justification?: string;
}

export class RecordInventoryCountsDto {
  @IsOptional()
  @IsBoolean()
  finalize?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RecordCountItemDto)
  items!: RecordCountItemDto[];
}
