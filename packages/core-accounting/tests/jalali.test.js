import { test } from "node:test";
import assert from "node:assert/strict";
import { isoToJalali, jalaliToIso, addJalaliMonths, formatJalali, daysBetween, jalaliMonthLength } from "../src/jalali.js";

test("known conversions", () => {
  assert.deepEqual(isoToJalali("2024-03-20"), { jy: 1403, jm: 1, jd: 1 });
  assert.deepEqual(isoToJalali("2000-01-01"), { jy: 1378, jm: 10, jd: 11 });
  assert.equal(jalaliToIso(1403, 1, 1), "2024-03-20");
  assert.equal(formatJalali("2026-03-21"), "1405/01/01");
});
test("round trip over many days", () => {
  let iso = "1990-01-01";
  for (let i = 0; i < 20000; i += 7) {
    const [y, m, d] = [1990, 1, 1];
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    iso = dt.toISOString().slice(0, 10);
    const j = isoToJalali(iso);
    assert.equal(jalaliToIso(j.jy, j.jm, j.jd), iso);
  }
});
test("month lengths and adding months", () => {
  assert.equal(jalaliMonthLength(1403, 12), 30); // 1403 کبیسه
  assert.equal(jalaliMonthLength(1404, 12), 29);
  assert.equal(addJalaliMonths(jalaliToIso(1405, 6, 31), 1), jalaliToIso(1405, 7, 30));
  assert.equal(addJalaliMonths(jalaliToIso(1405, 11, 15), 3), jalaliToIso(1406, 2, 15));
  assert.equal(daysBetween("2026-01-01", "2026-01-31"), 30);
});
