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
import { CreateTransferDto } from './dto/create-transfer.dto';
import { QueryTransfersDto } from './dto/query-transfers.dto';
import { ReceiveTransferDto } from './dto/receive-transfer.dto';
import { TransfersService } from './transfers.service';

@ApiTags('Transfers')
@ApiBearerAuth()
@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Post()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  @ApiOperation({ summary: 'Initiate an inter-warehouse transfer (EN_COURS)' })
  create(
    @Body() dto: CreateTransferDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.transfersService.create(dto, userId);
  }

  @Patch(':id/receive')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  receive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReceiveTransferDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.transfersService.receive(id, dto, userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QueryTransfersDto) {
    return this.transfersService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.transfersService.findOne(id);
  }
}
