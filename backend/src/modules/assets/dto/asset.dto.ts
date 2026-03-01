import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { AssetType } from '../../../common/types/finance.enums';

export class CreateAssetDto {
  @IsString()
  name!: string;

  @IsEnum(AssetType)
  type!: AssetType;

  @IsOptional()
  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsNumber()
  costBasisTotal?: number;

  @IsNumber()
  @Min(0)
  currentValuation!: number;

  @IsDateString()
  valuationDate!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateAssetDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEnum(AssetType)
  type?: AssetType;

  @IsOptional()
  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsNumber()
  costBasisTotal?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  isActive?: boolean;
}

export class UpdateAssetValuationDto {
  @IsNumber()
  @Min(0)
  currentValuation!: number;

  @IsDateString()
  valuationDate!: string;

  @IsOptional()
  @IsString()
  description?: string;
}
