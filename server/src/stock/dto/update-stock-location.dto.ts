import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateStockLocationDto {
  @IsString()
  @IsNotEmpty()
  locationCode!: string;
}
