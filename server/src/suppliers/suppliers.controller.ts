import {
  Body,
  Controller,
  Delete,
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
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { CreateSupplierContactDto } from './dto/create-supplier-contact.dto';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { QuerySuppliersDto } from './dto/query-suppliers.dto';
import { UpdateSupplierContactDto } from './dto/update-supplier-contact.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { SuppliersService } from './suppliers.service';

@ApiTags('Suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Post()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  @ApiOperation({ summary: 'Create a supplier' })
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliersService.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QuerySuppliersDto) {
    return this.suppliersService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.suppliersService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.suppliersService.update(id, dto);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.suppliersService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  restore(@Param('id', ParseUUIDPipe) id: string) {
    return this.suppliersService.restore(id);
  }

  @Post(':id/contacts')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  addContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSupplierContactDto,
  ) {
    return this.suppliersService.addContact(id, dto);
  }

  @Patch(':id/contacts/:contactId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  updateContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('contactId', ParseUUIDPipe) contactId: string,
    @Body() dto: UpdateSupplierContactDto,
  ) {
    return this.suppliersService.updateContact(id, contactId, dto);
  }

  @Delete(':id/contacts/:contactId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  removeContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('contactId', ParseUUIDPipe) contactId: string,
  ) {
    return this.suppliersService.removeContact(id, contactId);
  }

  @Get(':id/deliveries')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  getDeliveryHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.suppliersService.getDeliveryHistory(id, query);
  }
}
