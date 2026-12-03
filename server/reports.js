import { extname } from 'node:path';
import { extractPdfPages } from './report-pdf.js';
import { readScannedPages } from './report-ocr.js';
import { classifyResult, isValidUnit } from './report-values.js';
export { explainReport } from './report-explanation.js';
export { classifyResult } from './report-values.js';

export const maxReportBytes = 5 * 1024 * 1024;
const maxRows = 200;
const decimal = '[+-]?(?:\\d{1,8}(?:\\.\\d{1,8})?|\\.\\d{1,8})';
const singular = new RegExp('^' + decimal + '$');
const interval = new RegExp('^(' + decimal + ')\\s*(?:-|–|—|\\bto\\b)\\s*(' + decimal + ')$', 'i');
const inclusiveLimit = new RegExp('^(<=|>=|≤|≥)\\s*(' + decimal + ')$');
const reportHeader = /^(?:patient|collection|report |date|specimen|clinic|laboratory|accession|received|sample |reference |doctor|provider|test(?: name)?$|synthetic |page |result|notes?)/i;
const unsupportedValue = /^(?:[<>≤≥]=?\s*\d[\d.]*|n\/a|pending|not reported|—|–|-)$/i;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function fileType(name, buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw httpError(400, 'The uploaded report is empty.');
  if (buffer.length > maxReportBytes) throw httpError(413, 'Upload a report under 5 MB.');
  const extension = extname(name).toLowerCase();
  if (extension === '.pdf' && buffer.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (extension === '.png' && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (['.jpg', '.jpeg'].includes(extension) && buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
  if (extension === '.txt' && !buffer.includes(0)) {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      return 'text/plain';
    } catch {
      throw httpError(415, 'Save your text report using UTF-8 encoding.');
    }
  }
  throw httpError(415, 'Choose a valid PDF, JPG, PNG, or UTF-8 text report.');
}

function parseReference(input, unit) {
  let reference = input.trim();
  const unitIsPrinted = unit && reference.toLowerCase().endsWith(' ' + unit.toLowerCase());
  if (unitIsPrinted) reference = reference.slice(0, -(unit.length + 1)).trim();
  const range = reference.match(interval);
  if (range) return { low: Number(range[1]), high: Number(range[2]) };
  const limit = reference.match(inclusiveLimit);
  if (limit) return /^(?:>=|≥)$/.test(limit[1])
    ? { low: Number(limit[2]), high: null }
    : { low: null, high: Number(limit[2]) };
  return { low: null, high: null };
}

function splitColumns(line) {
  for (const separator of [/\s*\|\s*/, /\t+/, / {2,}/]) {
    const columns = line.split(separator).map((column) => column.trim());
    if (columns.length >= 3 && columns.length <= 5) {
      if (columns.length === 5 && /^(?:high|low|h|l|\*)$/i.test(columns[2])) columns.splice(2, 1);
      if (columns.length === 5 && /^(?:high|low|h|l|\*)$/i.test(columns[4])) columns.pop();
      if (columns.length === 4) return columns;
      if (columns.length === 3) {
        const valueWithUnit = /^(\S+)\s+(\S+)$/.exec(columns[1]);
        if (valueWithUnit) return [columns[0], valueWithUnit[1], valueWithUnit[2], columns[2]];
        if (columns[2] === '' || isValidUnit(columns[2])) return [...columns, ''];
        return [columns[0], columns[1], '', columns[2]];
      }
    }
  }
  // Image OCR and some PDFs flatten table spacing. Require a numeric result and a separate unit token.
  const flattened = new RegExp('^(.+?)[\\s:]\\s*(' + decimal + ')\\s+(\\S+)(?:\\s+(.*))?$', 'i').exec(line);
  return flattened && isValidUnit(flattened[3]) ? flattened.slice(1).map((value) => value ?? '') : null;
}

export function parseReportText(text, { page = 1, uncertain = false } = {}) {
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    if (rows.length >= maxRows) break;
    const source = raw.trim();
    if (!source || source.length > 800 || reportHeader.test(source)) continue;
    const columns = splitColumns(source);
    if (!columns) continue;
    const [name, printedValue, printedUnit, reference] = columns;
    const displayName = name.replace(/:$/, '').trim();
    if (displayName.length < 2 || displayName.length > 100 || !/\p{L}/u.test(displayName)) continue;
    const valueText = printedValue.replace(/\s+(?:h|l|\*)$/i, '').replace('−', '-');
    if (valueText && !singular.test(valueText) && !unsupportedValue.test(valueText) && !/^[<>~±+-]?\s*\d/.test(valueText)) continue;
    const unit = isValidUnit(printedUnit) ? printedUnit : '';
    const row = {
      name: displayName,
      value: singular.test(valueText) ? Number(valueText) : null,
      unit,
      ...parseReference(reference, unit),
      source: source.slice(0, 800),
      page,
      uncertain,
    };
    rows.push({ ...row, status: classifyResult(row) });
  }
  return rows;
}

export async function extractReport({ name, buffer }) {
  const mime = fileType(name, buffer);
  let method = 'text';
  let pages;
  if (mime === 'text/plain') {
    const text = new TextDecoder().decode(buffer);
    pages = [{ text, uncertain: false }];
  } else if (mime === 'application/pdf') {
    const direct = extractPdfPages(buffer);
    if (direct.length && direct.every((page) => page.trim())) {
      method = 'pdf-text';
      pages = direct.map((text) => ({ text, uncertain: false }));
    } else {
      try {
        const scanned = await readScannedPages(buffer, mime);
        method = direct.some((page) => page.trim()) ? 'pdf-mixed' : 'pdf-ocr';
        pages = scanned.map((text, index) => direct[index]?.trim()
          ? { text: direct[index], uncertain: false }
          : { text, uncertain: true });
      } catch (error) {
        if (!direct.some((page) => page.trim())) throw error;
        method = 'pdf-mixed';
        pages = direct.map((page) => ({
          text: page.trim() ? page : '[OCR could not read this page. Review the original report.]',
          uncertain: !page.trim(),
        }));
      }
    }
  } else {
    method = 'image-ocr';
    pages = (await readScannedPages(buffer, mime)).map((text) => ({ text, uncertain: true }));
  }
  const limit = 128_000;
  const text = pages.map((page, index) => pages.length === 1 ? page.text : 'Page ' + (index + 1) + '\n' + page.text).join('\n\n').slice(0, limit);
  if (!text.trim()) throw httpError(422, 'No readable text was found. Try a clearer image or a text-based report.');
  const results = pages.flatMap((entry, index) => parseReportText(entry.text.slice(0, limit), {
    page: index + 1, uncertain: entry.uncertain,
  })).slice(0, maxRows);
  const directText=pages.filter(page=>!page.uncertain).map(page=>page.text).join('\n');
  const rawDate=/^(?:report date|collection date|date of report)\s*:\s*(\d{4}-\d{2}-\d{2})\s*$/im.exec(directText)?.[1];
  const parsedDate=Date.parse(rawDate);
  const reportedOn=Number.isFinite(parsedDate)&&new Date(parsedDate).toISOString().slice(0,10)===rawDate?rawDate:null;
  const reportName=/^(?:report title|report name)\s*:\s*([^\r\n]{2,160})/im.exec(directText)?.[1].trim()||null;
  return { mime, text, method, results, reportedOn, reportName };
}
