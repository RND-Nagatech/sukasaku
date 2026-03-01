import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Asset, AssetDocument } from '../../database/schemas/asset.schema';
import { Transaction, TransactionDocument } from '../../database/schemas/transaction.schema';
import { TransactionType } from '../../common/types/finance.enums';
import { CreateAssetDto, UpdateAssetDto, UpdateAssetValuationDto } from './dto/asset.dto';

@Injectable()
export class AssetsService {
  constructor(
    @InjectModel(Asset.name) private readonly assetModel: Model<AssetDocument>,
    @InjectModel(Transaction.name) private readonly txnModel: Model<TransactionDocument>,
  ) {}

  private asUserObjectId(userId: string) {
    return new Types.ObjectId(userId);
  }

  async list(userId: string) {
    return this.assetModel
      .find({ userId: this.asUserObjectId(userId), deletedAt: null })
      .sort({ isActive: -1, name: 1 })
      .lean()
      .exec();
  }

  async create(userId: string, dto: CreateAssetDto) {
    return this.assetModel.create({
      userId: new Types.ObjectId(userId),
      ...dto,
      valuationDate: new Date(dto.valuationDate),
      isActive: true,
      deletedAt: null,
    });
  }

  async get(userId: string, id: string) {
    const asset = await this.assetModel
      .findOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null })
      .lean()
      .exec();
    if (!asset) throw new NotFoundException('Asset not found');
    return asset;
  }

  async update(userId: string, id: string, dto: UpdateAssetDto) {
    const updated = await this.assetModel
      .findOneAndUpdate({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }, { $set: dto }, { new: true })
      .lean()
      .exec();
    if (!updated) throw new NotFoundException('Asset not found');
    return updated;
  }

  async softDelete(userId: string, id: string) {
    return this.assetModel
      .updateOne({ _id: id, userId: this.asUserObjectId(userId) }, { $set: { isActive: false, deletedAt: new Date() } })
      .exec();
  }

  async updateValuation(userId: string, id: string, dto: UpdateAssetValuationDto) {
    const asset = await this.assetModel
      .findOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null })
      .exec();
    if (!asset) throw new NotFoundException('Asset not found');

    const previous = asset.currentValuation;
    asset.currentValuation = dto.currentValuation;
    asset.valuationDate = new Date(dto.valuationDate);
    await asset.save();

    const delta = dto.currentValuation - previous;
    await this.txnModel.create({
      userId: new Types.ObjectId(userId),
      type: TransactionType.ASSET_VALUATION_ADJUSTMENT,
      date: new Date(dto.valuationDate),
      amount: Math.abs(delta),
      description: dto.description ?? `Valuation adjustment for ${asset.name}`,
      categoryId: null,
      source: { assetId: asset._id },
      destination: { assetId: asset._id },
      fees: 0,
      tags: ['valuation-adjustment'],
      attachments: [],
      createdBy: new Types.ObjectId(userId),
      forecastExcluded: false,
    });

    return asset.toObject();
  }

  async valuationHistory(userId: string, id: string) {
    const asset = await this.get(userId, id);
    const adjustments = await this.txnModel
      .find({ userId: this.asUserObjectId(userId), type: TransactionType.ASSET_VALUATION_ADJUSTMENT, 'source.assetId': id })
      .sort({ date: 1 })
      .lean()
      .exec();
    return { asset, adjustments };
  }
}
