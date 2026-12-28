import type {
  FinancialStatements,
  JournalLine,
  StatementLine,
  TrialBalanceRow,
} from "./types";

export type AccountCategory = TrialBalanceRow["category"];

export type ChartAccount = {
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: "debit" | "credit";
  statement: "profit_and_loss" | "balance_sheet" | "both";
};

/**
 * A compact chart of accounts used by the journal and statement builder.
 * Account names are stable keys; amounts are aggregated by account for the
 * trial balance and then classified into the primary statements.
 */
export const CHART_OF_ACCOUNTS: ChartAccount[] = [
  { code: "1000", name: "Cash and cash equivalents", category: "current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "1100", name: "Accounts receivable", category: "current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "1200", name: "Inventory", category: "current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "1300", name: "Prepayments", category: "current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "1600", name: "Property, plant and equipment", category: "non_current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "1650", name: "Investment property", category: "non_current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "1700", name: "Intangible assets", category: "non_current_asset", normalBalance: "debit", statement: "balance_sheet" },
  { code: "2000", name: "Accounts payable", category: "current_liability", normalBalance: "credit", statement: "balance_sheet" },
  { code: "2100", name: "Accrued expenses", category: "current_liability", normalBalance: "credit", statement: "balance_sheet" },
  { code: "2200", name: "GST payable", category: "current_liability", normalBalance: "credit", statement: "balance_sheet" },
  { code: "2300", name: "Shareholder loans", category: "current_liability", normalBalance: "credit", statement: "balance_sheet" },
  { code: "2500", name: "Bank loan", category: "non_current_liability", normalBalance: "credit", statement: "balance_sheet" },
  { code: "3000", name: "Share capital", category: "equity", normalBalance: "credit", statement: "balance_sheet" },
  { code: "3100", name: "Retained earnings brought forward", category: "equity", normalBalance: "credit", statement: "balance_sheet" },
  { code: "3200", name: "Dividends declared", category: "equity", normalBalance: "debit", statement: "balance_sheet" },
  { code: "4000", name: "Rental and operating revenue", category: "income", normalBalance: "credit", statement: "profit_and_loss" },
  { code: "4100", name: "Other income", category: "income", normalBalance: "credit", statement: "profit_and_loss" },
  { code: "5000", name: "Cost of goods sold", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5100", name: "Rates and insurance", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5200", name: "Repairs and maintenance", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5300", name: "Depreciation", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5400", name: "Interest expense", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5500", name: "Professional fees", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5600", name: "Tax expense", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
  { code: "5700", name: "Other operating expenses", category: "expense", normalBalance: "debit", statement: "profit_and_loss" },
];

export const ACCOUNT_NAMES = CHART_OF_ACCOUNTS.map((a) => a.name);

export function findAccount(name: string): ChartAccount | undefined {
  return CHART_OF_ACCOUNTS.find((a) => a.name === name);
}

export function categoryLabel(category: AccountCategory): string {
  return {
    current_asset: "Current asset",
    non_current_asset: "Non-current asset",
    current_liability: "Current liability",
    non_current_liability: "Non-current liability",
    equity: "Equity",
    income: "Income",
    expense: "Expense",
    other: "Other",
  }[category];
}

export type JournalValidation = {
  errors: string[];
  totalDebits: number;
  totalCredits: number;
  balanced: boolean;
  lineCount: number;
};

export function validateJournal(lines: JournalLine[]): JournalValidation {
  const errors: string[] = [];
  let totalDebits = 0;
  let totalCredits = 0;
  let lineCount = 0;
  for (const line of lines) {
    if (!line.account || !findAccount(line.account)) {
      errors.push(`Line ${line.narration || line.id}: account must be selected from the chart of accounts.`);
      continue;
    }
    const debit = Number.isFinite(line.debit) ? Math.abs(line.debit) : 0;
    const credit = Number.isFinite(line.credit) ? Math.abs(line.credit) : 0;
    if (debit === 0 && credit === 0) {
      errors.push(`Line ${line.narration || line.id}: enter a debit or a credit amount.`);
      continue;
    }
    if (debit > 0 && credit > 0) {
      errors.push(`Line ${line.narration || line.id}: a journal line takes either a debit or a credit, not both.`);
    }
    totalDebits += debit;
    totalCredits += credit;
    lineCount += 1;
  }
  const balanced = lineCount > 0 && Math.abs(totalDebits - totalCredits) < 0.005;
  if (lineCount > 0 && !balanced) {
    errors.push(
      `Journal is not balanced: debits ${totalDebits.toFixed(2)} vs credits ${totalCredits.toFixed(2)}. Difference ${(totalDebits - totalCredits).toFixed(2)}.`,
    );
  }
  // Grouped by account, check that aggregating keeps balance (always true algebraically, but useful to report).
  return { errors, totalDebits, totalCredits, balanced, lineCount };
}

export function buildTrialBalance(lines: JournalLine[]): TrialBalanceRow[] {
  const map = new Map<string, TrialBalanceRow>();
  for (const line of lines) {
    if (!findAccount(line.account)) continue;
    const existing = map.get(line.account) ?? {
      id: line.account,
      account: line.account,
      category: findAccount(line.account)?.category ?? "other",
      debit: 0,
      credit: 0,
    };
    existing.debit += Number.isFinite(line.debit) ? Math.abs(line.debit) : 0;
    existing.credit += Number.isFinite(line.credit) ? Math.abs(line.credit) : 0;
    map.set(line.account, existing);
  }
  return Array.from(map.values()).map((row) => {
    const net = row.debit - row.credit;
    return {
      ...row,
      debit: net > 0 ? net : 0,
      credit: net < 0 ? -net : 0,
    };
  });
}

export function buildFinancialStatements(lines: JournalLine[]): FinancialStatements {
  const trialBalance = buildTrialBalance(lines);
  const trialBalanceDebits = trialBalance.reduce((sum, r) => sum + r.debit, 0);
  const trialBalanceCredits = trialBalance.reduce((sum, r) => sum + r.credit, 0);

  const incomeLines: StatementLine[] = [];
  const expenseLines: StatementLine[] = [];
  const currentAssets: StatementLine[] = [];
  const nonCurrentAssets: StatementLine[] = [];
  const currentLiabilities: StatementLine[] = [];
  const nonCurrentLiabilities: StatementLine[] = [];
  const equity: StatementLine[] = [];

  let totalIncome = 0;
  let totalExpenses = 0;
  let totalCurrentAssets = 0;
  let totalNonCurrentAssets = 0;
  let totalCurrentLiabilities = 0;
  let totalNonCurrentLiabilities = 0;
  let accountEquity = 0;

  for (const row of trialBalance) {
    const net = row.debit - row.credit;
    if (row.category === "income") {
      const amount = -net;
      if (amount !== 0) {
        incomeLines.push({ label: row.account, amount });
        totalIncome += amount;
      }
    } else if (row.category === "expense") {
      const amount = net;
      if (amount !== 0) {
        expenseLines.push({ label: row.account, amount });
        totalExpenses += amount;
      }
    } else if (row.category === "current_asset") {
      if (net !== 0) {
        currentAssets.push({ label: row.account, amount: net });
        totalCurrentAssets += net;
      }
    } else if (row.category === "non_current_asset") {
      if (net !== 0) {
        nonCurrentAssets.push({ label: row.account, amount: net });
        totalNonCurrentAssets += net;
      }
    } else if (row.category === "current_liability") {
      const amount = -net;
      if (amount !== 0) {
        currentLiabilities.push({ label: row.account, amount });
        totalCurrentLiabilities += amount;
      }
    } else if (row.category === "non_current_liability") {
      const amount = -net;
      if (amount !== 0) {
        nonCurrentLiabilities.push({ label: row.account, amount });
        totalNonCurrentLiabilities += amount;
      }
    } else if (row.category === "equity") {
      const amount = -net;
      if (amount !== 0) {
        equity.push({ label: row.account, amount });
        accountEquity += amount;
      }
    }
  }

  incomeLines.sort((a, b) => a.label.localeCompare(b.label));
  expenseLines.sort((a, b) => a.label.localeCompare(b.label));
  currentAssets.sort((a, b) => a.label.localeCompare(b.label));
  nonCurrentAssets.sort((a, b) => a.label.localeCompare(b.label));
  currentLiabilities.sort((a, b) => a.label.localeCompare(b.label));
  nonCurrentLiabilities.sort((a, b) => a.label.localeCompare(b.label));

  const netProfit = totalIncome - totalExpenses;
  if (Math.abs(netProfit) > 0.00001) {
    equity.push({
      label: "Current period profit / (loss)",
      amount: netProfit,
      note: "Closed from income and expense accounts for presentation",
    });
  }
  const totalEquity = accountEquity + netProfit;
  const totalAssets = totalCurrentAssets + totalNonCurrentAssets;
  const totalLiabilities = totalCurrentLiabilities + totalNonCurrentLiabilities;
  const totalEquityAndLiabilities = totalEquity + totalLiabilities;
  const difference = totalAssets - totalEquityAndLiabilities;
  const balanced = Math.abs(difference) < 0.01;
  const trialBalanceBalanced = Math.abs(trialBalanceDebits - trialBalanceCredits) < 0.005;

  const findings: string[] = [];
  if (trialBalance.length === 0) {
    findings.push("No journal lines have been entered, so no statements can be produced.");
  } else if (!trialBalanceBalanced) {
    findings.push("The trial balance does not balance. The statements are presented for diagnosis only until the journal is corrected.");
  }
  if (trialBalance.length > 0 && trialBalanceBalanced && !balanced) {
    findings.push("The trial balance balances but the balance sheet does not; check for accounts outside the chart or classification issues.");
  }
  if (balanced && totalAssets > 0) {
    findings.push("The balance sheet balances: total assets equal total liabilities plus equity.");
  }
  if (netProfit < 0) findings.push("The period result is a loss; retained earnings and equity are reduced.");
  if (totalCurrentAssets < totalCurrentLiabilities && trialBalance.length > 0) {
    findings.push("Current liabilities exceed current assets; the entity reports negative working capital.");
  }
  if (totalEquity < 0) findings.push("Total equity is negative; liabilities exceed assets unless there are unrecognised adjustments.");
  if (totalNonCurrentLiabilities > 0 && totalEquity <= 0) {
    findings.push("Non-current debt is present alongside non-positive equity; solvency needs close review.");
  }

  return {
    profitAndLoss: {
      income: incomeLines,
      expenses: expenseLines,
      totalIncome,
      totalExpenses,
      netProfit,
    },
    balanceSheet: {
      currentAssets,
      nonCurrentAssets,
      currentLiabilities,
      nonCurrentLiabilities,
      equity,
      totalCurrentAssets,
      totalNonCurrentAssets,
      totalAssets,
      totalCurrentLiabilities,
      totalNonCurrentLiabilities,
      totalLiabilities,
      totalEquity,
      totalEquityAndLiabilities,
      difference,
      balanced,
    },
    trialBalanceDebits,
    trialBalanceCredits,
    trialBalanceBalanced,
    findings,
  };
}

export const EXAMPLE_ACCOUNTANT_JOURNAL: JournalLine[] = [
  {
    id: "je-1",
    account: "Cash and cash equivalents",
    narration: "Example: owner share capital introduced",
    debit: 100000,
    credit: 0,
  },
  {
    id: "je-2",
    account: "Share capital",
    narration: "Example: owner share capital introduced",
    debit: 0,
    credit: 100000,
  },
  {
    id: "je-3",
    account: "Cash and cash equivalents",
    narration: "Example: bank loan drawn",
    debit: 40000,
    credit: 0,
  },
  {
    id: "je-4",
    account: "Bank loan",
    narration: "Example: bank loan drawn",
    debit: 0,
    credit: 40000,
  },
  {
    id: "je-5",
    account: "Property, plant and equipment",
    narration: "Example: equipment purchased",
    debit: 30000,
    credit: 0,
  },
  {
    id: "je-6",
    account: "Cash and cash equivalents",
    narration: "Example: equipment purchased",
    debit: 0,
    credit: 30000,
  },
  {
    id: "je-7",
    account: "Accounts receivable",
    narration: "Example: rental income invoiced",
    debit: 12000,
    credit: 0,
  },
  {
    id: "je-8",
    account: "Rental and operating revenue",
    narration: "Example: rental income invoiced",
    debit: 0,
    credit: 12000,
  },
  {
    id: "je-9",
    account: "Rates and insurance",
    narration: "Example: property rates paid",
    debit: 2000,
    credit: 0,
  },
  {
    id: "je-10",
    account: "Cash and cash equivalents",
    narration: "Example: property rates paid",
    debit: 0,
    credit: 2000,
  },
  {
    id: "je-11",
    account: "Interest expense",
    narration: "Example: interest accrual",
    debit: 1600,
    credit: 0,
  },
  {
    id: "je-12",
    account: "Accrued expenses",
    narration: "Example: interest accrual",
    debit: 0,
    credit: 1600,
  },
];
