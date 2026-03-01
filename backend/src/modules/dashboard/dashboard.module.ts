import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Account, AccountSchema } from '../../database/schemas/account.schema';
import { Asset, AssetSchema } from '../../database/schemas/asset.schema';
import { ForecastSnapshot, ForecastSnapshotSchema } from '../../database/schemas/forecast-snapshot.schema';
import { Transaction, TransactionSchema } from '../../database/schemas/transaction.schema';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Account.name, schema: AccountSchema },
      { name: Asset.name, schema: AssetSchema },
      { name: Transaction.name, schema: TransactionSchema },
      { name: ForecastSnapshot.name, schema: ForecastSnapshotSchema },
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
