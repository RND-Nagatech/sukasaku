import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { resolveDateRange } from '../../common/utils/date-range';
import { Category, CategoryDocument } from '../../database/schemas/category.schema';
import { Transaction, TransactionDocument } from '../../database/schemas/transaction.schema';
import { CategoryKind, TransactionType } from '../../common/types/finance.enums';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Transaction.name) private readonly txnModel: Model<TransactionDocument>,
  ) {}

  private asUserObjectId(userId: string) {
    return new Types.ObjectId(userId);
  }

  async list(userId: string, kind?: CategoryKind) {
    return this.categoryModel
      .find({ userId: this.asUserObjectId(userId), deletedAt: null, ...(kind ? { kind } : {}) })
      .sort({ name: 1 })
      .lean()
      .exec();
  }

  async create(userId: string, dto: CreateCategoryDto) {
    return this.categoryModel.create({
      userId: new Types.ObjectId(userId),
      ...dto,
      parentCategoryId: dto.parentCategoryId ? new Types.ObjectId(dto.parentCategoryId) : null,
      color: dto.color ?? '#2563eb',
      icon: dto.icon ?? 'circle',
      isActive: true,
      deletedAt: null,
    });
  }

  async update(userId: string, id: string, dto: UpdateCategoryDto) {
    const payload: any = { ...dto };
    if (dto.parentCategoryId !== undefined) {
      payload.parentCategoryId = dto.parentCategoryId ? new Types.ObjectId(dto.parentCategoryId) : null;
    }
    const updated = await this.categoryModel
      .findOneAndUpdate({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }, { $set: payload }, { new: true })
      .lean()
      .exec();
    if (!updated) throw new NotFoundException('Category not found');
    return updated;
  }

  async softDelete(userId: string, id: string) {
    return this.categoryModel
      .updateOne({ _id: id, userId: this.asUserObjectId(userId) }, { $set: { isActive: false, deletedAt: new Date() } })
      .exec();
  }

  async summary(userId: string, kind: CategoryKind, from?: string, to?: string) {
    const range = resolveDateRange(from, to);
    const types = kind === CategoryKind.INCOME ? [TransactionType.INCOME] : [TransactionType.EXPENSE];
    return this.txnModel.aggregate([
      { $match: { userId: new Types.ObjectId(userId), deletedAt: null, type: { $in: types }, date: { $gte: range.from, $lte: range.to } } },
      { $group: { _id: '$categoryId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      { $project: { categoryId: '$_id', total: 1, count: 1, name: '$category.name', _id: 0 } },
      { $sort: { total: -1 } },
    ]);
  }
}
