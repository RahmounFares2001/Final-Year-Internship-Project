import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { QueryStockDto } from './dto/query-stock.dto';
import { UpdateStockLocationDto } from './dto/update-stock-location.dto';
import { StockService } from './stock.service';

@ApiTags('Stock')
@ApiBearerAuth()
@Controller('stock')
export class StockController {
  constructor(private readonly stockService: StockService) {}

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  @ApiOperation({ summary: 'List stock balances across warehouses' })
  findAll(@Query() query: QueryStockDto) {
    return this.stockService.findAll(query);
  }

  @Get('alerts')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  getAlerts(
    @Query('warehouseId', new ParseUUIDPipe({ optional: true }))
    warehouseId?: string,
  ) {
    return this.stockService.getAlerts(warehouseId);
  }

  @Patch('warehouses/:warehouseId/products/:productId/location')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  updateLocation(
    @Param('warehouseId', ParseUUIDPipe) warehouseId: string,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: UpdateStockLocationDto,
  ) {
    return this.stockService.updateLocation(warehouseId, productId, dto);
  }
}
