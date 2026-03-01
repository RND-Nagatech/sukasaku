import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AssetType } from '../../common/types/finance.enums';

export type AssetDocument = HydratedDocument<Asset>;

@Schema({ timestamps: true })
export class Asset {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, enum: Object.values(AssetType) })
  type!: AssetType;

  @Prop({ type: Number })
  quantity?: number;

  @Prop()
  unit?: string;

  @Prop({ type: Number })
  costBasisTotal?: number;

  @Prop({ type: Number, required: true })
  currentValuation!: number;

  @Prop({ type: Date, required: true })
  valuationDate!: Date;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop()
  notes?: string;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const AssetSchema = SchemaFactory.createForClass(Asset);
AssetSchema.index({ userId: 1, isActive: 1 });
