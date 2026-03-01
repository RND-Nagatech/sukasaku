import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AttachmentDocument = HydratedDocument<Attachment>;

@Schema({ timestamps: true })
export class Attachment {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  transactionId!: Types.ObjectId;

  @Prop({ required: true })
  filenameOriginal!: string;

  @Prop({ required: true })
  filenameStored!: string;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ required: true, type: Number })
  sizeBytes!: number;

  @Prop({ required: true })
  storagePath!: string;

  @Prop({ required: true })
  checksum!: string;

  @Prop({ type: Date, default: Date.now })
  uploadedAt!: Date;
}

export const AttachmentSchema = SchemaFactory.createForClass(Attachment);
AttachmentSchema.index({ userId: 1, transactionId: 1 });
