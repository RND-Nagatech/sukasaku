import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Account, AccountSchema } from '../../database/schemas/account.schema';
import { Asset, AssetSchema } from '../../database/schemas/asset.schema';
import { Attachment, AttachmentSchema } from '../../database/schemas/attachment.schema';
import { Category, CategorySchema } from '../../database/schemas/category.schema';
import { Transaction, TransactionSchema } from '../../database/schemas/transaction.schema';
import { StorageModule } from '../storage/storage.module';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';

@Module({
  imports: [
    StorageModule,
    MongooseModule.forFeature([
      { name: Transaction.name, schema: TransactionSchema },
      { name: Account.name, schema: AccountSchema },
      { name: Asset.name, schema: AssetSchema },
      { name: Category.name, schema: CategorySchema },
      { name: Attachment.name, schema: AttachmentSchema },
    ]),
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
