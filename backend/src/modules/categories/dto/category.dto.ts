import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { CategoryKind } from '../../../common/types/finance.enums';

export class CreateCategoryDto {
  @IsString()
  name!: string;

  @IsEnum(CategoryKind)
  kind!: CategoryKind;

  @IsOptional()
  @IsString()
  parentCategoryId?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsNumber()
  budgetMonthly?: number;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  parentCategoryId?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsNumber()
  budgetMonthly?: number;

  @IsOptional()
  isActive?: boolean;
}
