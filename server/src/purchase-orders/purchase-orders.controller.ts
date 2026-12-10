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
import { ReplenishmentStatus, Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { CreateReplenishmentDto } from './dto/create-replenishment.dto';
import { QueryPurchaseOrdersDto } from './dto/query-purchase-orders.dto';
import { QueryReplenishmentsDto } from './dto/query-replenishments.dto';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto';
import { PurchaseOrdersService } from './purchase-orders.service';

@ApiTags('Purchase Orders & Replenishments')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(private readonly purchaseOrdersService: PurchaseOrdersService) {}

  @Post('replenishments')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  @ApiOperation({ summary: 'Create a replenishment request' })
  createReplenishment(
    @Body() dto: CreateReplenishmentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchaseOrdersService.createReplenishment(dto, userId);
  }

  @Get('replenishments')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAllReplenishments(@Query() query: QueryReplenishmentsDto) {
    return this.purchaseOrdersService.findAllReplenishments(query);
  }

  @Patch('replenishments/:id/approve')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  approveReplenishment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchaseOrdersService.updateReplenishmentStatus(
      id,
      ReplenishmentStatus.APPROUVEE,
      userId,
    );
  }

  @Patch('replenishments/:id/reject')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  rejectReplenishment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchaseOrdersService.updateReplenishmentStatus(
      id,
      ReplenishmentStatus.REJETEE,
      userId,
    );
  }

  @Post()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  create(
    @Body() dto: CreatePurchaseOrderDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchaseOrdersService.create(dto, userId);
  }

  @Post(':id/receive')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  receive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReceivePurchaseOrderDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchaseOrdersService.receive(id, dto, userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QueryPurchaseOrdersDto) {
    return this.purchaseOrdersService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchaseOrdersService.findOne(id);
  }
}
