import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ForecastSnapshotDocument = HydratedDocument<ForecastSnapshot>;

class InsightItem {
  @Prop({ required: true })
  type!: string;

  @Prop({ required: true })
  severity!: 'LOW' | 'MEDIUM' | 'HIGH';

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  message!: string;

  @Prop({ required: true })
  recommendedAction!: string;
}

@Schema({ timestamps: true })
export class ForecastSnapshot {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Date, default: Date.now, index: true })
  generatedAt!: Date;

  @Prop({ default: 'next-30-days' })
  period!: string;

  @Prop({
    type: {
      projectedIncome: { type: Number, default: 0 },
      projectedExpense: { type: Number, default: 0 },
      projectedNet: { type: Number, default: 0 },
    },
    default: {},
  })
  cashflowForecast!: {
    projectedIncome: number;
    projectedExpense: number;
    projectedNet: number;
  };

  @Prop({
    type: [
      {
        categoryId: { type: Types.ObjectId, required: true },
        predictedAmount: { type: Number, required: true },
        trend: { type: String, enum: ['UP', 'DOWN', 'STABLE'], required: true },
        confidenceScore: { type: Number, required: true },
      },
    ],
    default: [],
  })
  categoryForecasts!: Array<{
    categoryId: Types.ObjectId;
    predictedAmount: number;
    trend: 'UP' | 'DOWN' | 'STABLE';
    confidenceScore: number;
  }>;

  @Prop({
    type: [
      {
        assetId: { type: Types.ObjectId, required: true },
        projectedValuation: { type: Number, required: true },
        trend: { type: String, enum: ['UP', 'DOWN', 'STABLE'], required: true },
        confidenceScore: { type: Number, required: true },
      },
    ],
    default: [],
  })
  assetForecasts!: Array<{
    assetId: Types.ObjectId;
    projectedValuation: number;
    trend: 'UP' | 'DOWN' | 'STABLE';
    confidenceScore: number;
  }>;

  @Prop({ type: [InsightItem], default: [] })
  insights!: InsightItem[];

  @Prop({
    type: {
      version: { type: String, default: 'v1' },
      window: { type: String, default: '90d' },
      features: { type: [String], default: [] },
      lastTrainingDate: { type: Date, default: Date.now },
    },
    default: {},
  })
  modelMeta!: {
    version: string;
    window: string;
    features: string[];
    lastTrainingDate: Date;
  };
}

export const ForecastSnapshotSchema = SchemaFactory.createForClass(ForecastSnapshot);
ForecastSnapshotSchema.index({ userId: 1, generatedAt: -1 });
