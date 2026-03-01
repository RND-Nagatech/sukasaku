import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../../database/schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  async create(data: Pick<User, 'email' | 'passwordHash' | 'fullName'>) {
    return this.userModel.create({
      ...data,
      settings: { baseCurrency: 'IDR', timezone: 'Asia/Jakarta', locale: 'id-ID' },
      security: { failedLoginCount: 0, refreshTokens: [] },
    });
  }

  async findByEmail(email: string) {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findById(id: string | Types.ObjectId) {
    const user = await this.userModel.findById(id).exec();
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async pushRefreshToken(userId: string, tokenHash: string, expiresAt: Date) {
    await this.userModel.updateOne(
      { _id: userId },
      {
        $push: { 'security.refreshTokens': { tokenHash, expiresAt, createdAt: new Date() } },
        $set: { 'security.lastLoginAt': new Date() },
      },
    );
  }

  async replaceRefreshToken(userId: string, oldHash: string, newHash: string, expiresAt: Date) {
    const user = await this.findById(userId);
    const tokens = (user.security?.refreshTokens ?? []).filter((t) => t.tokenHash !== oldHash && t.expiresAt > new Date());
    tokens.push({ tokenHash: newHash, expiresAt, createdAt: new Date() });
    await this.userModel.updateOne({ _id: userId }, { $set: { 'security.refreshTokens': tokens } });
  }

  async hasRefreshToken(userId: string, tokenHash: string) {
    const user = await this.findById(userId);
    return (user.security?.refreshTokens ?? []).some((t) => t.tokenHash === tokenHash && t.expiresAt > new Date());
  }

  async revokeRefreshToken(userId: string, tokenHash: string) {
    await this.userModel.updateOne({ _id: userId }, { $pull: { 'security.refreshTokens': { tokenHash } } });
  }
}
