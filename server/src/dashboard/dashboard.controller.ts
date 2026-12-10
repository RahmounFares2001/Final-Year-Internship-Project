import { Controller, Get, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';
import { QueryDashboardDto } from './dto/query-dashboard.dto';

@ApiTags('Dashboard & KPIs')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK, Role.MAGASINIER)
  @ApiOperation({ summary: 'Get global stock KPIs and threshold alerts' })
  getOverview(
    @Query('warehouseId', new ParseUUIDPipe({ optional: true }))
    warehouseId?: string,
  ) {
    return this.dashboardService.getOverview(warehouseId);
  }

  @Get('movements-over-time')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  getMovementsOverTime(@Query() query: QueryDashboardDto) {
    return this.dashboardService.getMovementsOverTime(query);
  }

  @Get('top-consumed')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  getTopConsumedProducts(@Query() query: QueryDashboardDto) {
    return this.dashboardService.getTopConsumedProducts(query);
  }

  @Get('consumption-by-department')
  @Roles(Role.ADMIN, Role.GESTIONNAIRE_STOCK)
  getConsumptionByDepartment(@Query() query: QueryDashboardDto) {
    return this.dashboardService.getConsumptionByDepartment(query);
  }
}
