import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get('summary')
  summary(@CurrentUser() user: { sub: string }, @Query('from') from?: string, @Query('to') to?: string) {
    return this.service.summary(user.sub, from, to);
  }

  @Get('cashflow-trend')
  cashflowTrend(@CurrentUser() user: { sub: string }, @Query('from') from?: string, @Query('to') to?: string) {
    return this.service.cashflowTrend(user.sub, from, to);
  }

  @Get('expense-by-category')
  expenseByCategory(@CurrentUser() user: { sub: string }, @Query('from') from?: string, @Query('to') to?: string) {
    return this.service.expenseByCategory(user.sub, from, to);
  }

  @Get('account-distribution')
  accountDistribution(@CurrentUser() user: { sub: string }) {
    return this.service.accountDistribution(user.sub);
  }

  @Get('asset-allocation')
  assetAllocation(@CurrentUser() user: { sub: string }) {
    return this.service.assetAllocation(user.sub);
  }

  @Get('net-worth-trend')
  netWorthTrend(@CurrentUser() user: { sub: string }, @Query('from') from?: string, @Query('to') to?: string) {
    return this.service.netWorthTrend(user.sub, from, to);
  }
}
