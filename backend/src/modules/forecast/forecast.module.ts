import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Asset, AssetSchema } from '../../database/schemas/asset.schema';
import { ForecastSnapshot, ForecastSnapshotSchema } from '../../database/schemas/forecast-snapshot.schema';
import { Transaction, TransactionSchema } from '../../database/schemas/transaction.schema';
import { ForecastController } from './forecast.controller';
import { ForecastService } from './forecast.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Transaction.name, schema: TransactionSchema },
      { name: Asset.name, schema: AssetSchema },
      { name: ForecastSnapshot.name, schema: ForecastSnapshotSchema },
    ]),
  ],
  controllers: [ForecastController],
  providers: [ForecastService],
  exports: [ForecastService],
})
export class ForecastModule {}
