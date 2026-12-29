import { zlibSync } from 'fflate';

/** One image as a 1-bit raster: `height` rows of `ceil(width / 8)` bytes, a set bit prints black, like ^GF. */
export interface PdfRaster {
  width: number;
  height: number;
  mono: Uint8Array;
}

/** One label on a page, positioned from the page's top-left in millimetres. */
export interface PdfPlacedRaster extends PdfRaster {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

/** Existing one-raster-per-page output. */
export interface PdfPage extends PdfRaster {
  widthMm: number;
  heightMm: number;
}

/** A page containing multiple independently positioned label images. */
export interface PdfSheetPage {
  widthMm: number;
  heightMm: number;
  images: readonly PdfPlacedRaster[];
}

export type PdfDocumentPage = PdfPage | PdfSheetPage;

export interface PdfMeta {
  producer: string;
  title?: string;
  subject?: string;
}

const PT_PER_MM = 72 / 25.4;
const encoder = new TextEncoder();

/** A text string: escaped ASCII when that suffices, else UTF-16BE with a byte-order mark as a hex string. */
function literal(text: string): string {
  if (/^[\x20-\x7e]*$/.test(text)) return `(${text.replace(/[\\()]/g, (c) => `\\${c}`)})`;
  const units: string[] = ['FEFF'];
  for (let i = 0; i < text.length; i++) units.push(text.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'));
  return `<${units.join('')}>`;
}

function pt(mm: number): string {
  return (Math.round(mm * PT_PER_MM * 100) / 100).toString();
}

/** DeviceGray reads a set bit as white, so the rows flip before they are written. */
function invert(mono: Uint8Array): Uint8Array {
  const out = new Uint8Array(mono.length);
  for (let i = 0; i < mono.length; i++) out[i] = ~(mono[i] ?? 0) & 0xff;
  return out;
}

interface PageImage {
  raster: PdfRaster;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

function pageImages(page: PdfDocumentPage): PageImage[] {
  if ("images" in page) {
    return page.images.map(({ xMm, yMm, widthMm, heightMm, ...raster }) => ({
      raster,
      xMm,
      yMm,
      widthMm,
      heightMm,
    }));
  }
  return [{ raster: page, xMm: 0, yMm: 0, widthMm: page.widthMm, heightMm: page.heightMm }];
}

function validateRaster(raster: PdfRaster): void {
  if (
    !Number.isInteger(raster.width) ||
    raster.width <= 0 ||
    !Number.isInteger(raster.height) ||
    raster.height <= 0
  ) {
    throw new Error("an image needs a positive integer width and height in pixels");
  }
  if (raster.mono.length !== Math.ceil(raster.width / 8) * raster.height) {
    throw new Error("raster length does not match its dimensions");
  }
}

/** A minimal PDF 1.4 with Flate-compressed 1-bit label images and exact xref offsets. */
export function writePdf(pages: readonly PdfDocumentPage[], meta: PdfMeta): Uint8Array {
  if (pages.length === 0) throw new Error('a PDF needs at least one page');
  for (const p of pages) {
    if (!Number.isFinite(p.widthMm) || p.widthMm <= 0 || !Number.isFinite(p.heightMm) || p.heightMm <= 0) {
      throw new Error('a page needs a positive width and height in millimetres');
    }
    for (const image of pageImages(p)) {
      validateRaster(image.raster);
      if (
        !Number.isFinite(image.xMm) ||
        !Number.isFinite(image.yMm) ||
        !Number.isFinite(image.widthMm) ||
        image.widthMm <= 0 ||
        !Number.isFinite(image.heightMm) ||
        image.heightMm <= 0 ||
        image.xMm < 0 ||
        image.yMm < 0 ||
        image.xMm + image.widthMm > p.widthMm + 1e-6 ||
        image.yMm + image.heightMm > p.heightMm + 1e-6
      ) {
        throw new Error('an image placement must fit within its page');
      }
    }
  }
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (bytes: Uint8Array): void => {
    chunks.push(bytes);
    length += bytes.length;
  };
  const text = (s: string): void => push(encoder.encode(s));
  const object = (n: number, body: string, stream?: Uint8Array): void => {
    offsets[n] = length;
    text(`${n} 0 obj\n${body}\n`);
    if (stream) {
      text('stream\n');
      push(stream);
      text('\nendstream\n');
    }
    text('endobj\n');
  };

  // Binary comment after the header, so transfer tools treat the file as binary.
  push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  let nextObjectId = 4;
  const pagePlans = pages.map((page) => {
    const images = pageImages(page).map((image) => ({ ...image, objectId: nextObjectId++ }));
    const pageId = nextObjectId++;
    const contentId = nextObjectId++;
    return { page, images, pageId, contentId };
  });
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Kids [${pagePlans.map(({ pageId }) => `${pageId} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  const info = [`/Producer ${literal(meta.producer)}`, meta.title === undefined ? '' : `/Title ${literal(meta.title)}`, meta.subject === undefined ? '' : `/Subject ${literal(meta.subject)}`]
    .filter((s) => s !== '')
    .join(' ');
  object(3, `<< ${info} >>`);
  pagePlans.forEach(({ page, images, pageId, contentId }) => {
    const w = pt(page.widthMm);
    const h = pt(page.heightMm);
    const resources = images.map(({ objectId }, i) => `/Im${i} ${objectId} 0 R`).join(' ');
    object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << ${resources} >> >> /Contents ${contentId} 0 R >>`);
    const commands = images.map((image, i) => {
      const x = pt(image.xMm);
      const y = pt(page.heightMm - image.yMm - image.heightMm);
      const imageWidth = pt(image.widthMm);
      const imageHeight = pt(image.heightMm);
      return `q ${imageWidth} 0 0 ${imageHeight} ${x} ${y} cm /Im${i} Do Q`;
    });
    images.forEach(({ raster, objectId }) => {
      const compressed = zlibSync(invert(raster.mono));
      object(
        objectId,
        `<< /Type /XObject /Subtype /Image /Width ${raster.width} /Height ${raster.height} /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /FlateDecode /Length ${compressed.length} >>`,
        compressed,
      );
    });
    const content = encoder.encode(commands.join('\n'));
    object(contentId, `<< /Length ${content.length} >>`, content);
  });

  const count = nextObjectId;
  const xref = length;
  text(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) text(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  text(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
