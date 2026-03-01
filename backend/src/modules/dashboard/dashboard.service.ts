import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { resolveDateRange } from '../../common/utils/date-range';
import { TransactionType } from '../../common/types/finance.enums';
import { Account, AccountDocument } from '../../database/schemas/account.schema';
import { Asset, AssetDocument } from '../../database/schemas/asset.schema';
import { Transaction, TransactionDocument } from '../../database/schemas/transaction.schema';
import { ForecastSnapshot, ForecastSnapshotDocument } from '../../database/schemas/forecast-snapshot.schema';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Account.name) private readonly accountModel: Model<AccountDocument>,
    @InjectModel(Asset.name) private readonly assetModel: Model<AssetDocument>,
    @InjectModel(Transaction.name) private readonly txnModel: Model<TransactionDocument>,
    @InjectModel(ForecastSnapshot.name) private readonly forecastModel: Model<ForecastSnapshotDocument>,
  ) {}

  private asUserObjectId(userId: string) {
    return new Types.ObjectId(userId);
  }

  async summary(userId: string, from?: string, to?: string) {
    const range = resolveDateRange(from, to);
    const userObjectId = this.asUserObjectId(userId);
    const [accounts, assets, txAgg, forecast] = await Promise.all([
      this.accountModel.find({ userId: userObjectId, deletedAt: null, isActive: true }).lean().exec(),
      this.assetModel.find({ userId: userObjectId, deletedAt: null, isActive: true }).lean().exec(),
      this.txnModel.aggregate([
        { $match: { userId: userObjectId, deletedAt: null, date: { $gte: range.from, $lte: range.to } } },
        {
          $group: {
            _id: null,
            income: { $sum: { $cond: [{ $eq: ['$type', TransactionType.INCOME] }, '$amount', 0] } },
            expense: { $sum: { $cond: [{ $eq: ['$type', TransactionType.EXPENSE] }, '$amount', 0] } },
          },
        },
      ]),
      this.forecastModel.findOne({ userId: userObjectId }).sort({ generatedAt: -1 }).lean().exec(),
    ]);

    const liquidTotal = accounts.reduce((sum, a) => sum + (a.currentBalance ?? 0), 0);
    const assetTotal = assets.reduce((sum, a) => sum + (a.currentValuation ?? 0), 0);
    const income = txAgg[0]?.income ?? 0;
    const expense = txAgg[0]?.expense ?? 0;

    return {
      kpi: {
        liquidTotal,
        assetTotal,
        netWorth: liquidTotal + assetTotal,
        income,
        expense,
        surplus: income - expense,
      },
      forecast,
    };
  }

  async cashflowTrend(userId: string, from?: string, to?: string) {
    const range = resolveDateRange(from, to);
    const userObjectId = this.asUserObjectId(userId);
    return this.txnModel.aggregate([
      { $match: { userId: userObjectId, deletedAt: null, date: { $gte: range.from, $lte: range.to } } },
      {
        $project: {
          day: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          type: 1,
          amount: 1,
        },
      },
      {
        $group: {
          _id: '$day',
          income: { $sum: { $cond: [{ $eq: ['$type', TransactionType.INCOME] }, '$amount', 0] } },
          expense: { $sum: { $cond: [{ $eq: ['$type', TransactionType.EXPENSE] }, '$amount', 0] } },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', income: 1, expense: 1, net: { $subtract: ['$income', '$expense'] } } },
    ]);
  }

  async expenseByCategory(userId: string, from?: string, to?: string) {
    const range = resolveDateRange(from, to);
    const userObjectId = this.asUserObjectId(userId);
    return this.txnModel.aggregate([
      { $match: { userId: userObjectId, deletedAt: null, type: TransactionType.EXPENSE, date: { $gte: range.from, $lte: range.to } } },
      { $group: { _id: '$categoryId', total: { $sum: '$amount' } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, categoryId: '$_id', name: '$category.name', color: '$category.color', total: 1 } },
      { $sort: { total: -1 } },
    ]);
  }

  async accountDistribution(userId: string) {
    const items = await this.accountModel.find({ userId: this.asUserObjectId(userId), deletedAt: null, isActive: true }).lean().exec();
    return items.map((x) => ({ id: x._id, name: x.name, type: x.type, value: x.currentBalance ?? 0 }));
  }

  async assetAllocation(userId: string) {
    const items = await this.assetModel.find({ userId: this.asUserObjectId(userId), deletedAt: null, isActive: true }).lean().exec();
    return items.map((x) => ({ id: x._id, name: x.name, type: x.type, value: x.currentValuation ?? 0 }));
  }

  async netWorthTrend(userId: string, from?: string, to?: string) {
    const cashflow = await this.cashflowTrend(userId, from, to);
    let rolling = 0;
    return cashflow.map((p) => {
      rolling += p.net;
      return { date: p.date, cashflowNet: p.net, cumulativeNet: rolling };
    });
  }
}
