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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateInventoryDto } from './dto/create-inventory.dto';
import { QueryInventoriesDto } from './dto/query-inventories.dto';
import { RecordInventoryCountsDto } from './dto/record-inventory-counts.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  @ApiOperation({ summary: 'Create a general or category-based inventory' })
  create(
    @Body() dto: CreateInventoryDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.inventoryService.create(dto, userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QueryInventoriesDto) {
    return this.inventoryService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.inventoryService.findOne(id);
  }

  @Patch(':id/counts')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  recordCounts(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordInventoryCountsDto,
  ) {
    return this.inventoryService.recordCounts(id, dto);
  }

  @Patch(':id/validate')
  @Roles(Role.ADMIN)
  validate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.inventoryService.validate(id, adminId);
  }
}
