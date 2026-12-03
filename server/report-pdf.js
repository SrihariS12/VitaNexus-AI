import { inflateSync } from 'node:zlib';

const maxInflatedStream = 3 * 1024 * 1024;
export const maxPdfPages = 12;

function references(value) {
  return [...value.matchAll(/(\d+)\s+(\d+)\s+R\b/g)].map((m) => m[1] + ':' + m[2]);
}

function property(document, key) {
  return document.match(new RegExp('/' + key + '\\s*(\\[[^\\]]*\\]|\\d+\\s+\\d+\\s+R\\b)'))?.[1] ?? '';
}

function decodeStream(object, objects) {
  const start = /\bstream(\r\n|\r|\n)/.exec(object);
  if (!start) return null;
  const dictionary = object.slice(0, start.index);
  const lengthRef = references(property(dictionary, 'Length'))[0];
  const size = lengthRef
    ? Number(objects.get(lengthRef)?.trim())
    : Number(dictionary.match(/\/Length\s+(\d+)\b/)?.[1]);
  const dataStart = start.index + start[0].length;
  if (!Number.isSafeInteger(size) || size < 0 || size > object.length - dataStart) return null;
  const stream = object.slice(dataStart, dataStart + size);
  if (!/\/Filter\b/.test(dictionary)) return stream;
  if (!/\/Filter\s*(?:\/FlateDecode\b|\[\s*\/FlateDecode\s*\])/.test(dictionary)) return null;
  try {
    return inflateSync(Buffer.from(stream, 'latin1'), { maxOutputLength: maxInflatedStream }).toString('latin1');
  } catch {
    return null;
  }
}

function pdfString(bytes) {
  if (bytes[0] === 0xfe && bytes[1] === 0xff && bytes.length % 2 === 0) {
    return Buffer.from(bytes.slice(2)).swap16().toString('utf16le');
  }
  return new TextDecoder('windows-1252').decode(Uint8Array.from(bytes));
}

function tokenize(content) {
  const tokens = [];
  const substitutions = { n: 10, r: 13, t: 9, b: 8, f: 12 };
  let index = 0;
  while (index < content.length) {
    const char = content[index];
    if (/\s/.test(char)) { index++; continue; }
    if (char === '%') {
      while (index < content.length && !/[\r\n]/.test(content[index])) index++;
      continue;
    }
    if (char === '(') {
      const bytes = [];
      let depth = 1;
      while (++index < content.length) {
        const current = content[index];
        if (current === '\\') {
          const escaped = content[++index];
          if (escaped === '\r' && content[index + 1] === '\n') { index++; continue; }
          if (escaped === '\r' || escaped === '\n' || escaped === undefined) continue;
          if (/[0-7]/.test(escaped)) {
            const octal = content.slice(index, index + 3).match(/^[0-7]{1,3}/)[0];
            bytes.push(parseInt(octal, 8) & 255);
            index += octal.length - 1;
          } else {
            bytes.push(substitutions[escaped] ?? escaped.charCodeAt(0));
          }
          continue;
        }
        if (current === '(') depth++;
        if (current === ')' && --depth === 0) break;
        bytes.push(current.charCodeAt(0));
      }
      tokens.push({ text: pdfString(bytes) });
      index++;
      continue;
    }
    if (char === '<' && content[index + 1] !== '<') {
      const end = content.indexOf('>', index + 1);
      if (end === -1) break;
      const hex = content.slice(index + 1, end).replace(/\s/g, '');
      if (/^[\da-f]+$/i.test(hex)) {
        tokens.push({ text: pdfString([...Buffer.from(hex.length % 2 ? hex + '0' : hex, 'hex')]) });
      }
      index = end + 1;
      continue;
    }
    if ('[]<>(){}'.includes(char)) { tokens.push(char); index++; continue; }
    const start = index++;
    while (index < content.length && !/[\s()[\]<>{}%/]/.test(content[index])) index++;
    tokens.push(content.slice(start, index));
  }
  return tokens;
}

function readText(content) {
  const lines = [];
  let line = '';
  let insideText = false;
  let operands = [];
  let previousY;
  function newLine() {
    if (line.trim()) lines.push(line.trim());
    line = '';
  }
  for (const token of tokenize(content)) {
    if (token === 'BT') { insideText = true; operands = []; previousY = undefined; continue; }
    if (!insideText) continue;
    if (token === 'ET') { insideText = false; newLine(); continue; }
    if (typeof token === 'object' || /^-?(?:\d*\.?\d+)$/.test(token) || '[]'.includes(token)) {
      operands.push(token);
      continue;
    }
    if (['Td', 'TD', 'T*'].includes(token)) {
      if (token === 'T*' || Number(operands.at(-1)) !== 0) newLine();
      else if (Number(operands.at(-2)) > 3 && line && !line.endsWith(' ')) line += ' ';
    }
    if (token === 'Tm') {
      const y = Number(operands.at(-1));
      if (previousY !== undefined && Math.abs(previousY - y) > 2) newLine();
      else if (line && !line.endsWith(' ')) line += ' ';
      previousY = y;
    }
    if (token === "'" || token === '"') newLine();
    if (['Tj', 'TJ', "'", '"'].includes(token)) {
      for (const part of operands) {
        if (typeof part === 'object') line += part.text;
        else if (token === 'TJ' && Number(part) < -160 && !line.endsWith(' ')) line += ' ';
      }
    }
    operands = [];
  }
  newLine();
  return lines.join('\n');
}

export function extractPdfPages(buffer) {
  const file = buffer.toString('latin1');
  if (/\/Encrypt\b/.test(file)) throw Object.assign(new Error('Upload an unlocked copy of this PDF.'), { status: 422 });
  const objects = new Map();
  for (const match of file.matchAll(/(?:^|[\r\n])[\t ]*(\d+)\s+(\d+)\s+obj\b([\s\S]*?)\bendobj\b/g)) {
    objects.set(match[1] + ':' + match[2], match[3]);
  }
  const catalog = [...objects.values()].find((object) => /\/Type\s*\/Catalog\b/.test(object));
  const root = catalog && references(property(catalog, 'Pages'))[0];
  const pages = [];
  const visited = new Set();
  function visit(id) {
    if (visited.has(id) || visited.size >= 1000 || pages.length > maxPdfPages) return;
    visited.add(id);
    const object = objects.get(id);
    if (!object) return;
    if (/\/Type\s*\/Page\b/.test(object)) pages.push(object);
    else for (const child of references(property(object, 'Kids'))) visit(child);
  }
  if (root) visit(root);
  if (pages.length > maxPdfPages) {
    throw Object.assign(new Error('Upload a PDF report with up to 12 pages.'), { status: 413 });
  }
  // Composite fonts and custom encodings need a PDF renderer to map glyphs safely.
  const needsRenderer = /\/(?:ToUnicode|Differences)\b|\/Subtype\s*\/Type0\b/.test(file);
  return pages.map((page) => {
    const ids = references(property(page, 'Contents'));
    if (needsRenderer || ids.length === 0 || ids.length > 30) return '';
    const streams = ids.map((id) => decodeStream(objects.get(id) ?? '', objects));
    if (streams.some((stream) => stream === null || /\b(?:Do|BI)\b/.test(stream))) return '';
    return streams.map(readText).join('\n');
  });
}
