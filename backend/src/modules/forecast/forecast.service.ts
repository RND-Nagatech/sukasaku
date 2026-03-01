import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Asset, AssetDocument } from '../../database/schemas/asset.schema';
import { ForecastSnapshot, ForecastSnapshotDocument } from '../../database/schemas/forecast-snapshot.schema';
import { Transaction, TransactionDocument } from '../../database/schemas/transaction.schema';
import { TransactionType } from '../../common/types/finance.enums';

@Injectable()
export class ForecastService {
  constructor(
    @InjectModel(Transaction.name) private readonly txnModel: Model<TransactionDocument>,
    @InjectModel(Asset.name) private readonly assetModel: Model<AssetDocument>,
    @InjectModel(ForecastSnapshot.name) private readonly forecastModel: Model<ForecastSnapshotDocument>,
  ) {}

  private asUserObjectId(userId: string) {
    return new Types.ObjectId(userId);
  }

  private average(values: number[]) {
    if (!values.length) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  private trend(current: number, baseline: number): 'UP' | 'DOWN' | 'STABLE' {
    if (baseline === 0) return current > 0 ? 'UP' : 'STABLE';
    const ratio = (current - baseline) / baseline;
    if (ratio > 0.1) return 'UP';
    if (ratio < -0.1) return 'DOWN';
    return 'STABLE';
  }

  async generateForUser(userId: string) {
    const now = new Date();
    const last90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const userObjectId = this.asUserObjectId(userId);
    const txns = await this.txnModel
      .find({ userId: userObjectId, deletedAt: null, date: { $gte: last90 }, forecastExcluded: { $ne: true } })
      .sort({ date: 1 })
      .lean()
      .exec();
    const assets = await this.assetModel.find({ userId: userObjectId, deletedAt: null, isActive: true }).lean().exec();

    const incomeTxns = txns.filter((t) => t.type === TransactionType.INCOME);
    const expenseTxns = txns.filter((t) => t.type === TransactionType.EXPENSE);

    const projectedIncome = this.average(incomeTxns.map((t) => t.amount)) * 10;
    const projectedExpense = this.average(expenseTxns.map((t) => t.amount)) * 15;

    const byCategory = new Map<string, number[]>();
    for (const t of expenseTxns) {
      const key = t.categoryId?.toString();
      if (!key) continue;
      byCategory.set(key, [...(byCategory.get(key) ?? []), t.amount]);
    }

    const categoryForecasts = Array.from(byCategory.entries()).map(([categoryId, amounts]) => {
      const recent = amounts.slice(-5);
      const older = amounts.slice(0, Math.max(0, amounts.length - 5));
      const predictedAmount = this.average(recent) * 8;
      const baseline = this.average(older.length ? older : recent);
      return {
        categoryId: new Types.ObjectId(categoryId),
        predictedAmount,
        trend: this.trend(this.average(recent), baseline),
        confidenceScore: Math.min(0.95, 0.4 + amounts.length * 0.05),
      };
    });

    const assetForecasts = assets.map((asset) => {
      const projectedValuation = asset.currentValuation * 1.01;
      return {
        assetId: asset._id as Types.ObjectId,
        projectedValuation,
        trend: 'UP' as const,
        confidenceScore: 0.45,
      };
    });

    const insights: Array<{
      type: string;
      severity: 'LOW' | 'MEDIUM' | 'HIGH';
      title: string;
      message: string;
      recommendedAction: string;
    }> = [];

    const totalIncome90 = incomeTxns.reduce((s, t) => s + t.amount, 0);
    const totalExpense90 = expenseTxns.reduce((s, t) => s + t.amount, 0);
    if (totalIncome90 > 0 && totalExpense90 / totalIncome90 > 0.8) {
      insights.push({
        type: 'CASHFLOW_PRESSURE',
        severity: 'HIGH',
        title: 'Cashflow ketat',
        message: 'Pengeluaran mendekati atau melebihi 80% pemasukan historis.',
        recommendedAction: 'Kurangi kategori discretionary dan tetapkan batas mingguan.',
      });
    }

    for (const cf of categoryForecasts.slice().sort((a, b) => b.predictedAmount - a.predictedAmount).slice(0, 3)) {
      if (cf.trend === 'UP') {
        insights.push({
          type: 'CATEGORY_UPTREND',
          severity: 'MEDIUM',
          title: 'Tren kategori meningkat',
          message: `Satu kategori pengeluaran diproyeksikan meningkat dalam 30 hari ke depan.`,
          recommendedAction: 'Tinjau transaksi kategori tersebut dan buat batas anggaran bulanan.',
        });
      }
    }

    if (!insights.length) {
      insights.push({
        type: 'STABLE',
        severity: 'LOW',
        title: 'Tren keuangan relatif stabil',
        message: 'Belum ada lonjakan pengeluaran signifikan berdasarkan data historis terbaru.',
        recommendedAction: 'Lanjutkan pencatatan rutin untuk meningkatkan akurasi forecast.',
      });
    }

    const snapshot = await this.forecastModel.create({
      userId: new Types.ObjectId(userId),
      generatedAt: now,
      period: 'next-30-days',
      cashflowForecast: {
        projectedIncome,
        projectedExpense,
        projectedNet: projectedIncome - projectedExpense,
      },
      categoryForecasts,
      assetForecasts,
      insights,
      modelMeta: {
        version: 'v1',
        window: '90d',
        features: ['rolling-avg', 'trend', 'frequency'],
        lastTrainingDate: now,
      },
    });

    return snapshot.toObject();
  }

  async latest(userId: string) {
    return this.forecastModel.findOne({ userId: this.asUserObjectId(userId) }).sort({ generatedAt: -1 }).lean().exec();
  }

  async history(userId: string, limit = 10) {
    return this.forecastModel.find({ userId: this.asUserObjectId(userId) }).sort({ generatedAt: -1 }).limit(limit).lean().exec();
  }

  async explanations(userId: string) {
    const latest = await this.latest(userId);
    return latest?.insights ?? [];
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async nightlyGenerate() {
    const users = await this.txnModel.distinct('userId', { deletedAt: null });
    for (const userId of users) {
      await this.generateForUser(userId.toString());
    }
  }
}
