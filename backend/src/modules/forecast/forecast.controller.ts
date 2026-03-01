import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ForecastService } from './forecast.service';

@UseGuards(JwtAuthGuard)
@Controller('forecast')
export class ForecastController {
  constructor(private readonly service: ForecastService) {}

  @Get('latest')
  latest(@CurrentUser() user: { sub: string }) {
    return this.service.latest(user.sub);
  }

  @Post('generate')
  generate(@CurrentUser() user: { sub: string }) {
    return this.service.generateForUser(user.sub);
  }

  @Get('history')
  history(@CurrentUser() user: { sub: string }, @Query('limit') limit?: string) {
    return this.service.history(user.sub, limit ? Number(limit) : 10);
  }

  @Get('explanations')
  explanations(@CurrentUser() user: { sub: string }) {
    return this.service.explanations(user.sub);
  }
}
