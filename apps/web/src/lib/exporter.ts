import { fmtNum, toFa } from "./format";
import { saveFile } from "./files";
import { todayIso, formatJalali } from "@bisheh/core-accounting";

export interface Column {
  header: string;
  kind?: "text" | "money" | "number";
}
export interface ReportTable {
  fileName: string; // بدون پسوند
  title: string;
  subtitle?: string;
  meta?: [string, string][]; // خلاصه‌ی بالای گزارش
  columns: Column[];
  rows: (string | number)[][];
  totals?: (string | number)[]; // ردیف جمع، هم‌اندازه ستون‌ها
  currencyLabel?: string;
}

const csvCell = (v: string | number): string => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCsv(t: ReportTable): Promise<void> {
  const lines = [t.columns.map((c) => csvCell(c.header)).join(",")];
  for (const r of t.rows) lines.push(r.map(csvCell).join(","));
  if (t.totals) lines.push(t.totals.map(csvCell).join(","));
  // BOM برای اینکه اکسل فارسی را درست نشان دهد
  await saveFile(`${t.fileName}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
}

export async function exportXlsx(t: ReportTable): Promise<void> {
  const XLSX = await import("xlsx");
  const top: (string | number)[][] = [[t.title]];
  if (t.subtitle) top.push([t.subtitle]);
  for (const [k, v] of t.meta ?? []) top.push([k, v]);
  top.push([]);
  const headerRow = top.length;
  const aoa: (string | number)[][] = [...top, t.columns.map((c) => c.header), ...t.rows];
  if (t.totals) aoa.push(t.totals);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // قالب عددی برای ستون‌های مبلغ
  const firstData = headerRow + 1;
  const lastData = aoa.length - 1;
  t.columns.forEach((c, ci) => {
    if (c.kind !== "money" && c.kind !== "number") return;
    for (let r = firstData; r <= lastData; r += 1) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: ci })];
      if (cell && typeof cell.v === "number") cell.z = c.kind === "money" ? "#,##0.##" : "0.##";
    }
  });
  ws["!cols"] = t.columns.map((c, i) => {
    const longest = Math.max(c.header.length, ...t.rows.map((r) => String(r[i] ?? "").length));
    return { wch: Math.min(40, Math.max(10, longest + 4)) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "گزارش");
  (wb as unknown as { Workbook: unknown }).Workbook = { Views: [{ RTL: true }] };
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  await saveFile(`${t.fileName}.xlsx`, new Uint8Array(out), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

// ---------- PDF ----------
// فارسی در PDF نیاز به شکل‌دهی حروف و راست‌به‌چپ دارد؛ پس هر صفحه را با موتور مرورگر (همان Vazirmatn) رسم و
// به صورت تصویر داخل PDF می‌گذاریم تا خروجی دقیقاً همان چیزی باشد که در برنامه می‌بینید.
const PAGE_W = 794; // A4 @96dpi
const PAGE_H = 1123;
const ROWS_FIRST = 17;
const ROWS_NEXT = 25;

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
}
function cellText(c: Column, v: string | number): string {
  if (typeof v === "number") return c.kind === "money" ? fmtNum(v, 1) : fmtNum(v, 2);
  return toFa(v);
}

function pageHtml(t: ReportTable, rows: (string | number)[][], first: boolean, last: boolean, pageNo: number, pages: number): string {
  const head = t.columns.map((c) => `<th>${esc(c.header)}</th>`).join("");
  const body = rows
    .map((r, i) => `<tr class="${i % 2 ? "alt" : ""}">${r.map((v, ci) => `<td class="${t.columns[ci].kind ?? "text"}">${esc(cellText(t.columns[ci], v))}</td>`).join("")}</tr>`)
    .join("");
  const total =
    last && t.totals
      ? `<tr class="tot">${t.totals.map((v, ci) => `<td class="${t.columns[ci].kind ?? "text"}">${esc(cellText(t.columns[ci], v))}</td>`).join("")}</tr>`
      : "";
  const meta =
    first && t.meta?.length
      ? `<div class="meta">${t.meta.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`
      : "";
  return `
  <div class="pg" style="width:${PAGE_W}px;height:${PAGE_H}px;">
    <div class="band"><div class="brand">بیشه</div><div class="date">${esc(toFa(formatJalali(todayIso())))}</div></div>
    <div class="inner">
      ${first ? `<h1>${esc(t.title)}</h1>${t.subtitle ? `<p class="sub">${esc(t.subtitle)}</p>` : ""}${meta}` : `<p class="sub">${esc(t.title)} — ادامه</p>`}
      <table><thead><tr>${head}</tr></thead><tbody>${body}${total}</tbody></table>
    </div>
    <div class="foot">${esc(toFa(`صفحه ${pageNo} از ${pages}`))}${t.currencyLabel ? ` · مبالغ به ${esc(t.currencyLabel)}` : ""}</div>
  </div>`;
}

const PDF_CSS = `
.pg{box-sizing:border-box;background:#fff;color:#17201b;font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;position:relative;overflow:hidden}
.pg *{box-sizing:border-box}
.band{background:#1f7a4d;color:#fff;height:64px;display:flex;align-items:center;justify-content:space-between;padding:0 36px}
.brand{font-size:24px;font-weight:700}.date{font-size:13px;opacity:.9}
.inner{padding:26px 36px}
h1{margin:0 0 4px;font-size:22px;color:#15532f}.sub{margin:0 0 14px;color:#6b7770;font-size:13px}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin:12px 0 18px}
.meta div{display:flex;justify-content:space-between;background:#eef7f1;border-radius:8px;padding:7px 12px;font-size:12.5px}
.meta span{color:#4b5a52}
table{width:100%;border-collapse:collapse;font-size:12px}
th{background:#15532f;color:#fff;padding:8px 6px;text-align:right;font-weight:600}
td{padding:7px 6px;border-bottom:1px solid #e4e9e5;text-align:right}
td.money,td.number{font-variant-numeric:tabular-nums}
tr.alt td{background:#f6f8f6}
tr.tot td{font-weight:700;background:#e6f3ec;border-top:2px solid #1f7a4d}
.foot{position:absolute;bottom:18px;left:0;right:0;text-align:center;color:#8a958f;font-size:11px}
`;

export async function exportPdf(t: ReportTable): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  try {
    await document.fonts.load("400 14px Vazirmatn");
    await document.fonts.load("700 14px Vazirmatn");
    await document.fonts.ready;
  } catch {
    /* ignore */
  }
  // تقسیم ردیف‌ها به صفحه
  const chunks: (string | number)[][][] = [];
  const rows = [...t.rows];
  chunks.push(rows.splice(0, ROWS_FIRST));
  while (rows.length) chunks.push(rows.splice(0, ROWS_NEXT));
  // اگر ردیف جمع در صفحهٔ آخر جا نشود، صفحهٔ جدا
  const lastLimit = chunks.length === 1 ? ROWS_FIRST - 1 : ROWS_NEXT - 1;
  if (t.totals && chunks[chunks.length - 1].length > lastLimit) chunks.push([]);

  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${PAGE_W}px;`;
  const style = document.createElement("style");
  style.textContent = PDF_CSS;
  host.appendChild(style);
  document.body.appendChild(host);
  try {
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    for (let i = 0; i < chunks.length; i += 1) {
      const holder = document.createElement("div");
      holder.innerHTML = pageHtml(t, chunks[i], i === 0, i === chunks.length - 1, i + 1, chunks.length);
      host.appendChild(holder);
      const canvas = await html2canvas(holder.firstElementChild as HTMLElement, { scale: 2, backgroundColor: "#ffffff", logging: false });
      if (i > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
      holder.remove();
    }
    const out = pdf.output("arraybuffer");
    await saveFile(`${t.fileName}.pdf`, new Uint8Array(out), "application/pdf");
  } finally {
    host.remove();
  }
}
