import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { MovementItemInputDto } from './movement-item-input.dto';

export class CreateExitMovementDto {
  @IsUUID()
  warehouseId!: string;

  @IsString()
  @IsNotEmpty()
  destinationType!: string;

  @IsString()
  @IsNotEmpty()
  destinationName!: string;

  @IsOptional()
  @IsString()
  recipientName?: string;

  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MovementItemInputDto)
  items!: MovementItemInputDto[];
}
