import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MovementApprovalStatus,
  MovementType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StockService } from '../stock/stock.service';
import { QueryPeriodicMovementsReportDto } from './dto/query-periodic-movements-report.dto';
import { QueryStockGlobalReportDto } from './dto/query-stock-global-report.dto';
import {
  drawAlgerieTelecomHeader,
  drawKeyValueBlock,
  drawPdfTable,
  drawSignatureSection,
  generatePdfBuffer,
} from './helpers/pdf-builder.helper';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockService: StockService,
  ) {}

  async generateBonEntree(movementId: string): Promise<Buffer> {
    const movement = await this.prisma.stockMovement.findUnique({
      where: { id: movementId },
      include: {
        warehouse: true,
        purchaseOrder: { include: { supplier: true } },
        createdBy: true,
        items: {
          include: {
            product: true,
            serials: { include: { serialNumber: true } },
          },
        },
      },
    });

    if (!movement) {
      throw new NotFoundException('Movement not found');
    }
    if (movement.type !== MovementType.ENTRY) {
      throw new BadRequestException(
        'Bon d\'entrée can only be generated for ENTRY movements',
      );
    }

    const total = movement.items.reduce(
      (sum, i) => sum + i.quantity * Number(i.unitPrice),
      0,
    );

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        "BON D'ENTRÉE EN STOCK",
        `Référence: ${movement.reference} | Date: ${this.formatDate(movement.movementDate)}`,
      );

      drawKeyValueBlock(doc, [
        ['Entrepôt de réception', `${movement.warehouse.code} - ${movement.warehouse.name}`],
        [
          'Fournisseur / Bon de commande',
          movement.purchaseOrder
            ? `${movement.purchaseOrder.supplier.name} (${movement.purchaseOrder.orderNumber})`
            : movement.reason ?? 'Entrée directe',
        ],
        [
          'Opérateur responsable',
          `${movement.createdBy.firstName} ${movement.createdBy.lastName}`,
        ],
        ['Observations', movement.notes ?? '-'],
      ]);

      drawPdfTable(
        doc,
        [
          { header: 'Référence', width: 85 },
          { header: 'Désignation', width: 170 },
          { header: 'Qté', width: 50, align: 'right' },
          { header: 'P.U (DZD)', width: 80, align: 'right' },
          { header: 'Total (DZD)', width: 85, align: 'right' },
          { header: 'N° Série', width: 45 },
        ],
        movement.items.map((item) => [
          item.product.reference,
          item.product.name,
          `${item.quantity} ${item.product.unit}`,
          Number(item.unitPrice).toFixed(2),
          (item.quantity * Number(item.unitPrice)).toFixed(2),
          item.serials.length > 0 ? `${item.serials.length} SN` : '-',
        ]),
      );

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Total Général: ${total.toFixed(2)} DZD`, { align: 'right' });

      drawSignatureSection(doc, [
        'Le Magasinier',
        'Contrôle / Réception',
        'Visa Responsable',
      ]);
    });
  }

  async generateBonSortie(movementId: string): Promise<Buffer> {
    const movement = await this.prisma.stockMovement.findUnique({
      where: { id: movementId },
      include: {
        warehouse: true,
        createdBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
            serials: { include: { serialNumber: true } },
          },
        },
      },
    });

    if (!movement) {
      throw new NotFoundException('Movement not found');
    }
    if (movement.type !== MovementType.EXIT) {
      throw new BadRequestException(
        'Bon de sortie can only be generated for EXIT movements',
      );
    }

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        'BON DE SORTIE / DÉCHARGE MATÉRIEL',
        `Référence: ${movement.reference} | Date: ${this.formatDate(movement.movementDate)}`,
      );

      drawKeyValueBlock(doc, [
        ['Entrepôt source', `${movement.warehouse.code} - ${movement.warehouse.name}`],
        [
          'Destination',
          `${movement.destinationType ?? ''} - ${movement.destinationName ?? '-'}`,
        ],
        ['Bénéficiaire (Décharge)', movement.recipientName ?? '-'],
        [
          'Statut approbation',
          movement.approvalStatus,
        ],
        [
          'Délivré par',
          `${movement.createdBy.firstName} ${movement.createdBy.lastName}`,
        ],
        ['Motif', movement.reason ?? '-'],
      ]);

      drawPdfTable(
        doc,
        [
          { header: 'Référence', width: 90 },
          { header: 'Désignation', width: 210 },
          { header: 'Quantité', width: 65, align: 'right' },
          { header: 'N° Série attribués', width: 150 },
        ],
        movement.items.map((item) => [
          item.product.reference,
          item.product.name,
          `${item.quantity} ${item.product.unit}`,
          item.serials.length > 0
            ? item.serials.map((s) => s.serialNumber.serialNumber).join(', ')
            : '-',
        ]),
      );

      drawSignatureSection(doc, [
        'Le Magasinier',
        'Le Bénéficiaire (Décharge)',
        'Approbation Hiérarchique',
      ]);
    });
  }

  async generateBonTransfert(transferId: string): Promise<Buffer> {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id: transferId },
      include: {
        sourceWarehouse: true,
        destinationWarehouse: true,
        initiatedBy: true,
        receivedBy: true,
        items: {
          include: {
            product: true,
            serials: { include: { serialNumber: true } },
          },
        },
      },
    });

    if (!transfer) {
      throw new NotFoundException('Transfer not found');
    }

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        'BON DE TRANSFERT INTER-DÉPÔTS',
        `Référence: ${transfer.reference} | Statut: ${transfer.status}`,
      );

      drawKeyValueBlock(doc, [
        [
          'Dépôt expéditeur',
          `${transfer.sourceWarehouse.code} - ${transfer.sourceWarehouse.name}`,
        ],
        [
          'Dépôt destinataire',
          `${transfer.destinationWarehouse.code} - ${transfer.destinationWarehouse.name}`,
        ],
        ['Date expédition', this.formatDate(transfer.sentAt)],
        [
          'Date réception',
          transfer.receivedAt ? this.formatDate(transfer.receivedAt) : 'En cours',
        ],
        [
          'Initié par',
          `${transfer.initiatedBy.firstName} ${transfer.initiatedBy.lastName}`,
        ],
        [
          'Réceptionné par',
          transfer.receivedBy
            ? `${transfer.receivedBy.firstName} ${transfer.receivedBy.lastName}`
            : '-',
        ],
      ]);

      drawPdfTable(
        doc,
        [
          { header: 'Référence', width: 90 },
          { header: 'Désignation', width: 195 },
          { header: 'Qté Expédiée', width: 70, align: 'right' },
          { header: 'Qté Reçue', width: 70, align: 'right' },
          { header: 'N° Série', width: 90 },
        ],
        transfer.items.map((item) => [
          item.product.reference,
          item.product.name,
          String(item.quantitySent),
          item.quantityReceived !== null ? String(item.quantityReceived) : '-',
          item.serials.length > 0
            ? item.serials.map((s) => s.serialNumber.serialNumber).join(', ')
            : '-',
        ]),
      );

      drawSignatureSection(doc, [
        'Dépôt Expéditeur',
        'Transporteur / Convoyeur',
        'Dépôt Destinataire',
      ]);
    });
  }

  async generateBonCommande(purchaseOrderId: string): Promise<Buffer> {
    const order = await this.prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      include: {
        supplier: true,
        warehouse: true,
        createdBy: true,
        items: { include: { product: true } },
      },
    });

    if (!order) {
      throw new NotFoundException('Purchase order not found');
    }

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        'BON DE COMMANDE FOURNISSEUR',
        `N° Commande: ${order.orderNumber} | Statut: ${order.status}`,
      );

      drawKeyValueBlock(doc, [
        ['Fournisseur', `${order.supplier.code} - ${order.supplier.name}`],
        ['Contact / Tél', order.supplier.phone ?? order.supplier.email ?? '-'],
        ['Entrepôt de livraison', `${order.warehouse.code} - ${order.warehouse.name}`],
        ['Date commande', this.formatDate(order.orderDate)],
        [
          'Date livraison prévue',
          order.expectedDate ? this.formatDate(order.expectedDate) : '-',
        ],
        [
          'Établi par',
          `${order.createdBy.firstName} ${order.createdBy.lastName}`,
        ],
      ]);

      drawPdfTable(
        doc,
        [
          { header: 'Référence', width: 85 },
          { header: 'Désignation', width: 175 },
          { header: 'Commandé', width: 60, align: 'right' },
          { header: 'Reçu', width: 50, align: 'right' },
          { header: 'P.U (DZD)', width: 70, align: 'right' },
          { header: 'Montant (DZD)', width: 75, align: 'right' },
        ],
        order.items.map((item) => [
          item.product.reference,
          item.product.name,
          String(item.quantityOrdered),
          String(item.quantityReceived),
          Number(item.unitPrice).toFixed(2),
          (item.quantityOrdered * Number(item.unitPrice)).toFixed(2),
        ]),
      );

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Total Commande: ${Number(order.totalAmount).toFixed(2)} DZD`, {
          align: 'right',
        });

      drawSignatureSection(doc, [
        'Gestionnaire des Stocks',
        'Direction Approvisionnement',
        'Cachet Fournisseur',
      ]);
    });
  }

  async generateGlobalStockReport(
    query: QueryStockGlobalReportDto,
  ): Promise<Buffer> {
    const asOfDate = query.asOfDate ? new Date(query.asOfDate) : new Date();

    const stockItems = await this.prisma.stockItem.findMany({
      where: {
        product: { archivedAt: null },
        warehouse: { archivedAt: null },
        ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      },
      include: {
        product: { include: { category: true } },
        warehouse: true,
      },
      orderBy: [{ warehouse: { name: 'asc' } }, { product: { name: 'asc' } }],
    });

    // Reconstruct historical quantities if asOfDate is in the past
    const deltaByKey = new Map<string, number>();
    if (query.asOfDate) {
      const laterMovements = await this.prisma.stockMovement.findMany({
        where: {
          movementDate: { gt: asOfDate },
          approvalStatus: {
            in: [
              MovementApprovalStatus.NOT_REQUIRED,
              MovementApprovalStatus.APPROVED,
            ],
          },
          ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
        },
        include: { items: true },
      });

      for (const mvt of laterMovements) {
        const sign = this.movementDirectionSign(mvt.type);
        if (sign === 0) continue;
        for (const item of mvt.items) {
          const key = `${mvt.warehouseId}::${item.productId}`;
          deltaByKey.set(key, (deltaByKey.get(key) ?? 0) + sign * item.quantity);
        }
      }
    }

    let totalValue = 0;
    const rows = stockItems.map((item) => {
      const key = `${item.warehouseId}::${item.productId}`;
      const qtyAtDate = Math.max(0, item.quantity - (deltaByKey.get(key) ?? 0));
      const val = qtyAtDate * Number(item.product.unitPrice);
      totalValue += val;

      return [
        item.warehouse.code,
        item.product.reference,
        item.product.name,
        String(qtyAtDate),
        Number(item.product.unitPrice).toFixed(2),
        val.toFixed(2),
      ];
    });

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        'ÉTAT GLOBAL DES STOCKS VALORISÉ',
        `Date de situation: ${this.formatDate(asOfDate)}`,
      );

      drawPdfTable(
        doc,
        [
          { header: 'Dépôt', width: 70 },
          { header: 'Référence', width: 85 },
          { header: 'Désignation', width: 165 },
          { header: 'Qté', width: 50, align: 'right' },
          { header: 'P.U (DZD)', width: 70, align: 'right' },
          { header: 'Valeur (DZD)', width: 75, align: 'right' },
        ],
        rows.length > 0 ? rows : [['-', 'Aucun article en stock', '-', '0', '0.00', '0.00']],
      );

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Valorisation Totale: ${totalValue.toFixed(2)} DZD`, {
          align: 'right',
        });

      drawSignatureSection(doc, [
        'Gestionnaire des Stocks',
        'Direction Logistique',
      ]);
    });
  }

  async generateInventoryReport(inventoryId: string): Promise<Buffer> {
    const inventory = await this.prisma.inventory.findUnique({
      where: { id: inventoryId },
      include: {
        warehouse: true,
        category: true,
        createdBy: true,
        validatedBy: true,
        items: {
          include: { product: true },
          orderBy: { product: { name: 'asc' } },
        },
      },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory not found');
    }

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        "FICHE D'INVENTAIRE ET RAPPORT D'ÉCARTS",
        `Référence: ${inventory.reference} | Type: ${inventory.type} | Statut: ${inventory.status}`,
      );

      drawKeyValueBlock(doc, [
        ['Entrepôt', `${inventory.warehouse.code} - ${inventory.warehouse.name}`],
        [
          'Catégorie',
          inventory.category ? inventory.category.name : 'Inventaire Général',
        ],
        ['Date inventaire', this.formatDate(inventory.inventoryDate)],
        [
          'Initié par',
          `${inventory.createdBy.firstName} ${inventory.createdBy.lastName}`,
        ],
        [
          'Validé par',
          inventory.validatedBy
            ? `${inventory.validatedBy.firstName} ${inventory.validatedBy.lastName}`
            : 'En attente de validation',
        ],
      ]);

      drawPdfTable(
        doc,
        [
          { header: 'Référence', width: 80 },
          { header: 'Désignation', width: 155 },
          { header: 'Théorique', width: 55, align: 'right' },
          { header: 'Physique', width: 55, align: 'right' },
          { header: 'Écart', width: 45, align: 'right' },
          { header: 'Justification', width: 125 },
        ],
        inventory.items.map((item) => [
          item.product.reference,
          item.product.name,
          String(item.theoreticalQty),
          item.physicalQty !== null ? String(item.physicalQty) : '-',
          item.discrepancy !== null ? String(item.discrepancy) : '-',
          item.justification ?? '-',
        ]),
      );

      drawSignatureSection(doc, [
        'Commission Inventaire',
        'Le Magasinier',
        'Validation Direction (ADMIN)',
      ]);
    });
  }

  async generatePeriodicMovementsReport(
    query: QueryPeriodicMovementsReportDto,
  ): Promise<Buffer> {
    const { start, end, label } = this.resolvePeriodBounds(query);

    const movements = await this.prisma.stockMovement.findMany({
      where: {
        movementDate: { gte: start, lte: end },
        approvalStatus: {
          in: [
            MovementApprovalStatus.NOT_REQUIRED,
            MovementApprovalStatus.APPROVED,
          ],
        },
        ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      },
      include: {
        warehouse: true,
        items: true,
        createdBy: true,
      },
      orderBy: { movementDate: 'asc' },
    });

    const rows = movements.map((m) => {
      const qty = m.items.reduce((s, i) => s + i.quantity, 0);
      const val = m.items.reduce(
        (s, i) => s + i.quantity * Number(i.unitPrice),
        0,
      );
      return [
        this.formatDate(m.movementDate),
        m.reference,
        m.type,
        m.warehouse.code,
        String(qty),
        val.toFixed(2),
      ];
    });

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        'RAPPORT PÉRIODIQUE DES MOUVEMENTS DE STOCK',
        `Période: ${label}`,
      );

      drawPdfTable(
        doc,
        [
          { header: 'Date', width: 70 },
          { header: 'Référence', width: 110 },
          { header: 'Type', width: 85 },
          { header: 'Dépôt', width: 70 },
          { header: 'Qté Totale', width: 70, align: 'right' },
          { header: 'Valeur (DZD)', width: 110, align: 'right' },
        ],
        rows.length > 0
          ? rows
          : [['-', 'Aucun mouvement sur la période', '-', '-', '0', '0.00']],
      );

      drawSignatureSection(doc, [
        'Gestionnaire des Stocks',
        'Direction Logistique',
      ]);
    });
  }

  async generateLowStockReport(warehouseId?: string): Promise<Buffer> {
    const alerts = await this.stockService.getAlerts(warehouseId);

    const combined = [
      ...alerts.outOfStock.map((a) => ({ ...a, statusLabel: 'RUPTURE' })),
      ...alerts.criticalThreshold.map((a) => ({
        ...a,
        statusLabel: String(a.alertLevel),
      })),
    ];

    return generatePdfBuffer((doc) => {
      drawAlgerieTelecomHeader(
        doc,
        "RAPPORT DES ARTICLES SOUS LE SEUIL D'ALERTE",
        `Date d'édition: ${this.formatDate(new Date())}`,
      );

      drawKeyValueBlock(doc, [
        ['Articles en rupture', String(alerts.outOfStockCount)],
        ['Articles sous seuil critique', String(alerts.criticalThresholdCount)],
      ]);

      drawPdfTable(
        doc,
        [
          { header: 'Référence', width: 90 },
          { header: 'Désignation', width: 185 },
          { header: 'Stock Actuel', width: 65, align: 'right' },
          { header: 'Seuil Min', width: 55, align: 'right' },
          { header: 'Sécurité', width: 55, align: 'right' },
          { header: 'Alerte', width: 65 },
        ],
        combined.length > 0
          ? combined.map((item) => [
              String(item.reference),
              String(item.name),
              String(item.totalQuantity),
              String(item.minStockThreshold),
              String(item.safetyStock),
              item.statusLabel,
            ])
          : [['-', 'Aucune alerte de stock', '0', '0', '0', 'OK']],
      );

      drawSignatureSection(doc, [
        'Gestionnaire des Stocks',
        'Service Approvisionnement',
      ]);
    });
  }

  private resolvePeriodBounds(query: QueryPeriodicMovementsReportDto) {
    if (query.periodType === 'monthly') {
      if (!query.month) {
        throw new BadRequestException(
          'month (1-12) is required for monthly report',
        );
      }
      const start = new Date(Date.UTC(query.year, query.month - 1, 1, 0, 0, 0));
      const end = new Date(
        Date.UTC(query.year, query.month, 0, 23, 59, 59, 999),
      );
      return {
        start,
        end,
        label: `Mensuel - ${String(query.month).padStart(2, '0')}/${query.year}`,
      };
    }

    if (query.periodType === 'quarterly') {
      if (!query.quarter) {
        throw new BadRequestException(
          'quarter (1-4) is required for quarterly report',
        );
      }
      const startMonth = (query.quarter - 1) * 3;
      const start = new Date(Date.UTC(query.year, startMonth, 1, 0, 0, 0));
      const end = new Date(
        Date.UTC(query.year, startMonth + 3, 0, 23, 59, 59, 999),
      );
      return {
        start,
        end,
        label: `Trimestriel - T${query.quarter} ${query.year}`,
      };
    }

    const start = new Date(Date.UTC(query.year, 0, 1, 0, 0, 0));
    const end = new Date(Date.UTC(query.year, 11, 31, 23, 59, 59, 999));
    return { start, end, label: `Annuel - ${query.year}` };
  }

  private movementDirectionSign(type: MovementType): number {
    switch (type) {
      case MovementType.ENTRY:
      case MovementType.RETURN:
      case MovementType.TRANSFER_IN:
        return 1;
      case MovementType.EXIT:
      case MovementType.DISPOSAL:
      case MovementType.DOWNGRADE:
      case MovementType.TRANSFER_OUT:
        return -1;
      default:
        return 0;
    }
  }

  private formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
