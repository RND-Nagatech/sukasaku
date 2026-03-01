export enum AccountType {
  BANK = 'BANK',
  EWALLET = 'EWALLET',
  CASH = 'CASH',
  OTHER = 'OTHER',
}

export enum AssetType {
  GOLD = 'GOLD',
  STOCK = 'STOCK',
  MUTUAL_FUND = 'MUTUAL_FUND',
  CRYPTO = 'CRYPTO',
  PROPERTY = 'PROPERTY',
  OTHER = 'OTHER',
}

export enum CategoryKind {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
}

export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
  TRANSFER = 'TRANSFER',
  ASSET_BUY = 'ASSET_BUY',
  ASSET_SELL = 'ASSET_SELL',
  ASSET_VALUATION_ADJUSTMENT = 'ASSET_VALUATION_ADJUSTMENT',
}

export enum TransactionStatus {
  POSTED = 'POSTED',
  VOID = 'VOID',
}
