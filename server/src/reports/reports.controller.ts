import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { QueryPeriodicMovementsReportDto } from './dto/query-periodic-movements-report.dto';
import { QueryStockGlobalReportDto } from './dto/query-stock-global-report.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports (PDF)')
@ApiBearerAuth()
@ApiProduces('application/pdf')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('bon-entree/:movementId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  @ApiOperation({ summary: 'Generate Bon d’entrée PDF' })
  async getBonEntree(
    @Param('movementId', ParseUUIDPipe) movementId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.reportsService.generateBonEntree(movementId);
    return this.sendPdf(res, `bon-entree-${movementId}.pdf`, buffer);
  }

  @Get('bon-sortie/:movementId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  async getBonSortie(
    @Param('movementId', ParseUUIDPipe) movementId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.reportsService.generateBonSortie(movementId);
    return this.sendPdf(res, `bon-sortie-${movementId}.pdf`, buffer);
  }

  @Get('bon-transfert/:transferId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  async getBonTransfert(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.reportsService.generateBonTransfert(transferId);
    return this.sendPdf(res, `bon-transfert-${transferId}.pdf`, buffer);
  }

  @Get('bon-commande/:purchaseOrderId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  async getBonCommande(
    @Param('purchaseOrderId', ParseUUIDPipe) purchaseOrderId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer =
      await this.reportsService.generateBonCommande(purchaseOrderId);
    return this.sendPdf(res, `bon-commande-${purchaseOrderId}.pdf`, buffer);
  }

  @Get('stock-global')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  async getGlobalStockReport(
    @Query() query: QueryStockGlobalReportDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.reportsService.generateGlobalStockReport(query);
    return this.sendPdf(res, 'etat-stock-global.pdf', buffer);
  }

  @Get('inventory/:inventoryId')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  async getInventoryReport(
    @Param('inventoryId', ParseUUIDPipe) inventoryId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.reportsService.generateInventoryReport(inventoryId);
    return this.sendPdf(res, `inventaire-${inventoryId}.pdf`, buffer);
  }

  @Get('movements-periodic')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  async getPeriodicMovementsReport(
    @Query() query: QueryPeriodicMovementsReportDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer =
      await this.reportsService.generatePeriodicMovementsReport(query);
    return this.sendPdf(res, 'rapport-mouvements-periodique.pdf', buffer);
  }

  @Get('low-stock')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  async getLowStockReport(
    @Query('warehouseId', new ParseUUIDPipe({ optional: true }))
    warehouseId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const buffer = await this.reportsService.generateLowStockReport(warehouseId);
    return this.sendPdf(res, 'rapport-seuil-alerte.pdf', buffer);
  }

  private sendPdf(res: Response, filename: string, buffer: Buffer) {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    return new StreamableFile(buffer);
  }
}
