import { test } from "node:test";
import assert from "node:assert/strict";
import { validateJournalEntry } from "../src/doubleEntry.js";

test("سند موازنه‌شده معتبر است", () => {
  const result = validateJournalEntry([
    { accountId: "cash", debitRial: 100000, creditRial: 0 },
    { accountId: "sales", debitRial: 0, creditRial: 100000 },
  ]);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("سند ناموازنه رد می‌شود", () => {
  const result = validateJournalEntry([
    { accountId: "cash", debitRial: 100000, creditRial: 0 },
    { accountId: "sales", debitRial: 0, creditRial: 90000 },
  ]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("موازنه")));
});

test("سند با کمتر از دو ردیف رد می‌شود", () => {
  const result = validateJournalEntry([{ accountId: "cash", debitRial: 1000, creditRial: 0 }]);
  assert.equal(result.valid, false);
});

test("ردیفی که هم بدهکار و هم بستانکار دارد رد می‌شود", () => {
  const result = validateJournalEntry([
    { accountId: "cash", debitRial: 1000, creditRial: 1000 },
    { accountId: "sales", debitRial: 0, creditRial: 0 },
  ]);
  assert.equal(result.valid, false);
});

test("سند چندردیفی (بیش از دو طرف) اگر موازنه باشد معتبر است", () => {
  const result = validateJournalEntry([
    { accountId: "cash", debitRial: 60000, creditRial: 0 },
    { accountId: "bank", debitRial: 40000, creditRial: 0 },
    { accountId: "sales", debitRial: 0, creditRial: 100000 },
  ]);
  assert.equal(result.valid, true);
});
