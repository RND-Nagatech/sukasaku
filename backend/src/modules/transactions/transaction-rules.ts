import { TransactionType } from '../../common/types/finance.enums';

export type TransactionInputSides = {
  type: TransactionType;
  categoryId?: string;
  sourceAccountId?: string;
  sourceAssetId?: string;
  destinationAccountId?: string;
  destinationAssetId?: string;
};

export function requiresCategory(type: TransactionType) {
  return type === TransactionType.INCOME || type === TransactionType.EXPENSE;
}

export function validateTransactionSides(input: TransactionInputSides): string | null {
  const sourceCount = Number(Boolean(input.sourceAccountId)) + Number(Boolean(input.sourceAssetId));
  const destCount = Number(Boolean(input.destinationAccountId)) + Number(Boolean(input.destinationAssetId));
  if (sourceCount > 1 || destCount > 1) return 'Source/destination harus memilih satu entitas saja';

  switch (input.type) {
    case TransactionType.INCOME:
      return input.destinationAccountId ? null : 'Income harus punya destination account';
    case TransactionType.EXPENSE:
      return input.sourceAccountId ? null : 'Expense harus punya source account';
    case TransactionType.TRANSFER:
      if (!input.sourceAccountId && !input.sourceAssetId) return 'Transfer harus punya source';
      if (!input.destinationAccountId && !input.destinationAssetId) return 'Transfer harus punya destination';
      return null;
    case TransactionType.ASSET_BUY:
      return input.sourceAccountId && input.destinationAssetId ? null : 'Asset buy harus account -> asset';
    case TransactionType.ASSET_SELL:
      return input.sourceAssetId && input.destinationAccountId ? null : 'Asset sell harus asset -> account';
    case TransactionType.ASSET_VALUATION_ADJUSTMENT:
      return input.sourceAssetId ? null : 'Valuation adjustment harus target asset';
    default:
      return null;
  }
}
