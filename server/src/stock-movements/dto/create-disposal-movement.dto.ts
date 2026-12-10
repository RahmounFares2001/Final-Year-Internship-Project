import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { MovementType } from '@prisma/client';
import { MovementItemInputDto } from './movement-item-input.dto';

export class CreateDisposalMovementDto {
  @IsUUID()
  warehouseId!: string;

  @IsIn([MovementType.DISPOSAL, MovementType.DOWNGRADE])
  type!: 'DISPOSAL' | 'DOWNGRADE';

  @IsString()
  @IsNotEmpty()
  reason!: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MovementItemInputDto)
  items!: MovementItemInputDto[];
}
