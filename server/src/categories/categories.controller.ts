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
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { QueryCategoriesDto } from './dto/query-categories.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@ApiTags('Categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  @ApiOperation({ summary: 'Create a category or subfamily' })
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findAll(@Query() query: QueryCategoriesDto) {
    return this.categoriesService.findAll(query);
  }

  @Get('tree')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findTree() {
    return this.categoriesService.findTree();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.archive(id);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  restore(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.restore(id);
  }
}
