import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { TransactionStatus, TransactionType } from '../../common/types/finance.enums';

export type TransactionDocument = HydratedDocument<Transaction>;

class TransactionSide {
  @Prop({ type: Types.ObjectId, default: null })
  accountId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, default: null })
  assetId?: Types.ObjectId | null;
}

class AttachmentRef {
  @Prop({ type: Types.ObjectId, required: true })
  attachmentId!: Types.ObjectId;

  @Prop({ required: true })
  filenameOriginal!: string;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ type: Number, required: true })
  sizeBytes!: number;
}

@Schema({ timestamps: true })
export class Transaction {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, enum: Object.values(TransactionType), index: true })
  type!: TransactionType;

  @Prop({ required: true, type: Date, index: true })
  date!: Date;

  @Prop({ required: true, type: Number, min: 0 })
  amount!: number;

  @Prop({ trim: true, default: '' })
  description!: string;

  @Prop({ type: Types.ObjectId, default: null, index: true })
  categoryId?: Types.ObjectId | null;

  @Prop({ type: TransactionSide, default: {} })
  source!: TransactionSide;

  @Prop({ type: TransactionSide, default: {} })
  destination!: TransactionSide;

  @Prop({ type: Number, default: 0 })
  fees!: number;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: [AttachmentRef], default: [] })
  attachments!: AttachmentRef[];

  @Prop({ type: Types.ObjectId, required: true })
  createdBy!: Types.ObjectId;

  @Prop({ enum: Object.values(TransactionStatus), default: TransactionStatus.POSTED })
  status!: TransactionStatus;

  @Prop({ default: false })
  forecastExcluded!: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const TransactionSchema = SchemaFactory.createForClass(Transaction);
TransactionSchema.index({ userId: 1, date: -1 });
TransactionSchema.index({ userId: 1, type: 1, date: -1 });
TransactionSchema.index({ userId: 1, categoryId: 1, date: -1 });
TransactionSchema.index({ userId: 1, 'source.accountId': 1, date: -1 });
TransactionSchema.index({ userId: 1, 'destination.accountId': 1, date: -1 });
