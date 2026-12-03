// محاسبه مانده حساب‌ها (دفتر کل) و تراز آزمایشی بر اساس اسناد حسابداری دوطرفه.

/**
 * @typedef {"ASSET"|"LIABILITY"|"EQUITY"|"REVENUE"|"EXPENSE"} AccountType
 * @typedef {Object} Account
 * @property {string} id
 * @property {string} code
 * @property {string} name
 * @property {AccountType} type
 */

/**
 * حساب‌های دارایی و هزینه ماهیت بدهکار دارند؛ بدهی، حقوق صاحبان سهام و درآمد ماهیت بستانکار دارند.
 * @param {AccountType} type
 * @returns {"DEBIT"|"CREDIT"}
 */
export function normalBalanceOf(type) {
  if (type === "ASSET" || type === "EXPENSE") return "DEBIT";
  if (type === "LIABILITY" || type === "EQUITY" || type === "REVENUE") return "CREDIT";
  throw new Error(`نوع حساب نامعتبر: ${type}`);
}

/**
 * محاسبه مانده هر حساب بر اساس مجموع ردیف‌های اسناد حسابداری.
 * خروجی مانده با علامت مثبت به معنی مانده در جهت ماهیت طبیعی حساب است.
 * @param {Account[]} accounts
 * @param {{accountId: string, debitRial: number, creditRial: number}[]} allLines
 */
export function computeTrialBalance(accounts, allLines) {
  const totals = new Map(accounts.map((a) => [a.id, { debit: 0, credit: 0 }]));

  for (const line of allLines) {
    const t = totals.get(line.accountId);
    if (!t) continue; // حساب حذف‌شده یا نامعتبر؛ نادیده گرفته می‌شود در این محاسبه
    t.debit += line.debitRial || 0;
    t.credit += line.creditRial || 0;
  }

  const rows = accounts.map((account) => {
    const t = totals.get(account.id) ?? { debit: 0, credit: 0 };
    const normal = normalBalanceOf(account.type);
    const net = normal === "DEBIT" ? t.debit - t.credit : t.credit - t.debit;
    return {
      accountId: account.id,
      code: account.code,
      name: account.name,
      type: account.type,
      debitTotal: t.debit,
      creditTotal: t.credit,
      balanceRial: net,
      normalBalance: normal,
    };
  });

  const sumDebit = rows.reduce((s, r) => s + r.debitTotal, 0);
  const sumCredit = rows.reduce((s, r) => s + r.creditTotal, 0);

  return {
    rows,
    sumDebit,
    sumCredit,
    isBalanced: sumDebit === sumCredit,
  };
}

/**
 * ترازنامه و سود و زیان ساده بر اساس تراز آزمایشی.
 */
export function computeFinancialStatements(trialBalanceRows) {
  const byType = (type) => trialBalanceRows.filter((r) => r.type === type);

  const assets = byType("ASSET");
  const liabilities = byType("LIABILITY");
  const equity = byType("EQUITY");
  const revenue = byType("REVENUE");
  const expense = byType("EXPENSE");

  const sum = (rows) => rows.reduce((s, r) => s + r.balanceRial, 0);

  const totalRevenue = sum(revenue);
  const totalExpense = sum(expense);
  const netIncomeRial = totalRevenue - totalExpense;

  return {
    balanceSheet: {
      assets,
      liabilities,
      equity,
      totalAssetsRial: sum(assets),
      totalLiabilitiesRial: sum(liabilities),
      totalEquityRial: sum(equity),
    },
    incomeStatement: {
      revenue,
      expense,
      totalRevenueRial: totalRevenue,
      totalExpenseRial: totalExpense,
      netIncomeRial,
    },
  };
}
