import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const windowsScript = fileURLToPath(new URL('./ocr.ps1', import.meta.url));
let activeOcr = 0;

export async function readScannedPages(buffer, mime) {
  const pdf = mime === 'application/pdf';
  const extension = pdf ? '.pdf' : mime === 'image/jpeg' ? '.jpg' : '.png';
  const options = { windowsHide: true, timeout: 45_000, maxBuffer: 384_000, encoding: 'utf8' };
  if (activeOcr >= 2) {
    throw Object.assign(new Error('OCR is busy. Try again in a moment.'), { status: 503 });
  }
  activeOcr++;
  let folder;
  try {
    folder = await mkdtemp(join(tmpdir(), 'vitanexus-report-'));
    const inputPath = join(folder, 'report' + extension);
    await writeFile(inputPath, buffer);
    if (process.platform === 'win32') {
      const { stdout } = await run('powershell.exe', [
        '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned',
        '-File', windowsScript, '-InputPath', inputPath, '-Kind', pdf ? 'pdf' : 'image',
      ], options);
      const pages = JSON.parse(stdout.trim());
      if (!Array.isArray(pages) || pages.some((page) => typeof page !== 'string')) throw Error('Invalid OCR output.');
      return pages;
    }
    if (pdf) {
      const info = await run('pdfinfo', [inputPath], options);
      const count = Number(info.stdout.match(/^Pages:\s+(\d+)/m)?.[1]);
      if (!Number.isInteger(count) || count < 1 || count > 12) throw Error('Invalid or oversized PDF.');
      const prefix = join(folder, 'page');
      await run('pdftoppm', ['-png', '-scale-to', '2000', inputPath, prefix], options);
      const pages = [];
      for (let page = 1; page <= count; page++) {
        const png = prefix + '-' + String(page).padStart(String(count).length, '0') + '.png';
        const { stdout } = await run('tesseract', [png, 'stdout', '-l', 'eng'], options);
        pages.push(stdout);
      }
      return pages;
    }
    const { stdout } = await run('tesseract', [inputPath, 'stdout', '-l', 'eng'], options);
    return [stdout];
  } catch (error) {
    if (process.env.NODE_ENV !== 'production' && error.code === 'ENOENT') {
      throw Object.assign(new Error('OCR tools are unavailable on this server. Upload a text report or a text-based PDF.'), { status: 503 });
    }
    throw Object.assign(new Error('OCR could not read this file. Try a clear image, a smaller unlocked PDF, or a text report.'), { status: 422, cause: error });
  } finally {
    activeOcr--;
    if (folder) await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}
