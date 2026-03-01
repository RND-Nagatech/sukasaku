import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountType } from '../../common/types/finance.enums';

export type AccountDocument = HydratedDocument<Account>;

@Schema({ timestamps: true })
export class Account {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, enum: Object.values(AccountType) })
  type!: AccountType;

  @Prop({ default: 'IDR' })
  currency!: string;

  @Prop({ type: Number, default: 0 })
  currentBalance!: number;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop()
  institutionName?: string;

  @Prop()
  accountMask?: string;

  @Prop()
  notes?: string;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const AccountSchema = SchemaFactory.createForClass(Account);
AccountSchema.index({ userId: 1, isActive: 1 });
