import PptxGenJS from 'pptxgenjs';
import {
  detectTablesFromBlocks,
  loadPdfDocument,
  processFullPdfPage,
} from './pdfRenderer';
import { performOcrOnCanvas } from './ocrService';
import type {
  ConversionResult,
  ExtractedTextBlock,
  PdfToPptxOptions,
} from './types';

function computeContainFit(
  pageW: number,
  pageH: number,
  slideW: number,
  slideH: number
): { offsetX: number; offsetY: number; drawW: number; drawH: number } {
  const safePageW = Math.max(1, pageW);
  const safePageH = Math.max(1, pageH);
  const scale = Math.min(slideW / safePageW, slideH / safePageH);
  const drawW = safePageW * scale;
  const drawH = safePageH * scale;
  return {
    offsetX: Math.max(0, (slideW - drawW) / 2),
    offsetY: Math.max(0, (slideH - drawH) / 2),
    drawW,
    drawH,
  };
}

/**
 * Convert a PDF file (ArrayBuffer) to PowerPoint (.pptx):
 * - 'preserve-layout' (Visually Faithful): renders each page cleanly as a crisp proportional slide image
 *   with extracted text stored in Speaker Notes (zero overlapping duplicate text overlays).
 * - 'editable-content' (Editable Output): reconstructs background color, vector rectangles/lines,
 *   cropped embedded images, aligned tables, and styled text boxes with exact font size, color,
 *   bold/italic, rotation, and coordinates.
 */
export async function convertPdfToPptx(
  pdfBuffer: ArrayBuffer,
  filename: string,
  options: PdfToPptxOptions
): Promise<ConversionResult> {
  const startTime = Date.now();
  const { mode = 'preserve-layout', enableOcr = true, onProgress } = options;
  const warnings: string[] = [];

  onProgress?.({
    stage: 'Opening PDF document...',
    percent: 10,
  });

  const pdfDoc = await loadPdfDocument(pdfBuffer);
  const totalPages = pdfDoc.numPages;

  if (totalPages === 0) {
    throw new Error('PDF document contains no pages.');
  }

  const pptx = new PptxGenJS();
  pptx.author = 'Zenvio FXO Document Studio';
  pptx.company = 'Zenvio FXO';
  pptx.title = filename.replace(/\.pdf$/i, '');

  let ocrAppliedAnyPage = false;

  // Match slide layout accurately to Page 1 PDF dimensions (OOXML supports 1..56 inches)
  const firstPage = await pdfDoc.getPage(1);
  const firstViewport = firstPage.getViewport({ scale: 1.0 });
  const slideWidthInches = Math.max(1, Math.min(56, Math.round((firstViewport.width / 72) * 1000) / 1000));
  const slideHeightInches = Math.max(1, Math.min(56, Math.round((firstViewport.height / 72) * 1000) / 1000));

  pptx.defineLayout({
    name: 'PDF_MATCHED_LAYOUT',
    width: slideWidthInches,
    height: slideHeightInches,
  });
  pptx.layout = 'PDF_MATCHED_LAYOUT';

  const renderScale = mode === 'preserve-layout' ? 2.4 : 2.0;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const pagePercent = Math.round(15 + ((pageNum - 1) / totalPages) * 70);
    onProgress?.({
      stage: `Processing slide ${pageNum} of ${totalPages}...`,
      percent: pagePercent,
      currentPage: pageNum,
      totalPages,
    });

    const page = await pdfDoc.getPage(pageNum);
    const fullPage = await processFullPdfPage(page, pageNum, renderScale);
    const slide = pptx.addSlide();

    const fit = computeContainFit(
      fullPage.widthPt,
      fullPage.heightPt,
      slideWidthInches,
      slideHeightInches
    );
    const ptToInX = fit.drawW / (fullPage.widthPt || 1);
    const ptToInY = fit.drawH / (fullPage.heightPt || 1);

    let textBlocksToUse: ExtractedTextBlock[] = fullPage.textBlocks;
    const isScanned = !fullPage.hasDigitalText || fullPage.totalTextLength < 25;

    if (isScanned && enableOcr) {
      onProgress?.({
        stage: `Running OCR on scanned slide ${pageNum}...`,
        percent: pagePercent + 4,
        currentPage: pageNum,
        totalPages,
      });

      const ocrBlocks = await performOcrOnCanvas(
        fullPage.canvas,
        fullPage.widthPt,
        fullPage.heightPt,
        options.ocrLanguage || 'eng'
      );
      if (ocrBlocks.length > 0) {
        textBlocksToUse = ocrBlocks;
        ocrAppliedAnyPage = true;
      } else if (mode === 'editable-content') {
        warnings.push(`Slide ${pageNum}: No selectable text or legible OCR detected; placed slide visual image.`);
      }
    }

    if (mode === 'preserve-layout') {
      // ─── Mode 1: Visually Faithful (Fidelity-First) ───────────────────────────
      // Place clean crisp rendered page without overlapping opaque text boxes or duplicate fonts
      if (fit.offsetX > 0 || fit.offsetY > 0) {
        slide.background = { color: fullPage.pageBgColor || 'FFFFFF' };
      }
      slide.addImage({
        data: fullPage.imageDataUrl,
        x: fit.offsetX,
        y: fit.offsetY,
        w: fit.drawW,
        h: fit.drawH,
      });

      if (textBlocksToUse.length > 0) {
        slide.addNotes(textBlocksToUse.map((b) => b.text).join('\n\n'));
      }
    } else {
      // ─── Mode 2: Editable Output ──────────────────────────────────────────────
      slide.background = { color: fullPage.pageBgColor || 'FFFFFF' };

      if (isScanned && textBlocksToUse.length === 0) {
        slide.addImage({
          data: fullPage.imageDataUrl,
          x: fit.offsetX,
          y: fit.offsetY,
          w: fit.drawW,
          h: fit.drawH,
        });
        continue;
      }

      const graphics = fullPage.graphics || [];

      // 1. Place background vector shapes (cards, panels, rule dividers)
      for (const g of graphics) {
        if (g.type !== 'shape') continue;
        const xIn = fit.offsetX + g.x * ptToInX;
        const yIn = fit.offsetY + g.y * ptToInY;
        const wIn = Math.max(0.04, g.width * ptToInX);
        const hIn = Math.max(0.02, g.height * ptToInY);

        slide.addShape(pptx.ShapeType.rect, {
          x: xIn,
          y: yIn,
          w: wIn,
          h: hIn,
          fill: g.fillColor ? { color: g.fillColor } : undefined,
          line: g.strokeColor
            ? { color: g.strokeColor, width: Math.max(0.5, g.lineWidthPt || 0.75) }
            : { color: g.fillColor || 'FFFFFF', width: 0 },
        });
      }

      // 2. Place cropped embedded raster images cleanly at exact PDF coordinates
      for (const g of graphics) {
        if (g.type !== 'image' || !g.imageDataUrl) continue;
        slide.addImage({
          data: g.imageDataUrl,
          x: fit.offsetX + g.x * ptToInX,
          y: fit.offsetY + g.y * ptToInY,
          w: Math.max(0.1, g.width * ptToInX),
          h: Math.max(0.1, g.height * ptToInY),
        });
      }

      // 3. Reconstruct detected structured tables cleanly
      const { tables, consumedBlocks } = detectTablesFromBlocks(textBlocksToUse);
      for (const table of tables) {
        const tableRows = table.rows.map((row, rowIdx) =>
          row.map((cell) => ({
            text: cell.text,
            options: {
              bold: rowIdx === 0,
              fontSize: 10,
              color: rowIdx === 0 ? '0F172A' : '334155',
              fill: { color: rowIdx === 0 ? 'F1F5F9' : 'FFFFFF' },
              border: { pt: 0.75, color: 'CBD5E1' },
            },
          }))
        );
        slide.addTable(tableRows, {
          x: fit.offsetX + table.x * ptToInX,
          y: fit.offsetY + table.y * ptToInY,
          w: Math.max(1.5, Math.min(fit.drawW - table.x * ptToInX, table.width * ptToInX * 1.05)),
          fontFace: 'Calibri',
          autoPage: false,
        });
      }

      // 4. Reconstruct remaining editable text boxes with real colors, fonts, alignment, & styles
      const fontScale = ptToInY * 72; // scale points faithfully if mixed-size page was fitted
      for (const block of textBlocksToUse) {
        if (consumedBlocks.has(block)) continue;

        const xIn = fit.offsetX + block.x * ptToInX;
        const yIn = fit.offsetY + block.y * ptToInY;
        const availableW = Math.max(0.4, fit.offsetX + fit.drawW - xIn);
        // Slightly generous width cushion prevents unexpected premature wrapping from font metric variance
        const wIn = Math.min(availableW, Math.max(0.35, block.width * ptToInX * 1.12 + 0.14));
        const hIn = Math.max(0.22, block.height * ptToInY * 1.15);

        const lineItems = block.lineItems;
        const textRuns: PptxGenJS.TextProps[] = [];

        if (lineItems && lineItems.length > 0) {
          lineItems.forEach((lineSpans, lineIdx) => {
            lineSpans.forEach((span, spanIdx) => {
              const prev = spanIdx > 0 ? lineSpans[spanIdx - 1] : null;
              const gapPt = prev ? span.x - (prev.x + prev.width) : 0;
              const spacePrefix =
                spanIdx > 0 && gapPt > span.fontSize * 0.16 && !span.text.startsWith(' ') ? ' ' : '';

              textRuns.push({
                text: `${spacePrefix}${span.text}`,
                options: {
                  fontSize: Math.max(6, Math.min(96, Math.round(span.fontSize * fontScale * 10) / 10)),
                  fontFace: span.fontFamily || block.fontFamily || 'Calibri',
                  color: span.color || block.color || '0F172A',
                  bold: span.bold ?? block.bold ?? block.isHeading,
                  italic: span.italic ?? block.italic,
                  breakLine: spanIdx === lineSpans.length - 1 && lineIdx < lineItems.length - 1,
                },
              });
            });
          });
        } else {
          textRuns.push({
            text: block.text,
            options: {
              fontSize: Math.max(6, Math.min(96, Math.round(block.fontSize * fontScale * 10) / 10)),
              fontFace: block.fontFamily || 'Calibri',
              color: block.color || '0F172A',
              bold: block.bold ?? block.isHeading,
              italic: block.italic,
            },
          });
        }

        const lineSpacingMult =
          block.lineHeightPt && block.fontSize > 0
            ? Math.max(0.95, Math.min(2.2, Number((block.lineHeightPt / block.fontSize).toFixed(2))))
            : undefined;

        slide.addText(textRuns, {
          x: xIn,
          y: yIn,
          w: wIn,
          h: hIn,
          align: block.alignment || 'left',
          valign: 'top',
          margin: 0,
          wrap: true,
          rotate: block.rotationDeg || 0,
          lineSpacingMultiple: lineSpacingMult,
        });
      }
    }
  }

  onProgress?.({
    stage: 'Generating PowerPoint presentation file...',
    percent: 90,
  });

  const pptxBlob = (await pptx.write({ outputType: 'blob' })) as Blob;
  const duration = Date.now() - startTime;
  const outFilename = filename.replace(/\.[^/.]+$/, '') + '.pptx';

  if (mode === 'preserve-layout') {
    warnings.push(
      'Visually Faithful mode: Each page is rendered at high resolution to preserve exact PDF appearance and dimensions; slide graphics are image-based (extracted text is available in Speaker Notes).'
    );
  } else {
    warnings.push(
      'Editable Output mode: Text boxes, colors, fonts, tables, vector shapes, and embedded images are reconstructed natively. Proprietary embedded PDF fonts not installed on your device will fall back to system equivalents.'
    );
  }

  if (ocrAppliedAnyPage) {
    warnings.push('OCR was applied to scanned/raster slides.');
  }

  onProgress?.({
    stage: 'Conversion complete!',
    percent: 100,
  });

  return {
    blob: pptxBlob,
    filename: outFilename,
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    pageCount: totalPages,
    warnings,
    metadata: {
      originalSize: pdfBuffer.byteLength,
      convertedSize: pptxBlob.size,
      processingTimeMs: duration,
      pagesConverted: totalPages,
      modeUsed: mode,
      ocrApplied: ocrAppliedAnyPage,
    },
  };
}
