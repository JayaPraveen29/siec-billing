// Export helpers for the PO Billing Ledger page — mirrors the item matrix +
// invoice summary rows shown on screen (see POSheet.jsx).
//
// Excel export uses the `xlsx` (SheetJS) package — already a dependency
// of this project (see src/utils/excelImport.js).
//
// PDF export uses `jspdf` + `jspdf-autotable`, same as the ABS report
// export (see src/utils/absExport.js). It renders as ONE continuous table
// (header band + item rows + total row + summary rows), same as the
// on-screen table in POSheet.jsx, rather than two separate tables.

import * as XLSX from "xlsx";
import { effectiveMatAdvPercent, isMatAdvNA } from "./ledger";
import { isCTType } from "./groups";
import { fmtNum, fmtNumD, fmtDate, fmtToday, drawPdfCompany } from "./format";

// Same palette as src/styles/variables.css, used to color specific
// cells (Balance column, Net Receivable, Bal to be received) so the PDF
// matches the accent colors used on screen.
const COLOR_WARN = [194, 84, 47]; // --color-warn
const COLOR_OK = [79, 157, 105]; // --color-ok
const COLOR_RIVET2 = [172, 116, 26]; // darker print-safe version of --color-rivet2
const COLOR_MUTED = [110, 122, 133]; // --color-muted

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// The same 12 summary-line definitions rendered below the item matrix on
// screen (see SUMMARY_ROW_DEFS in POSheet.jsx). Kept in sync manually since
// the page builds a couple of labels from the PO's live percentages.
function summaryRowDefs(po) {
  const isCT = isCTType(po.workType);
  const defs = [
    { no: 1, label: "Unit Rate", getVal: (r) => (r ? r.unitRate : null), decimals: 2, unitRateRow: true },
    { no: 2, label: "Basic Value", getVal: (r) => r?.basic, decimals: 2 },
    { no: 3, label: "GST", getVal: (r) => r?.gst, decimals: 2 },
    { no: 4, label: "Round Off", getVal: (r) => r?.roundOff, decimals: 2 },
    { no: 5, label: "Total Invoice Value", getVal: (r) => r?.totalInvoiceValue, bold: true },
    { no: 6, label: "Material Advance", getVal: (r) => r?.matAdvance },
    { no: 6.5, label: "GST TDS @2%", getVal: (r) => r?.gstTds, ctOnly: true },
    { no: 7, label: "TDS", getVal: (r) => r?.tds },
    { no: 8, label: "Net Receivable", getVal: (r) => r?.netReceivable, bold: true, accentColor: COLOR_RIVET2 },
    { no: 9, label: "Bala. Mat. Advance", getVal: (r) => r?.matAdvanceBalance, totalMode: "last" },
    { no: 10, label: "Payment Date", getVal: (r) => r?.paymentDate, isDate: true },
    { no: 11, label: "Payment Amount", getVal: (r) => r?.paymentReceived },
    {
      no: 12,
      label: "Bal to be received",
      getVal: (r) => r?.balanceToReceive,
      accentFn: (v) => (v > 0.5 ? COLOR_WARN : COLOR_OK),
      totalMode: "unpaid", // Total = sum of unpaid bills only
    },
  ];
  // Coal Tub: no Material Advance rows, plus the GST TDS row.
  return defs.filter((d) => (isCT ? d.no !== 6 && d.no !== 9 : !d.ctOnly));
}

// Builds the plain matrix (array-of-arrays) shared by both exporters:
// header row, item rows + total, blank spacer, then the invoice summary rows.
function buildMatrix(po, ledger) {
  const invoices = ledger.invoiceRows;
  const header = [
    "No.",
    "Description",
    isCTType(po.workType) ? "Nos." : "Wt./Kg",
    ...invoices.map((inv) => inv.invoiceNo || ""),
    "Bala/Total",
  ];

  const itemRows = ledger.itemRows.map((it) => [
    it.srNo,
    it.description,
    num(it.weightKg),
    ...invoices.map((inv) => num(inv.allocations?.[it.id])),
    num(it.balanceQty),
  ]);

  const totalRow = [
    "Total",
    "",
    num(ledger.totals.weightKg),
    ...invoices.map((inv) => num(inv.qty)),
    num(ledger.totals.balanceQty),
  ];

  const summaryHeaderRow = [
    "",
    "Total Weight",
    num(ledger.totals.weightKg),
    ...invoices.map((inv) => num(inv.qty)),
    num(ledger.totals.balanceQty),
  ];

  const defs = summaryRowDefs(po);
  const summaryRows = defs.map((def, defIdx) => {
    let rowTotal = null;
    if (def.unitRateRow) {
      rowTotal = num(po.unitRate);
    } else if (!def.isDate) {
      if (def.totalMode === "last") {
        const lastInv = invoices[invoices.length - 1];
        rowTotal = num(def.getVal(lastInv));
      } else if (def.totalMode === "unpaid") {
        rowTotal = invoices.reduce(
          (sum, inv) => sum + (inv.isUnpaid ? num(def.getVal(inv)) : 0),
          0
        );
      } else {
        rowTotal = invoices.reduce((sum, inv) => sum + num(def.getVal(inv)), 0);
      }
    }

    return {
      def,
      cells: [
        defIdx + 1,
        def.label,
        def.isDate ? "" : def.no === 6 && isMatAdvNA(po) ? "NA" : rowTotal,
        ...invoices.map((inv) => {
          const val = def.getVal(inv);
          if (def.no === 6 && inv.matAdvanceNA) return "NA";
          return def.isDate ? fmtDate(val) : num(val);
        }),
        def.unitRateRow || def.isDate ? "" : rowTotal,
      ],
    };
  });

  return { header, itemRows, totalRow, summaryHeaderRow, summaryRows, invoices };
}

// ---------------------------------------------------------------------------
// Excel export
// ---------------------------------------------------------------------------

export function exportPOSheetToExcel(po, ledger, filename = `${po.code || "PO"}-Ledger-${stamp()}.xlsx`) {
  if (!po || !ledger) return;

  const { header, itemRows, totalRow, summaryHeaderRow, summaryRows } = buildMatrix(po, ledger);

  const rows = [
    [`PO Billing Ledger — ${po.code || ""} (${po.poNumber || ""})`],
    [`Unit Rate: ₹${fmtNum(po.unitRate, 2)}/${isCTType(po.workType) ? "Nos." : "kg"}   GST: ${po.gstPercent}%   Generated: ${fmtToday()}`],
    [],
    header,
    ...itemRows,
    totalRow,
    [],
    summaryHeaderRow,
    ...summaryRows.map((r) => r.cells),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);

  const colCount = header.length;
  ws["!cols"] = [
    { wch: 8 },
    { wch: 26 },
    { wch: 12 },
    ...Array(Math.max(colCount - 4, 0)).fill({ wch: 13 }),
    { wch: 13 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "PO Ledger");
  XLSX.writeFile(wb, filename);
}

// ---------------------------------------------------------------------------
// PDF export
//
// Renders as ONE continuous table, matching the on-screen layout in
// POSheet.jsx:
//   - 3-row header band: No./Description/Wt.Kg (spanning), an "Invoice
//     Numbers" band spanning every invoice column, then a sub-row of
//     invoice dates.
//   - Item rows, "-" for zero/blank, Balance column colored warn/ok.
//   - A bold "Total" row (shaded, like the site's tfoot).
//   - A bold "Total Weight" summary-header row, then the 12 summary lines,
//     with "Total Invoice Value" / "Net Receivable" bold and the amber /
//     warn-ok accents from the site preserved.
// ---------------------------------------------------------------------------

export async function exportPOSheetToPDF(
  po,
  ledger,
  { filename = `${po.code || "PO"}-Ledger-${stamp()}.pdf` } = {}
) {
  if (!po || !ledger) return;

  const { default: jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const { itemRows, totalRow, summaryHeaderRow, summaryRows, invoices } = buildMatrix(po, ledger);

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  drawPdfCompany(doc, po.group);

  doc.setFontSize(11);
  doc.setFont(undefined, "normal");
  // Don't repeat the code when the PO number is identical (e.g. M S SCRAP).
  const sameCodeAndNo =
    String(po.code || "").trim().toLowerCase() === String(po.poNumber || "").trim().toLowerCase();
  const pdfTitle = sameCodeAndNo || !po.poNumber
    ? `PO Billing Ledger — ${po.code || ""}`
    : `PO Billing Ledger — ${po.code || ""} (${po.poNumber || ""})`;
  // M S SCRAP has no material advance, so hide the Mat. Adv. % for it.
  const isMSScrap = String(po.code || "").replace(/\s+/g, "").toUpperCase() === "MSSCRAP";
  doc.text(pdfTitle, 40, 40);

  doc.setFontSize(9);
  doc.text(
    `Unit Rate: Rs.${fmtNum(po.unitRate, 2)}/${isCTType(po.workType) ? "Nos." : "kg"}   GST: ${po.gstPercent}%   TDS: ${po.tdsPercent}%${isCTType(po.workType) || isMSScrap ? "" : `   Mat. Adv.: ${effectiveMatAdvPercent(po)}%`}`,
    40,
    58
  );

  // Columns 0/1 (No. / Description) stay as-is; every other column is a
  // weight/qty/currency figure shown to N decimals, "-" when zero/blank —
  // same convention as the on-screen table (fmtNum + "-" fallback).
  const fmtCell = (v, decimals = 0) => {
    if (typeof v !== "number") return v || "-";
    return v ? fmtNum(v, decimals) : "-";
  };

  // Quantity cells (items / totals): Coal Tub (CT / CTS) quantities are whole Nos.,
  // so no decimals; other work types keep the usual format.
  const fmtQtyCell = (v, ci) =>
    isCTType(po.workType) && ci >= 2 && typeof v === "number"
      ? v ? fmtNumD(v, 0) : "-"
      : fmtCell(v, 2);

  // ---- 3-row header band, mirroring the <thead> in POSheet.jsx ----
  // No stretched "Invoice Numbers" banner: a cell spanning every invoice column
  // cannot be split cleanly across horizontal page breaks, so the header is
  // just two rows (invoice no. + date) that repeat on every page.
  const hasInv = invoices.length > 0;
  const hs = hasInv ? 2 : 1;
  const head = [
    [
      { content: "No.", rowSpan: hs },
      { content: "Description", rowSpan: hs },
      { content: isCTType(po.workType) ? "Nos." : "Wt./Kg", rowSpan: hs, styles: { halign: "right" } },
      ...invoices.map((inv) => ({ content: inv.invoiceNo || "", styles: { halign: "right" } })),
      { content: "Bala/Total", rowSpan: hs, styles: { halign: "right" } },
    ],
  ];
  if (hasInv) {
    head.push(
      invoices.map((inv) => ({
        content: fmtDate(inv.invoiceDate),
        styles: { halign: "right", textColor: COLOR_MUTED, fontStyle: "normal" },
      }))
    );
  }

  // ---- Body: item rows, total row, summary-header row, summary rows,
  // all in one table, with a parallel `rowMeta` array (same length/order)
  // driving the per-row styling in didParseCell below. ----
  const body = [];
  const rowMeta = [];

  ledger.itemRows.forEach((it, i) => {
    body.push(itemRows[i].map((v, ci) => fmtQtyCell(v, ci)));
    rowMeta.push({ type: "item", balanceColor: it.balanceQty > 0.001 ? COLOR_WARN : COLOR_OK });
  });

  body.push(totalRow.map((v, ci) => fmtQtyCell(v, ci)));
  rowMeta.push({
    type: "total",
    bold: true,
    fill: true,
    balanceColor: ledger.totals.balanceQty > 0.001 ? COLOR_WARN : COLOR_OK,
  });

  body.push(summaryHeaderRow.map((v, ci) => fmtQtyCell(v, ci)));
  rowMeta.push({ type: "summaryHeader", bold: true, fill: true });

  summaryRows.forEach((r) => {
    const { def } = r;
    const decimals = def.decimals ?? 0;
    body.push(
      r.cells.map((v, ci) => {
        if (ci === 0 || ci === 1) return v; // "#" / "Line Item"
        return def.isDate ? v || "-" : fmtCell(v, decimals);
      })
    );
    rowMeta.push({
      type: "summary",
      bold: !!def.bold,
      accentColor: def.accentColor || null,
      accentFn: def.accentFn || null,
      cells: r.cells,
    });
  });

  const rightAlignCols = {};
  itemRows[0]?.forEach((_, i) => {
    if (i >= 2) rightAlignCols[i] = { halign: "right" };
  });
  // Summary rows use the same column layout as the item matrix (No/Label
  // instead of No/Description in cols 0-1) so the same right-align map applies.

  const lastColIndex = 2 + invoices.length + 1;

  // Fixed column widths so nothing gets squeezed (No./Description used to
  // collapse into vertical letters when there were many invoices, and the
  // numeric columns stretched across the whole page when there were few).
  // When the invoice columns don't fit on one page width, autoTable continues
  // them on following pages, repeating No. + Description on every page.
  const columnStyles = { ...rightAlignCols };
  columnStyles[0] = { ...(columnStyles[0] || {}), cellWidth: 30 };
  columnStyles[1] = { ...(columnStyles[1] || {}), cellWidth: 170 };
  columnStyles[2] = { ...(columnStyles[2] || {}), cellWidth: 60 };
  for (let i = 3; i < lastColIndex; i++) columnStyles[i] = { ...(columnStyles[i] || {}), cellWidth: 50 };
  columnStyles[lastColIndex] = { ...(columnStyles[lastColIndex] || {}), cellWidth: 60 };

  autoTable(doc, {
    head,
    body,
    startY: 74,
    margin: { left: 40, right: 40 },
    theme: "grid",
    styles: { fontSize: 7, cellPadding: 3, valign: "middle", lineColor: [0, 0, 0], lineWidth: 0.5, fillColor: false, textColor: 20 },
    headStyles: { fillColor: false, textColor: 20, fontStyle: "bold", lineWidth: 0.5 },
    alternateRowStyles: { fillColor: false },
    columnStyles,
    tableWidth: "wrap",
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: [0, 1],
    didParseCell(data) {
      if (data.section !== "body") return;
      const meta = rowMeta[data.row.index];
      if (!meta) return;

      if (meta.bold) data.cell.styles.fontStyle = "bold";

      // Balance/Total column on item + total rows: warn/ok accent.
      if ((meta.type === "item" || meta.type === "total") && data.column.index === lastColIndex) {
        data.cell.styles.textColor = meta.balanceColor;
      }

      // Summary rows: a fixed accent (e.g. Net Receivable) or a per-value
      // accentFn (e.g. Bal to be received), applied to every value column.
      if (meta.type === "summary" && data.column.index >= 2) {
        if (meta.accentColor) {
          data.cell.styles.textColor = meta.accentColor;
        } else if (meta.accentFn) {
          const raw = num(meta.cells[data.column.index]);
          data.cell.styles.textColor = meta.accentFn(raw);
        }
      }
    },
  });

  doc.save(filename);
}