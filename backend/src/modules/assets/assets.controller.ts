import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AssetsService } from './assets.service';
import { CreateAssetDto, UpdateAssetDto, UpdateAssetValuationDto } from './dto/asset.dto';

@UseGuards(JwtAuthGuard)
@Controller('assets')
export class AssetsController {
  constructor(private readonly service: AssetsService) {}

  @Get()
  list(@CurrentUser() user: { sub: string }) {
    return this.service.list(user.sub);
  }

  @Post()
  create(@CurrentUser() user: { sub: string }, @Body() dto: CreateAssetDto) {
    return this.service.create(user.sub, dto);
  }

  @Get(':id')
  get(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.service.get(user.sub, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: { sub: string }, @Param('id') id: string, @Body() dto: UpdateAssetDto) {
    return this.service.update(user.sub, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.service.softDelete(user.sub, id);
  }

  @Post(':id/valuation')
  valuation(@CurrentUser() user: { sub: string }, @Param('id') id: string, @Body() dto: UpdateAssetValuationDto) {
    return this.service.updateValuation(user.sub, id, dto);
  }

  @Get(':id/valuation-history')
  valuationHistory(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.service.valuationHistory(user.sub, id);
  }
}
