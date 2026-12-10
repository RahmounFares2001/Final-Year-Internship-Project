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
import { CreateDisposalMovementDto } from './dto/create-disposal-movement.dto';
import { CreateEntryMovementDto } from './dto/create-entry-movement.dto';
import { CreateExitMovementDto } from './dto/create-exit-movement.dto';
import { CreateReturnMovementDto } from './dto/create-return-movement.dto';
import { QueryStockMovementsDto } from './dto/query-stock-movements.dto';
import { RejectMovementDto } from './dto/reject-movement.dto';
import { StockMovementsService } from './stock-movements.service';

@ApiTags('Stock Movements')
@ApiBearerAuth()
@Controller('stock-movements')
export class StockMovementsController {
  constructor(private readonly movementsService: StockMovementsService) {}

  @Post('entries')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  @ApiOperation({ summary: 'Record a stock entry' })
  createEntry(
    @Body() dto: CreateEntryMovementDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.movementsService.createEntry(dto, userId);
  }

  @Post('exits')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  createExit(
    @Body() dto: CreateExitMovementDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.movementsService.createExit(dto, userId);
  }

  @Post('returns')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  createReturn(
    @Body() dto: CreateReturnMovementDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.movementsService.createReturn(dto, userId);
  }

  @Post('disposals')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  createDisposal(
    @Body() dto: CreateDisposalMovementDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.movementsService.createDisposal(dto, userId);
  }

  @Patch(':id/approve')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.movementsService.approveExit(id, userId);
  }

  @Patch(':id/reject')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectMovementDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.movementsService.rejectExit(id, userId, dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QueryStockMovementsDto) {
    return this.movementsService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.movementsService.findOne(id);
  }
}
