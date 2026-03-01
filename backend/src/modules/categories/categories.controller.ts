import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CategoryKind } from '../../common/types/finance.enums';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@UseGuards(JwtAuthGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  list(@CurrentUser() user: { sub: string }, @Query('kind') kind?: CategoryKind) {
    return this.service.list(user.sub, kind);
  }

  @Post()
  create(@CurrentUser() user: { sub: string }, @Body() dto: CreateCategoryDto) {
    return this.service.create(user.sub, dto);
  }

  @Get('summary')
  summary(
    @CurrentUser() user: { sub: string },
    @Query('kind') kind: CategoryKind,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.summary(user.sub, kind, from, to);
  }

  @Patch(':id')
  update(@CurrentUser() user: { sub: string }, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.service.update(user.sub, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.service.softDelete(user.sub, id);
  }

}
