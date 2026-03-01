import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CategoryKind } from '../../common/types/finance.enums';

export type CategoryDocument = HydratedDocument<Category>;

@Schema({ timestamps: true })
export class Category {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, enum: Object.values(CategoryKind) })
  kind!: CategoryKind;

  @Prop({ type: Types.ObjectId, default: null })
  parentCategoryId?: Types.ObjectId | null;

  @Prop({ default: '#2563eb' })
  color!: string;

  @Prop({ default: 'circle' })
  icon!: string;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ type: Number })
  budgetMonthly?: number;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ userId: 1, kind: 1, isActive: 1 });
