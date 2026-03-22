export type Currency = 'UAH' | 'USD' | 'EUR' | 'GBP' | 'PLN';

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  date: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  category: string;
  description: string;
}

export interface AppSettings {
  baseCurrency: Currency;
  taxRate: number;
}

export const CATEGORIES = {
  income: ['Freelance', 'Salary', 'Investments', 'Other Income'],
  expense: ['Software', 'Hardware', 'Marketing', 'Taxes', 'Living', 'Other Expense']
};
