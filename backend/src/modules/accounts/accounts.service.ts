import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Account, AccountDocument } from '../../database/schemas/account.schema';
import { CreateAccountDto, UpdateAccountDto } from './dto/account.dto';

@Injectable()
export class AccountsService {
  constructor(@InjectModel(Account.name) private readonly accountModel: Model<AccountDocument>) {}

  private asUserObjectId(userId: string) {
    return new Types.ObjectId(userId);
  }

  async list(userId: string) {
    return this.accountModel
      .find({ userId: this.asUserObjectId(userId), deletedAt: null })
      .sort({ isActive: -1, name: 1 })
      .lean()
      .exec();
  }

  async create(userId: string, dto: CreateAccountDto) {
    return this.accountModel.create({
      userId: new Types.ObjectId(userId),
      name: dto.name,
      type: dto.type,
      currency: 'IDR',
      currentBalance: dto.initialBalance ?? 0,
      institutionName: dto.institutionName,
      accountMask: dto.accountMask,
      notes: dto.notes,
      isActive: true,
      deletedAt: null,
    });
  }

  async get(userId: string, id: string) {
    const account = await this.accountModel
      .findOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null })
      .lean()
      .exec();
    if (!account) throw new NotFoundException('Account not found');
    return account;
  }

  async update(userId: string, id: string, dto: UpdateAccountDto) {
    const updated = await this.accountModel
      .findOneAndUpdate({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }, { $set: dto }, { new: true })
      .lean()
      .exec();
    if (!updated) throw new NotFoundException('Account not found');
    return updated;
  }

  async softDelete(userId: string, id: string) {
    await this.update(userId, id, { isActive: false });
    return this.accountModel
      .updateOne({ _id: id, userId: this.asUserObjectId(userId) }, { $set: { deletedAt: new Date() } })
      .exec();
  }

  async adjustBalance(userId: string, id: string, delta: number) {
    if (!id) return;
    await this.accountModel
      .updateOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }, { $inc: { currentBalance: delta } })
      .exec();
  }

  async balanceHistory(userId: string, id: string) {
    const account = await this.get(userId, id);
    return { accountId: id, currentBalance: account.currentBalance, points: [] };
  }
}
