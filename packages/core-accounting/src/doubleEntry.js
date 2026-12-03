// منطق هسته حسابداری دوطرفه: هر سند حسابداری باید حداقل دو ردیف داشته باشد
// و جمع بدهکار باید دقیقاً برابر جمع بستانکار باشد (در واحد ریال صحیح).

/**
 * @typedef {Object} JournalLine
 * @property {string} accountId
 * @property {number} debitRial  - باید >= 0 و عدد صحیح باشد
 * @property {number} creditRial - باید >= 0 و عدد صحیح باشد
 */

/**
 * @typedef {Object} ValidationResult
 * @property {boolean} valid
 * @property {string[]} errors
 */

/**
 * اعتبارسنجی کامل یک سند حسابداری دوطرفه.
 * @param {JournalLine[]} lines
 * @returns {ValidationResult}
 */
export function validateJournalEntry(lines) {
  const errors = [];

  if (!Array.isArray(lines) || lines.length < 2) {
    errors.push("سند حسابداری باید حداقل دو ردیف (آرتیکل) داشته باشد");
    return { valid: false, errors };
  }

  let totalDebit = 0;
  let totalCredit = 0;

  lines.forEach((line, idx) => {
    const row = idx + 1;
    if (!line.accountId) {
      errors.push(`ردیف ${row}: کد حساب مشخص نشده است`);
    }
    if (!Number.isInteger(line.debitRial) || !Number.isInteger(line.creditRial)) {
      errors.push(`ردیف ${row}: مبالغ باید ریال صحیح باشند`);
      return;
    }
    if (line.debitRial < 0 || line.creditRial < 0) {
      errors.push(`ردیف ${row}: مبلغ منفی مجاز نیست`);
    }
    if (line.debitRial > 0 && line.creditRial > 0) {
      errors.push(`ردیف ${row}: یک ردیف نمی‌تواند هم‌زمان بدهکار و بستانکار باشد`);
    }
    if (line.debitRial === 0 && line.creditRial === 0) {
      errors.push(`ردیف ${row}: مبلغ ردیف نمی‌تواند صفر باشد`);
    }
    totalDebit += line.debitRial || 0;
    totalCredit += line.creditRial || 0;
  });

  if (totalDebit !== totalCredit) {
    errors.push(
      `سند موازنه نیست: جمع بدهکار ${totalDebit} ریال با جمع بستانکار ${totalCredit} ریال برابر نیست`
    );
  }

  if (totalDebit === 0 && totalCredit === 0) {
    errors.push("سند خالی است (جمع مبالغ صفر است)");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * جمع بدهکار یا بستانکار یک مجموعه ردیف.
 * @param {JournalLine[]} lines
 */
export function sumLines(lines) {
  return lines.reduce(
    (acc, l) => ({
      debitRial: acc.debitRial + (l.debitRial || 0),
      creditRial: acc.creditRial + (l.creditRial || 0),
    }),
    { debitRial: 0, creditRial: 0 }
  );
}
