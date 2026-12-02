/**
 * Formal IOU Exchange PDF documents — shared brand chrome for all registry PDFs.
 * Colours: forest #0E1F1A · lime #D3F36B · slate #5A6B7D · mist #F4FBE3
 */
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { storeFile } from './storage.js';

const BRAND = {
  name: 'IOU Exchange',
  short: 'IOUX',
  legal: 'IOU Exchange (ioux.africa)',
  tagline: 'Trade Receivables Securitisation Management',
  support: () => process.env.SUPPORT_EMAIL || 'hello@ioux.africa',
  site: () => (process.env.SITE_URL || 'https://www.ioux.africa').replace(/\/$/, ''),
  forest: '#0E1F1A',
  lime: '#D3F36B',
  slate: '#5A6B7D',
  mist: '#F4FBE3',
  line: '#D5E0D8',
  ink: '#1A3A2E',
};

const MARGIN = { top: 100, bottom: 70, left: 50, right: 50 };

function logoPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'public/logos/ioux-mark.jpg'),
    path.resolve(process.cwd(), 'public/logos/ioux-mark-full.jpg'),
    path.resolve(process.cwd(), 'dist/public/logos/ioux-mark.jpg'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function bufferFromDoc(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

function money(ccy: string, n: number) {
  return `${ccy} ${Number(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtWhen(d?: string | Date | null) {
  if (!d) return null;
  const dt = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString('en-GB', {
    year: 'numeric', month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

type DocMeta = {
  title: string;
  subtitle: string;
  docCode: string;
  refLine?: string;
};

/** Vector mark so we never double-render the baked "IOUX" wordmark JPG. */
function drawMark(doc: PDFKit.PDFDocument, x: number, y: number, size = 28) {
  const s = size / 40;
  doc.save();
  doc.roundedRect(x, y, 40 * s, 40 * s, 8 * s).fill(BRAND.forest);
  // invert: draw lime circle + white U stroke on forest? Mark is light on dark in header already dark - use lime/white.
  doc.roundedRect(x, y, 40 * s, 40 * s, 8 * s).fill('#0B1814');
  doc.lineWidth(2.6 * s).strokeColor('#F3FAF5').lineCap('round').lineJoin('round');
  doc.path(`M ${x + 11 * s} ${y + 10.5 * s}
    V ${y + 21.7 * s}
    C ${x + 11 * s} ${y + 26.75 * s} ${x + 14.7 * s} ${y + 30.5 * s} ${x + 20 * s} ${y + 30.5 * s}
    C ${x + 25.3 * s} ${y + 30.5 * s} ${x + 29 * s} ${y + 26.75 * s} ${x + 29 * s} ${y + 21.7 * s}
    V ${y + 10.5 * s}`).stroke();
  doc.circle(x + 29.5 * s, y + 11 * s, 3.2 * s).fill(BRAND.lime);
  doc.restore();
}

function drawHeaderBar(doc: PDFKit.PDFDocument, meta: DocMeta) {
  const pageW = doc.page.width;
  const left = MARGIN.left;
  const right = pageW - MARGIN.right;

  doc.save();
  doc.rect(0, 0, pageW, 78).fill(BRAND.forest);
  doc.rect(0, 78, pageW, 3).fill(BRAND.lime);
  doc.restore();

  // Prefer clean vector mark; fall back to raster if needed
  try {
    drawMark(doc, left, 22, 34);
  } catch {
    const mark = logoPath();
    if (mark) {
      try { doc.image(mark, left, 20, { fit: [34, 34] }); } catch { /* ignore */ }
    }
  }

  doc.fillColor('#F3FAF5').font('Helvetica-Bold').fontSize(15)
    .text(BRAND.name, left + 46, 26, { width: 260, lineBreak: false });
  doc.fillColor('#A8C4B4').font('Helvetica').fontSize(7.5)
    .text(BRAND.tagline.toUpperCase(), left + 46, 46, { width: 300, lineBreak: false });

  doc.fillColor(BRAND.lime).font('Helvetica-Bold').fontSize(8)
    .text(meta.docCode, right - 170, 28, { width: 170, align: 'right', lineBreak: false });
  if (meta.refLine) {
    doc.fillColor('#A8C4B4').font('Helvetica').fontSize(7.5)
      .text(meta.refLine, right - 170, 44, { width: 170, align: 'right', lineBreak: false });
  }

  // Content starts below header bar
  doc.x = left;
  doc.y = 98;
  doc.fillColor(BRAND.forest).font('Helvetica-Bold').fontSize(16)
    .text(meta.title, left, 98, { width: right - left, lineBreak: false });
  doc.y = 120;
  doc.fillColor(BRAND.slate).font('Helvetica').fontSize(9)
    .text(meta.subtitle, left, 120, { width: right - left });
  doc.moveDown(0.55);
  const ruleY = doc.y;
  doc.save();
  doc.moveTo(left, ruleY).lineTo(right, ruleY).lineWidth(0.7).strokeColor(BRAND.line).stroke();
  doc.restore();
  doc.y = ruleY + 14;
}

/**
 * Draw footers on every page without creating new pages.
 * Must run after all content, with bottom margin temporarily zeroed.
 */
function stampFooters(doc: PDFKit.PDFDocument) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const left = MARGIN.left;
    const right = pageW - MARGIN.right;
    const y = pageH - 52;

    // Prevent PDFKit from auto-paging while we paint into the margin band
    const prev = { ...doc.page.margins };
    doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };

    doc.save();
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(BRAND.line).stroke();
    doc.fillColor(BRAND.slate).font('Helvetica').fontSize(7)
      .text(
        `${BRAND.legal}  |  ${BRAND.site()}  |  ${BRAND.support()}`,
        left,
        y + 6,
        { width: right - left - 70, lineBreak: false },
      );
    doc.fillColor(BRAND.slate).font('Helvetica').fontSize(7)
      .text(
        `Page ${i - range.start + 1} of ${range.count}`,
        right - 70,
        y + 6,
        { width: 70, align: 'right', lineBreak: false },
      );
    doc.fillColor('#8A9A8E').font('Helvetica').fontSize(6)
      .text(
        'Confidential. IOU Exchange records workflow and balances; cash settlement is executed by licensed partners.',
        left,
        y + 18,
        { width: right - left, lineBreak: false },
      );
    doc.restore();

    doc.page.margins = prev;
  }
}

function section(doc: PDFKit.PDFDocument, label: string) {
  doc.moveDown(0.2);
  doc.fillColor(BRAND.forest).font('Helvetica-Bold').fontSize(9)
    .text(label.toUpperCase(), { characterSpacing: 0.6 });
  doc.moveDown(0.2);
}

function kv(doc: PDFKit.PDFDocument, rows: [string, string][]) {
  const left = MARGIN.left;
  const usable = doc.page.width - MARGIN.left - MARGIN.right;
  const labelW = Math.floor(usable * 0.36);
  const rowH = 16;
  const pad = 8;
  const h = rows.length * rowH + pad * 2;
  const startY = doc.y;

  // Keep on one page if possible
  if (startY + h > doc.page.height - MARGIN.bottom - 8) {
    doc.addPage();
    doc.y = MARGIN.top;
  }

  const y0 = doc.y;
  doc.save();
  doc.roundedRect(left, y0, usable, h, 3).fill(BRAND.mist);
  doc.restore();

  let y = y0 + pad;
  for (const [k, v] of rows) {
    doc.fillColor(BRAND.slate).font('Helvetica').fontSize(8)
      .text(k, left + 10, y, { width: labelW - 12, lineBreak: false });
    doc.fillColor(BRAND.ink).font('Helvetica-Bold').fontSize(8.5)
      .text(v, left + labelW, y, { width: usable - labelW - 14, lineBreak: false });
    y += rowH;
  }
  doc.x = left;
  doc.y = y0 + h + 10;
}

function amountBand(doc: PDFKit.PDFDocument, rows: [string, string][]) {
  const left = MARGIN.left;
  const usable = doc.page.width - MARGIN.left - MARGIN.right;
  const rowH = 18;
  const pad = 10;
  const h = rows.length * rowH + pad * 2;

  if (doc.y + h > doc.page.height - MARGIN.bottom - 8) {
    doc.addPage();
    doc.y = MARGIN.top;
  }

  const startY = doc.y;
  doc.save();
  doc.roundedRect(left, startY, usable, h, 3).fill(BRAND.forest);
  doc.rect(left, startY, 3, h).fill(BRAND.lime);
  doc.restore();

  let y = startY + pad;
  for (const [k, v] of rows) {
    doc.fillColor('#A8C4B4').font('Helvetica').fontSize(8)
      .text(k, left + 14, y, { width: usable * 0.45, lineBreak: false });
    doc.fillColor('#F3FAF5').font('Helvetica-Bold').fontSize(10)
      .text(v, left + usable * 0.45, y - 1, { width: usable * 0.5 - 16, align: 'right', lineBreak: false });
    y += rowH;
  }
  doc.x = left;
  doc.y = startY + h + 12;
}

function signatureBlock(doc: PDFKit.PDFDocument, image?: Buffer | null) {
  if (!image) return;
  section(doc, 'Authorised signature');
  try {
    const y = doc.y;
    doc.image(image, MARGIN.left, y, { fit: [140, 48] });
    doc.y = y + 54;
    doc.fillColor(BRAND.slate).font('Helvetica').fontSize(7.5)
      .text('Digitally affixed from the organisation signatory specimen on file.');
  } catch {
    /* ignore */
  }
}

function issuedLine(doc: PDFKit.PDFDocument) {
  doc.moveDown(0.35);
  doc.fillColor(BRAND.slate).font('Helvetica').fontSize(7.5)
    .text(`Issued ${fmtWhen(new Date()) || new Date().toISOString()}  |  ${BRAND.legal}`);
}

function finish(doc: PDFKit.PDFDocument) {
  stampFooters(doc);
  doc.end();
}

function newDoc(title: string) {
  return new PDFDocument({
    size: 'A4',
    margins: MARGIN,
    bufferPages: true,
    autoFirstPage: true,
    info: {
      Title: title,
      Author: BRAND.legal,
      Creator: BRAND.name,
      Producer: BRAND.name,
    },
  });
}

export async function generatePurchaseNote(opts: {
  orgId: string;
  iouRegistryId: string;
  supplierName: string;
  buyerName: string;
  spvName?: string;
  faceValue: number;
  purchasePrice: number;
  discountAmount?: number;
  feeTotal?: number;
  supplierFeeShare?: number;
  netProceeds?: number;
  currency?: string;
  issueDate?: string;
  dueDate?: string;
  invoiceNumber?: string | null;
  assignmentId: string;
  signatureImage?: Buffer | null;
}): Promise<{ url: string; key: string }> {
  const doc = newDoc(`Purchase Note — ${opts.iouRegistryId}`);
  const done = bufferFromDoc(doc);
  const ccy = opts.currency || 'KES';

  drawHeaderBar(doc, {
    title: 'Purchase Note',
    subtitle: 'Official registry record of a receivable sale to the SPV under the IOU Exchange programme.',
    docCode: 'DOC / PURCHASE NOTE',
    refLine: opts.iouRegistryId,
  });

  section(doc, 'Instrument');
  kv(doc, [
    ['IOU registry ID', opts.iouRegistryId],
    ...(opts.invoiceNumber ? [['Invoice number', opts.invoiceNumber] as [string, string]] : []),
    ['Assignment ID', opts.assignmentId],
    ...(opts.issueDate ? [['Issue date', opts.issueDate] as [string, string]] : []),
    ...(opts.dueDate ? [['Due date', opts.dueDate] as [string, string]] : []),
  ]);

  section(doc, 'Parties');
  kv(doc, [
    ['Supplier (seller)', opts.supplierName],
    ['Buyer (obligor)', opts.buyerName],
    ...(opts.spvName ? [['SPV (purchaser)', opts.spvName] as [string, string]] : []),
  ]);

  section(doc, 'Consideration');
  amountBand(doc, [
    ['Face value', money(ccy, opts.faceValue)],
    ...(opts.discountAmount != null ? [['Discount', money(ccy, opts.discountAmount)] as [string, string]] : []),
    ['Purchase price', money(ccy, opts.purchasePrice)],
    ...(opts.feeTotal != null ? [['Assignment fees (total)', money(ccy, opts.feeTotal)] as [string, string]] : []),
    ...(opts.supplierFeeShare != null ? [['Fee share (supplier)', money(ccy, opts.supplierFeeShare)] as [string, string]] : []),
    ...(opts.netProceeds != null ? [['Indicative net to supplier', money(ccy, opts.netProceeds)] as [string, string]] : []),
  ]);

  signatureBlock(doc, opts.signatureImage);
  issuedLine(doc);
  finish(doc);

  const buffer = await done;
  return storeFile({
    orgId: opts.orgId,
    originalName: `IOUX-Purchase-Note-${opts.iouRegistryId}.pdf`,
    buffer,
    mimeType: 'application/pdf',
  });
}

export async function generateAssignmentLetter(opts: {
  orgId: string;
  iouRegistryId: string;
  parties: string;
  assignmentId: string;
  signatureHash?: string;
  standingOrderRef?: string | null;
  standingOrderBank?: string | null;
  commitmentAckAt?: string | Date | null;
}): Promise<{ url: string; key: string }> {
  const doc = newDoc(`Assignment Letter — ${opts.iouRegistryId}`);
  const done = bufferFromDoc(doc);

  drawHeaderBar(doc, {
    title: 'Assignment Letter',
    subtitle: 'Notice of assignment of a trade receivable recorded on the IOU Exchange registry.',
    docCode: 'DOC / ASSIGNMENT',
    refLine: opts.iouRegistryId,
  });

  section(doc, 'Assignment particulars');
  kv(doc, [
    ['IOU registry ID', opts.iouRegistryId],
    ['Assignment ID', opts.assignmentId],
    ['Parties', opts.parties],
    ...(opts.signatureHash ? [['Signature hash', opts.signatureHash] as [string, string]] : []),
    ...(opts.commitmentAckAt
      ? [['Obligor commitment acknowledged', fmtWhen(opts.commitmentAckAt) || String(opts.commitmentAckAt)] as [string, string]]
      : []),
    ...(opts.standingOrderRef ? [['Standing-order reference', opts.standingOrderRef] as [string, string]] : []),
    ...(opts.standingOrderBank ? [['Standing-order bank', opts.standingOrderBank] as [string, string]] : []),
  ]);

  doc.moveDown(0.3);
  doc.fillColor(BRAND.ink).font('Helvetica').fontSize(8.5)
    .text(
      'IOU Exchange records assignment and related bank references for workflow and reconciliation. It does not execute bank standing orders or transmit funds.',
      { width: doc.page.width - MARGIN.left - MARGIN.right },
    );

  issuedLine(doc);
  finish(doc);

  const buffer = await done;
  return storeFile({
    orgId: opts.orgId,
    originalName: `IOUX-Assignment-Letter-${opts.iouRegistryId}.pdf`,
    buffer,
    mimeType: 'application/pdf',
  });
}

export async function generatePaymentReceipt(opts: {
  orgId: string;
  iouRegistryId: string;
  invoiceNumber?: string | null;
  buyerName?: string;
  supplierName?: string;
  spvName?: string;
  currency?: string;
  amountPaid: number;
  outstandingBalance: number;
  reference?: string;
  paymentMethod?: string;
  issueDate?: string;
  dueDate?: string;
  kind?: 'repayment' | 'disbursement';
  signatureImage?: Buffer | null;
}): Promise<{ url: string; key: string }> {
  const doc = newDoc(`${opts.kind === 'disbursement' ? 'Disbursement' : 'Payment'} Receipt — ${opts.iouRegistryId}`);
  const done = bufferFromDoc(doc);
  const ccy = opts.currency || 'KES';
  const isDisburse = opts.kind === 'disbursement';

  drawHeaderBar(doc, {
    title: isDisburse ? 'Disbursement Receipt' : 'Payment Receipt',
    subtitle: isDisburse
      ? 'Official record of SPV disbursement to the supplier against a purchased receivable.'
      : 'Official record of a repayment reported to the IOU Exchange registry.',
    docCode: isDisburse ? 'DOC / DISBURSEMENT' : 'DOC / RECEIPT',
    refLine: opts.iouRegistryId,
  });

  section(doc, 'Instrument and parties');
  kv(doc, [
    ['IOU registry ID', opts.iouRegistryId],
    ...(opts.invoiceNumber ? [['Invoice number', opts.invoiceNumber] as [string, string]] : []),
    ...(opts.buyerName ? [['Buyer (obligor)', opts.buyerName] as [string, string]] : []),
    ...(opts.supplierName ? [['Supplier', opts.supplierName] as [string, string]] : []),
    ...(opts.spvName ? [['SPV', opts.spvName] as [string, string]] : []),
    ...(opts.issueDate ? [['Issue date', opts.issueDate] as [string, string]] : []),
    ...(opts.dueDate ? [['Due date', opts.dueDate] as [string, string]] : []),
  ]);

  section(doc, 'Settlement amounts');
  amountBand(doc, [
    [isDisburse ? 'Amount disbursed' : 'Amount recorded', money(ccy, opts.amountPaid)],
    [
      isDisburse ? 'Buyer obligation outstanding' : 'Outstanding after this record',
      money(ccy, opts.outstandingBalance),
    ],
  ]);

  if (opts.paymentMethod || opts.reference) {
    section(doc, 'References');
    kv(doc, [
      ...(opts.paymentMethod ? [['Method / rail', opts.paymentMethod] as [string, string]] : []),
      ...(opts.reference ? [['Transaction reference', opts.reference] as [string, string]] : []),
    ]);
  }

  doc.moveDown(0.15);
  doc.fillColor(BRAND.slate).font('Helvetica').fontSize(7.5)
    .text('Cash movement is executed by the licensed settlement partner / PSP. This document is a registry receipt for reconciliation and audit.');

  signatureBlock(doc, opts.signatureImage);
  issuedLine(doc);
  finish(doc);

  const buffer = await done;
  const prefix = isDisburse ? 'IOUX-Disbursement-Receipt' : 'IOUX-Payment-Receipt';
  return storeFile({
    orgId: opts.orgId,
    originalName: `${prefix}-${opts.iouRegistryId}.pdf`,
    buffer,
    mimeType: 'application/pdf',
  });
}

export async function generateRegistryInvoice(opts: {
  iouRegistryId: string;
  invoiceNumber?: string | null;
  buyerName: string;
  supplierName: string;
  currency?: string;
  faceValue: number;
  issueDate?: string | null;
  dueDate?: string | null;
  status: string;
  lineItems?: { description?: string; name?: string; quantity?: number; amount?: number }[] | null;
}): Promise<Buffer> {
  const doc = newDoc(`Registered Invoice — ${opts.iouRegistryId}`);
  const done = bufferFromDoc(doc);
  const ccy = opts.currency || 'KES';

  drawHeaderBar(doc, {
    title: 'Registered Invoice',
    subtitle: 'Registry copy of the originating trade receivable instrument.',
    docCode: 'DOC / INVOICE',
    refLine: opts.iouRegistryId,
  });

  section(doc, 'Instrument');
  kv(doc, [
    ['Registry ID', opts.iouRegistryId],
    ...(opts.invoiceNumber ? [['Invoice number', opts.invoiceNumber] as [string, string]] : []),
    ['Supplier', opts.supplierName],
    ['Buyer', opts.buyerName],
    ['Status', opts.status],
    ...(opts.issueDate ? [['Issue date', opts.issueDate] as [string, string]] : []),
    ...(opts.dueDate ? [['Due date', opts.dueDate] as [string, string]] : []),
  ]);

  amountBand(doc, [['Face value', money(ccy, opts.faceValue)]]);

  if (opts.lineItems?.length) {
    section(doc, 'Line items');
    kv(doc, opts.lineItems.map((item) => {
      const label = item.description || item.name || 'Line';
      const qty = item.quantity != null ? ` x ${item.quantity}` : '';
      const amount = item.amount != null ? money(ccy, Number(item.amount)) : '-';
      return [`${label}${qty}`, amount] as [string, string];
    }));
  }

  issuedLine(doc);
  finish(doc);
  return done;
}

export async function generatePackageSummary(opts: {
  orgId: string;
  packageRef: string;
  packageId: string;
  status: string;
  totalFaceValue: number;
  totalPurchasePrice: number;
  itemCount: number;
  nseReference?: string | null;
}): Promise<{ url: string; key: string }> {
  const doc = newDoc(`Package Summary — ${opts.packageRef}`);
  const done = bufferFromDoc(doc);

  drawHeaderBar(doc, {
    title: 'Package Summary',
    subtitle: 'Capital-markets packaging summary for assigned receivables on the IOU Exchange registry.',
    docCode: 'DOC / PACKAGE',
    refLine: opts.packageRef,
  });

  section(doc, 'Package');
  kv(doc, [
    ['Package reference', opts.packageRef],
    ['Package ID', opts.packageId],
    ['Status', opts.status],
    ['Receivables count', String(opts.itemCount)],
    ...(opts.nseReference ? [['NSE reference', opts.nseReference] as [string, string]] : []),
  ]);

  amountBand(doc, [
    ['Total face value', money('KES', opts.totalFaceValue)],
    ['Total purchase price', money('KES', opts.totalPurchasePrice)],
  ]);

  issuedLine(doc);
  finish(doc);

  const buffer = await done;
  return storeFile({
    orgId: opts.orgId,
    originalName: `IOUX-Package-Summary-${opts.packageRef}.pdf`,
    buffer,
    mimeType: 'application/pdf',
  });
}
