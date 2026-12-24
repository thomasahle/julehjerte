import { jsPDF } from 'jspdf';
import type { BezierSegment, HeartDesign, Vec } from '$lib/types/heart';
import { prerenderHeartImages } from './heartRenderer';
import { SITE_DOMAIN } from '$lib/config';
import { paintsAsChord } from '$lib/rendering/heartPaint';
import { inferOverlapRect as inferOverlapRectShared } from '$lib/utils/overlapRect';
import { templateSegments } from '$lib/utils/templateSvg';
import { markStrokes, type PlacedMark } from '$lib/utils/orientationMarks';
import { heartFileStem, slugify } from '$lib/utils/slug';
import { t, type Language } from '$lib/i18n';
import { SHEETS, type SheetSize } from '$lib/laser/sheet';
import { designPrintSettings, sheetSize } from './designPrint';
import {
  RULER_MM,
  RULER_UP_MM,
  RULER_X_MM,
  hasRuler,
  planTemplatePages,
  templateEar,
  templateLabel,
  templatePicturePixels,
  templatePieces,
  TEMPLATE_HEADER_MM,
  TEMPLATE_LABEL_BASELINE_MM,
  TEMPLATE_LABEL_PT
} from './plan';

function inferOverlapRect(design: HeartDesign) {
  const rect = inferOverlapRectShared(design.fingers, design.gridSize);
  return {
    overlapLeft: rect.left,
    overlapTop: rect.top,
    overlapWidth: rect.width,
    overlapHeight: rect.height
  };
}

// Draw a cut, in template units, as one path of the cut's own curves (a straight piece as a line; `side`: the
// square's side, for telling one): a printer draws a cubic exactly, and the file says each piece once.
function drawCut(
  pdf: jsPDF,
  segments: BezierSegment[],
  offsetX: number,
  offsetY: number,
  scale: number,
  side: number
) {
  const at = (p: Vec): Vec => ({ x: offsetX + p.x * scale, y: offsetY + p.y * scale });
  // jsPDF's `lines` takes each piece relative to where the one before it ended.
  let start: Vec | undefined, last: Vec | undefined, pieces: number[][] = [];
  const stroke = () => { if (start && pieces.length) pdf.lines(pieces, start.x, start.y, [1, 1], 'S', false); pieces = []; };
  for (const seg of segments) {
    const p0 = at(seg.p0), p1 = at(seg.p1), p2 = at(seg.p2), p3 = at(seg.p3);
    // A cut is drawn whole; where its pieces do not meet, a new path begins.
    if (!last || Math.hypot(p0.x - last.x, p0.y - last.y) > 1e-6) { stroke(); start = p0; }
    pieces.push(paintsAsChord(seg.p0, seg.p1, seg.p2, seg.p3, side)
      ? [p3.x - p0.x, p3.y - p0.y]
      : [p1.x - p0.x, p1.y - p0.y, p2.x - p0.x, p2.y - p0.y, p3.x - p0.x, p3.y - p0.y]);
    last = p3;
  }
  stroke();
}

// Draw a circular arc as cubics, a quarter turn at the most each: off the circle by under 0.03% of its radius.
function drawArc(
  pdf: jsPDF,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  offsetX: number,
  offsetY: number,
  scale: number
) {
  const count = Math.max(1, Math.ceil(Math.abs(endAngle - startAngle) / (Math.PI / 2) - 1e-9)), step = (endAngle - startAngle) / count;
  const handle = (4 / 3) * Math.tan(step / 4) * radius * scale, r = radius * scale;
  const point = (angle: number): Vec => ({ x: offsetX + cx * scale + r * Math.cos(angle), y: offsetY + cy * scale + r * Math.sin(angle) });
  const pieces: number[][] = [];
  for (let i = 0; i < count; i++) {
    const a = startAngle + i * step, b = a + step, from = point(a), to = point(b);
    pieces.push([
      -handle * Math.sin(a), handle * Math.cos(a),
      to.x - from.x + handle * Math.sin(b), to.y - from.y - handle * Math.cos(b),
      to.x - from.x, to.y - from.y
    ]);
  }
  const first = point(startAngle);
  pdf.lines(pieces, first.x, first.y, [1, 1], 'S', false);
}

/**
 * The orientation marks ($lib/utils/orientationMarks) on a template drawn at
 * (offsetX, offsetY) and `scale` mm per unit: thin crosses in the template's
 * own black, ⊗ with its circle. Nothing for a heart that needs none.
 */
function drawMarks(pdf: jsPDF, marks: readonly PlacedMark[], offsetX: number, offsetY: number, scale: number) {
  if (!marks.length) return;
  pdf.setDrawColor(0);
  pdf.setLineWidth(0.2);
  for (const mark of marks) {
    const at = (p: Vec) => ({ x: offsetX + p.x * scale, y: offsetY + p.y * scale });
    for (const [a, b] of markStrokes(mark)) {
      const p = at(a);
      const q = at(b);
      pdf.line(p.x, p.y, q.x, q.y);
    }
    if (mark.kind === 'circled') {
      const c = at(mark);
      pdf.circle(c.x, c.y, mark.r * scale, 'S');
    }
  }
}

// Draw a single lobe template with its top-left corner (the ear's bounding
// box) at (offsetX, offsetY), at `scale` mm per template unit, the size the
// visitor chose.
function drawLobeTemplateAt(
  pdf: jsPDF,
  design: HeartDesign,
  lobe: 'left' | 'right',
  offsetX: number,
  offsetY: number,
  scale: number
) {
  const rect = inferOverlapRect(design);
  const overlapWidth = rect.overlapWidth;
  const overlapHeight = rect.overlapHeight;
  const earRadius = lobe === 'left' ? overlapHeight / 2 : overlapWidth / 2;
  const bodyWidth = lobe === 'left' ? overlapHeight : overlapWidth;
  const bodyHeight = lobe === 'left' ? overlapWidth : overlapHeight;
  const templateWidth = bodyWidth;
  const templateHeight = bodyHeight + earRadius;
  const scaledWidth = templateWidth * scale;
  const scaledHeight = templateHeight * scale;

  // Transform coordinates: we want vertical template with ear at top
  // Original left lobe: ear on left, fold on bottom
  // Original right lobe: ear on top, fold on left
  // Target: ear on top, fold on bottom

  pdf.setDrawColor(0);
  pdf.setLineWidth(0.3);
  // A cut is one path now: its corners are rounded off at the line's own width, not drawn out to a point.
  pdf.setLineJoin('round');

  if (lobe === 'left') {
    // Transform left lobe: rotate 90° counterclockwise
    // Original: ear at left (x=squareLeft), fold at bottom
    // Target: ear at top, fold at bottom

    // Draw outline - ear at top
    // Semicircle at top (center at bottom of arc, arc extends upward)
    drawArc(
      pdf,
      0,
      earRadius,
      earRadius,
      Math.PI,
      2 * Math.PI,
      offsetX + scaledWidth / 2,
      offsetY,
      scale
    );

    // Left edge
    pdf.line(
      offsetX,
      offsetY + earRadius * scale,
      offsetX,
      offsetY + scaledHeight
    );

    // Right edge
    pdf.line(
      offsetX + scaledWidth,
      offsetY + earRadius * scale,
      offsetX + scaledWidth,
      offsetY + scaledHeight
    );

    // Bottom edge (fold line - dashed)
    pdf.setLineDashPattern([2, 1], 0);
    pdf.line(
      offsetX,
      offsetY + scaledHeight,
      offsetX + scaledWidth,
      offsetY + scaledHeight
    );
    pdf.setLineDashPattern([], 0);

    // Draw cut lines (finger boundaries) - transform from horizontal to vertical
    const leftFingers = design.fingers.filter((f) => f.lobe === 'left');
    for (const finger of leftFingers) {
      const cut = templateSegments(finger.segments, rect.overlapTop, rect.overlapLeft, earRadius, 'left');
      drawCut(pdf, cut, offsetX, offsetY, scale, Math.max(overlapWidth, overlapHeight));
    }
  } else {
    // Right lobe is already oriented correctly (ear at top)
    // Just need to adjust coordinates

    // Semicircle at top (center at bottom of arc, arc extends upward)
    drawArc(
      pdf,
      templateWidth / 2,
      earRadius,
      earRadius,
      Math.PI,
      2 * Math.PI,
      offsetX,
      offsetY,
      scale
    );

    // Left edge
    pdf.line(
      offsetX,
      offsetY + earRadius * scale,
      offsetX,
      offsetY + scaledHeight
    );

    // Right edge
    pdf.line(
      offsetX + scaledWidth,
      offsetY + earRadius * scale,
      offsetX + scaledWidth,
      offsetY + scaledHeight
    );

    // Bottom edge (fold line - dashed)
    pdf.setLineDashPattern([2, 1], 0);
    pdf.line(
      offsetX,
      offsetY + scaledHeight,
      offsetX + scaledWidth,
      offsetY + scaledHeight
    );
    pdf.setLineDashPattern([], 0);

    // Draw cut lines (finger boundaries)
    const rightFingers = design.fingers.filter((f) => f.lobe === 'right');
    for (const finger of rightFingers) {
      // Transform to local coordinates
      const cut = templateSegments(finger.segments, rect.overlapTop, rect.overlapLeft, earRadius, 'right');
      drawCut(pdf, cut, offsetX, offsetY, scale, Math.max(overlapWidth, overlapHeight));
    }
  }
}

// ---- The "Hent skabelon" dialog's PDF (docs/redesign/DOWNLOAD.md) ----------

export interface TemplatesPDFOptions {
  /** The heart's width: its wider template's, as the laser export reads it. */
  widthMm: number;
  /** Hearts per design; each heart is two templates. */
  hearts: number;
  /** The page. */
  sheet: SheetSize;
  lang?: Language;
  /** Print the heart's picture in each template's ear. */
  previewImage?: boolean;
  /** The file name's stem for a single heart, in place of its id (`templatesFilename`). */
  fileStem?: string;
  /**
   * The hearts' pictures, PNG data URLs by design id, already drawn. The build
   * passes them for the PDFs it writes ahead (src/routes/skabelon), where
   * there is no browser to draw them in.
   */
  images?: Map<string, string>;
  /** Write the file's streams deflated, as every reader reads them (the default); `false` leaves them to be read as text, for the tests. */
  compress?: boolean;
}

/** jsPDF's own names for the two standard sheets, so a printer sees "A4", not 210 × 297 mm. */
function pageFormat(sheet: SheetSize): { format: string | [number, number]; orientation: 'portrait' | 'landscape' } {
  const same = (a: SheetSize) => a.widthMm === sheet.widthMm && a.heightMm === sheet.heightMm;
  if (same(SHEETS.A4)) return { format: 'a4', orientation: 'portrait' };
  if (same(SHEETS.A3)) return { format: 'a3', orientation: 'portrait' };
  const { A4, A3 } = SHEETS;
  if (same({ widthMm: A4.heightMm, heightMm: A4.widthMm })) return { format: 'a4', orientation: 'landscape' };
  if (same({ widthMm: A3.heightMm, heightMm: A3.widthMm })) return { format: 'a3', orientation: 'landscape' };
  // jsPDF turns [w, h] to match the orientation it is given, so it has to be
  // the one the sheet already has.
  return {
    format: [sheet.widthMm, sheet.heightMm],
    orientation: sheet.widthMm > sheet.heightMm ? 'landscape' : 'portrait'
  };
}

/**
 * The templates at true size: each heart's two folded templates at
 * `widthMm`, laid out by planTemplatePages on as many pages as they take.
 * Every template has the heart's name above it (`templateLabel`, on the paper
 * around it) and, inside its rounded end (`templateEar`), the heart's picture
 * (optionally) and its address; every page has the footer.
 */
export async function generateTemplatesPDF(designs: HeartDesign[], options: TemplatesPDFOptions): Promise<jsPDF> {
  const lang = options.lang ?? 'da';
  const pieces = templatePieces(designs, options.widthMm, options.hearts);
  const plan = planTemplatePages(pieces, { sheet: options.sheet });
  if (!plan.fits) throw new Error('A template is larger than the page.');

  const { format, orientation } = pageFormat(plan.sheet);
  // Three decimals of a point are a third of a micrometre: no number in the file needs sixteen.
  const pdf = new jsPDF({ orientation, unit: 'mm', format, compress: options.compress ?? true, floatPrecision: 3 });

  // One picture per design, rendered for the largest template it appears in;
  // the dialog's preview asks for the same rendering.
  const picture = options.previewImage ?? true;
  const heartImages = !picture
    ? new Map<string, string>()
    : (options.images ?? (await prerenderHeartImages(designs, templatePicturePixels(pieces, lang))));
  // jsPDF's own widths for its Helvetica, in mm, so the address is shrunk
  // only if it really would not fit the ear.
  const measure = (text: string, sizePt: number) =>
    (pdf.getStringUnitWidth(text) * sizePt) / pdf.internal.scaleFactor;

  for (const [pageIndex, placements] of plan.pages.entries()) {
    if (pageIndex > 0) pdf.addPage(format, orientation);

    for (const { index, x, y } of placements) {
      const piece = pieces[index]!;
      // The heart's name above the template, on the paper around it.
      pdf.setFontSize(TEMPLATE_LABEL_PT);
      pdf.setTextColor(0);
      pdf.text(templateLabel(piece, lang), x + piece.widthMm / 2, y + TEMPLATE_LABEL_BASELINE_MM, { align: 'center' });

      const top = y + TEMPLATE_HEADER_MM;
      drawLobeTemplateAt(pdf, piece.design, piece.lobe, x, top, piece.scale);
      drawMarks(pdf, piece.marks, x, top, piece.scale);

      // Inside the rounded end, which no cut crosses and folding keeps whole:
      // a template cut out of the sheet still shows what it is and says where
      // it is from (a sheet often ends up far from the rest — a school, a workshop).
      const imageData = heartImages.get(piece.design.id);
      const ear = templateEar(piece, { picture: picture && imageData !== undefined, measure, lang });
      if (ear.picture && imageData) {
        const { x: px, y: py, size } = ear.picture;
        pdf.addImage(imageData, 'PNG', x + px, top + py, size, size);
      }
      if (ear.address) {
        pdf.setFontSize(ear.address.sizePt);
        pdf.setTextColor(128);
        pdf.text(ear.address.text, x + ear.address.x, top + ear.address.baseline, { align: 'center' });
      }
    }

    pdf.setFontSize(7);
    pdf.setTextColor(128);
    const { widthMm: pageWidth, heightMm: pageHeight } = plan.sheet;
    pdf.text(SITE_DOMAIN, pageWidth / 2, pageHeight - 3, { align: 'center' });
    // Five centimetres to hold a ruler against: a print fitted to the page comes out smaller.
    if (hasRuler(plan.sheet)) {
      const [x, y] = [RULER_X_MM, pageHeight - RULER_UP_MM];
      pdf.setDrawColor(128);
      pdf.setLineWidth(0.25);
      pdf.line(x, y, x + RULER_MM, y);
      for (const end of [x, x + RULER_MM]) pdf.line(end, y - 1, end, y + 1);
      pdf.text(`${RULER_MM / 10} cm`, x + RULER_MM + 2, y + 0.8);
    }
  }

  return pdf;
}

/**
 * "classic-3x3-80mm.pdf": the heart's id (as the laser files are named,
 * `heartFileStem`), or `stem` when the caller names the file otherwise (a
 * heart received by link is named after its name), and the width it was
 * printed at; for several hearts (SELECTION.md) "julehjerter-3-skabeloner.pdf",
 * the count.
 */
export function templatesFilename(
  designs: HeartDesign | readonly HeartDesign[],
  widthMm: number,
  lang: Language = 'da',
  stem?: string
): string {
  const list = Array.isArray(designs) ? (designs as readonly HeartDesign[]) : [designs as HeartDesign];
  if (list.length > 1) return `${t('pdfMultiFilename', lang, { n: list.length })}.pdf`;
  return `${heartFileStem(stem ?? list[0]!.id)}-${widthMm}mm.pdf`;
}

export async function downloadTemplatesPDF(designs: HeartDesign[], options: TemplatesPDFOptions) {
  if (designs.length === 0) return;
  const pdf = await generateTemplatesPDF(designs, options);
  pdf.save(templatesFilename(designs, options.widthMm, options.lang, options.fileStem));
}

/**
 * Tegn's, Mal's and the design page's "Hent PDF": the heart's templates as the
 * "Hent skabelon" dialog prints them, at the width, on the sheet and with the
 * picture the visitor last downloaded with (80 mm on A4 until then), named
 * after the heart. Until 2026-10-22 these buttons printed a page of their own,
 * nine templates to an A4 page, so each came out 51 mm wide, not the 80 mm the
 * guide and the gallery's download give (a user tester's "five centimetres in
 * the top third of the page"). A stored width the sheet cannot take falls back
 * to the dialog's defaults. The design page asks for a wider print where its
 * paper would tear at the visitor's (`widthMm`, see ./designPrint).
 */
export async function downloadDesignPDF(design: HeartDesign, lang: Language = 'da', widthMm?: number) {
  await downloadTemplatesPDF([design], designPDFOptions(design, lang, widthMm));
}

/** What `downloadDesignPDF` prints the heart with. */
export function designPDFOptions(design: HeartDesign, lang: Language = 'da', widthMm?: number): TemplatesPDFOptions {
  const settings = designPrintSettings(design, widthMm);
  return {
    widthMm: settings.widthMm,
    hearts: 1,
    sheet: sheetSize(settings.sheet),
    lang,
    previewImage: settings.previewImage,
    fileStem: slugify(design.name) || undefined
  };
}
