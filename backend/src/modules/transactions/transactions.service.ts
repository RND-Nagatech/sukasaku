import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { createHash } from 'crypto';
import { Account, AccountDocument } from '../../database/schemas/account.schema';
import { Asset, AssetDocument } from '../../database/schemas/asset.schema';
import { Attachment, AttachmentDocument } from '../../database/schemas/attachment.schema';
import { Category, CategoryDocument } from '../../database/schemas/category.schema';
import { Transaction, TransactionDocument } from '../../database/schemas/transaction.schema';
import {
  CategoryKind,
  TransactionStatus,
  TransactionType,
} from '../../common/types/finance.enums';
import { resolveDateRange } from '../../common/utils/date-range';
import { StorageService } from '../storage/storage.service';
import { CreateTransactionDto, TransactionQueryDto, UpdateTransactionDto } from './dto/transaction.dto';
import { requiresCategory, validateTransactionSides } from './transaction-rules';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

@Injectable()
export class TransactionsService {
  constructor(
    @InjectModel(Transaction.name) private readonly txnModel: Model<TransactionDocument>,
    @InjectModel(Account.name) private readonly accountModel: Model<AccountDocument>,
    @InjectModel(Asset.name) private readonly assetModel: Model<AssetDocument>,
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Attachment.name) private readonly attachmentModel: Model<AttachmentDocument>,
    private readonly storage: StorageService,
  ) {}

  private toObjectId(id?: string | null) {
    return id ? new Types.ObjectId(id) : null;
  }

  private asUserObjectId(userId: string) {
    return new Types.ObjectId(userId);
  }

  private async ensureCategory(userId: string, categoryId: string, kind: CategoryKind) {
    const category = await this.categoryModel
      .findOne({ _id: categoryId, userId: this.asUserObjectId(userId), deletedAt: null, kind })
      .lean()
      .exec();
    if (!category) throw new BadRequestException('Kategori tidak valid untuk tipe transaksi');
    return category;
  }

  private validateSides(dto: CreateTransactionDto) {
    const error = validateTransactionSides(dto);
    if (error) throw new BadRequestException(error);
  }

  private async applyLedgerEffect(userId: string, txn: Pick<Transaction, 'type' | 'amount' | 'fees' | 'source' | 'destination'>, sign: 1 | -1) {
    const amount = txn.amount * sign;
    const fees = (txn.fees || 0) * sign;

    const incAccount = async (id: any, delta: number) => {
      if (!id) return;
      await this.accountModel
        .updateOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }, { $inc: { currentBalance: delta } })
        .exec();
    };
    const incAssetValuation = async (id: any, delta: number) => {
      if (!id) return;
      await this.assetModel
        .updateOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }, { $inc: { currentValuation: delta } })
        .exec();
    };

    switch (txn.type) {
      case TransactionType.INCOME:
        await incAccount(txn.destination?.accountId, amount);
        break;
      case TransactionType.EXPENSE:
        await incAccount(txn.source?.accountId, -amount - fees);
        break;
      case TransactionType.TRANSFER:
        await incAccount(txn.source?.accountId, -amount - fees);
        await incAccount(txn.destination?.accountId, amount);
        // asset-to-asset/account transfers leave asset valuation manual unless explicit asset buy/sell
        break;
      case TransactionType.ASSET_BUY:
        await incAccount(txn.source?.accountId, -amount - fees);
        await incAssetValuation(txn.destination?.assetId, amount);
        break;
      case TransactionType.ASSET_SELL:
        await incAssetValuation(txn.source?.assetId, -amount);
        await incAccount(txn.destination?.accountId, amount - fees);
        break;
      case TransactionType.ASSET_VALUATION_ADJUSTMENT:
        break;
    }
  }

  async create(userId: string, dto: CreateTransactionDto) {
    this.validateSides(dto);

    if (requiresCategory(dto.type)) {
      if (!dto.categoryId) throw new BadRequestException('Kategori wajib untuk pemasukan/pengeluaran');
      await this.ensureCategory(
        userId,
        dto.categoryId,
        dto.type === TransactionType.INCOME ? CategoryKind.INCOME : CategoryKind.EXPENSE,
      );
    }

    const txn = await this.txnModel.create({
      userId: new Types.ObjectId(userId),
      type: dto.type,
      date: new Date(dto.date),
      amount: dto.amount,
      description: dto.description ?? '',
      categoryId: this.toObjectId(dto.categoryId),
      source: { accountId: this.toObjectId(dto.sourceAccountId), assetId: this.toObjectId(dto.sourceAssetId) },
      destination: { accountId: this.toObjectId(dto.destinationAccountId), assetId: this.toObjectId(dto.destinationAssetId) },
      fees: dto.fees ?? 0,
      tags: dto.tags ?? [],
      attachments: [],
      createdBy: new Types.ObjectId(userId),
      status: TransactionStatus.POSTED,
      forecastExcluded: dto.forecastExcluded ?? false,
      deletedAt: null,
    });

    await this.applyLedgerEffect(userId, txn, 1);
    return txn.toObject();
  }

  async list(userId: string, query: TransactionQueryDto) {
    const filter: any = { userId: this.asUserObjectId(userId), deletedAt: null };
    if (query.from || query.to) {
      const range = resolveDateRange(query.from, query.to);
      filter.date = { $gte: range.from, $lte: range.to };
    }
    if (query.type) filter.type = query.type;
    if (query.categoryId) filter.categoryId = query.categoryId;
    if (query.accountId) {
      filter.$or = [{ 'source.accountId': query.accountId }, { 'destination.accountId': query.accountId }];
    }
    if (query.assetId) {
      filter.$or = [...(filter.$or ?? []), { 'source.assetId': query.assetId }, { 'destination.assetId': query.assetId }];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [items, total] = await Promise.all([
      this.txnModel.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean().exec(),
      this.txnModel.countDocuments(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async get(userId: string, id: string) {
    const txn = await this.txnModel.findOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }).lean().exec();
    if (!txn) throw new NotFoundException('Transaction not found');
    return txn;
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    const txn = await this.txnModel.findOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }).exec();
    if (!txn) throw new NotFoundException('Transaction not found');
    if (dto.categoryId && [TransactionType.INCOME, TransactionType.EXPENSE].includes(txn.type)) {
      await this.ensureCategory(
        userId,
        dto.categoryId,
        txn.type === TransactionType.INCOME ? CategoryKind.INCOME : CategoryKind.EXPENSE,
      );
      txn.categoryId = new Types.ObjectId(dto.categoryId);
    }
    if (dto.description !== undefined) txn.description = dto.description;
    if (dto.tags !== undefined) txn.tags = dto.tags;
    if (dto.forecastExcluded !== undefined) txn.forecastExcluded = dto.forecastExcluded;
    await txn.save();
    return txn.toObject();
  }

  async remove(userId: string, id: string) {
    const txn = await this.txnModel.findOne({ _id: id, userId: this.asUserObjectId(userId), deletedAt: null }).exec();
    if (!txn) throw new NotFoundException('Transaction not found');
    if (txn.status !== TransactionStatus.VOID) {
      await this.applyLedgerEffect(userId, txn, -1);
      txn.status = TransactionStatus.VOID;
      txn.deletedAt = new Date();
      await txn.save();
    }
    return { success: true };
  }

  async addAttachment(userId: string, transactionId: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('File wajib');
    if (!ALLOWED_MIME.has(file.mimetype)) throw new BadRequestException('Tipe file tidak didukung');
    if (file.size > MAX_FILE_BYTES) throw new BadRequestException('Ukuran file terlalu besar');

    const txn = await this.txnModel.findOne({ _id: transactionId, userId: this.asUserObjectId(userId), deletedAt: null }).exec();
    if (!txn) throw new NotFoundException('Transaction not found');

    const saved = await this.storage.saveFile(file);
    const attachment = await this.attachmentModel.create({
      userId: new Types.ObjectId(userId),
      transactionId: txn._id,
      filenameOriginal: file.originalname,
      filenameStored: saved.filenameStored,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storagePath: saved.storagePath,
      checksum: saved.checksum,
      uploadedAt: new Date(),
    });

    txn.attachments.push({
      attachmentId: attachment._id,
      filenameOriginal: attachment.filenameOriginal,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
    } as any);
    await txn.save();

    return attachment.toObject();
  }

  async removeAttachment(userId: string, transactionId: string, attachmentId: string) {
    const txn = await this.txnModel.findOne({ _id: transactionId, userId: this.asUserObjectId(userId), deletedAt: null }).exec();
    if (!txn) throw new NotFoundException('Transaction not found');

    const attachment = await this.attachmentModel
      .findOne({ _id: attachmentId, transactionId, userId: this.asUserObjectId(userId) })
      .exec();
    if (!attachment) throw new NotFoundException('Attachment not found');

    await this.storage.deleteFile(attachment.storagePath);
    await this.attachmentModel.deleteOne({ _id: attachmentId }).exec();
    txn.attachments = txn.attachments.filter((a: any) => a.attachmentId?.toString() !== attachmentId) as any;
    await txn.save();
    return { success: true };
  }

  async readAttachment(userId: string, transactionId: string, attachmentId: string) {
    const attachment = await this.attachmentModel
      .findOne({ _id: attachmentId, transactionId, userId: this.asUserObjectId(userId) })
      .lean()
      .exec();
    if (!attachment) throw new NotFoundException('Attachment not found');
    const buffer = await this.storage.readFile(attachment.storagePath);
    return { attachment, buffer };
  }
}
