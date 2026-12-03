import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTrialBalance, computeFinancialStatements, normalBalanceOf } from "../src/ledger.js";

const accounts = [
  { id: "cash", code: "1001", name: "صندوق", type: "ASSET" },
  { id: "loan", code: "2001", name: "وام پرداختنی", type: "LIABILITY" },
  { id: "capital", code: "3001", name: "سرمایه", type: "EQUITY" },
  { id: "sales", code: "4001", name: "فروش", type: "REVENUE" },
  { id: "rent", code: "5001", name: "اجاره", type: "EXPENSE" },
];

test("ماهیت طبیعی حساب‌ها درست محاسبه می‌شود", () => {
  assert.equal(normalBalanceOf("ASSET"), "DEBIT");
  assert.equal(normalBalanceOf("EXPENSE"), "DEBIT");
  assert.equal(normalBalanceOf("LIABILITY"), "CREDIT");
  assert.equal(normalBalanceOf("EQUITY"), "CREDIT");
  assert.equal(normalBalanceOf("REVENUE"), "CREDIT");
});

test("تراز آزمایشی برای یک سند ساده صحیح است", () => {
  const lines = [
    { accountId: "cash", debitRial: 1000000, creditRial: 0 },
    { accountId: "capital", debitRial: 0, creditRial: 1000000 },
    { accountId: "rent", debitRial: 200000, creditRial: 0 },
    { accountId: "cash", debitRial: 0, creditRial: 200000 },
  ];
  const tb = computeTrialBalance(accounts, lines);
  assert.equal(tb.isBalanced, true);

  const cash = tb.rows.find((r) => r.accountId === "cash");
  assert.equal(cash.balanceRial, 800000); // 1,000,000 بدهکار - 200,000 بستانکار

  const capital = tb.rows.find((r) => r.accountId === "capital");
  assert.equal(capital.balanceRial, 1000000);

  const rent = tb.rows.find((r) => r.accountId === "rent");
  assert.equal(rent.balanceRial, 200000);
});

test("ترازنامه و سود و زیان از روی تراز آزمایشی ساخته می‌شود", () => {
  const lines = [
    { accountId: "cash", debitRial: 500000, creditRial: 0 },
    { accountId: "sales", debitRial: 0, creditRial: 500000 },
    { accountId: "rent", debitRial: 100000, creditRial: 0 },
    { accountId: "cash", debitRial: 0, creditRial: 100000 },
  ];
  const tb = computeTrialBalance(accounts, lines);
  const stmts = computeFinancialStatements(tb.rows);

  assert.equal(stmts.incomeStatement.totalRevenueRial, 500000);
  assert.equal(stmts.incomeStatement.totalExpenseRial, 100000);
  assert.equal(stmts.incomeStatement.netIncomeRial, 400000);
  assert.equal(stmts.balanceSheet.totalAssetsRial, 400000);
});
