import { TransactionType } from '../src/common/types/finance.enums';
import { requiresCategory, validateTransactionSides } from '../src/modules/transactions/transaction-rules';

describe('transaction rules', () => {
  it('requires category for income and expense only', () => {
    expect(requiresCategory(TransactionType.INCOME)).toBe(true);
    expect(requiresCategory(TransactionType.EXPENSE)).toBe(true);
    expect(requiresCategory(TransactionType.TRANSFER)).toBe(false);
  });

  it('validates transfer source and destination', () => {
    expect(validateTransactionSides({ type: TransactionType.TRANSFER })).toContain('source');
    expect(
      validateTransactionSides({
        type: TransactionType.TRANSFER,
        sourceAccountId: 'a',
        destinationAccountId: 'b',
      }),
    ).toBeNull();
  });

  it('rejects dual source selection', () => {
    expect(
      validateTransactionSides({
        type: TransactionType.TRANSFER,
        sourceAccountId: 'a',
        sourceAssetId: 'x',
        destinationAccountId: 'b',
      }),
    ).toContain('satu entitas');
  });
});
