import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({
    type: {
      baseCurrency: { type: String, default: 'IDR' },
      timezone: { type: String, default: 'Asia/Jakarta' },
      locale: { type: String, default: 'id-ID' },
    },
    default: {},
  })
  settings!: {
    baseCurrency: string;
    timezone: string;
    locale: string;
  };

  @Prop({
    type: {
      lastLoginAt: { type: Date },
      failedLoginCount: { type: Number, default: 0 },
      refreshTokens: [
        {
          tokenHash: { type: String, required: true },
          expiresAt: { type: Date, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
    },
    default: {},
  })
  security!: {
    lastLoginAt?: Date;
    failedLoginCount: number;
    refreshTokens: { tokenHash: string; expiresAt: Date; createdAt: Date }[];
  };
}

export const UserSchema = SchemaFactory.createForClass(User);
