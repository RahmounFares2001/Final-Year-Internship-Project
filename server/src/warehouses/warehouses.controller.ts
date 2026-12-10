import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { QueryStockDto } from '../stock/dto/query-stock.dto';
import { StockService } from '../stock/stock.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { QueryWarehousesDto } from './dto/query-warehouses.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { WarehousesService } from './warehouses.service';

@ApiTags('Warehouses')
@ApiBearerAuth()
@Controller('warehouses')
export class WarehousesController {
  constructor(
    private readonly warehousesService: WarehousesService,
    private readonly stockService: StockService,
  ) {}

  @Post()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  @ApiOperation({ summary: 'Create a warehouse or regional agency' })
  create(@Body() dto: CreateWarehouseDto) {
    return this.warehousesService.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QueryWarehousesDto) {
    return this.warehousesService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.warehousesService.findOne(id);
  }

  @Get(':id/stock')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  async getWarehouseStock(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryStockDto,
  ) {
    await this.warehousesService.findOne(id);
    return this.stockService.findAll({ ...query, warehouseId: id });
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWarehouseDto,
  ) {
    return this.warehousesService.update(id, dto);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.warehousesService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  restore(@Param('id', ParseUUIDPipe) id: string) {
    return this.warehousesService.restore(id);
  }
}
