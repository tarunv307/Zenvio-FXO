import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ISectionOptions,
} from 'docx';
import {
  detectTablesFromBlocks,
  loadPdfDocument,
  processFullPdfPage,
} from './pdfRenderer';
import { performOcrOnCanvas } from './ocrService';
import type {
  ConversionResult,
  ExtractedTable,
  ExtractedTextBlock,
  PdfToDocxOptions,
} from './types';

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; type: 'jpg' | 'png' } {
  const isPng = dataUrl.startsWith('data:image/png');
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return { bytes, type: isPng ? 'png' : 'jpg' };
}

function toDocxAlignment(align?: 'left' | 'center' | 'right') {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  return AlignmentType.LEFT;
}

function blockToParagraphs(
  block: ExtractedTextBlock,
  prevBottomY: number,
  allowSpacing = true
): Paragraph[] {
  const alignment = toDocxAlignment(block.alignment);
  const gapPt = allowSpacing ? Math.max(0, block.y - prevBottomY) : 0;
  const beforeTwips = Math.min(720, Math.round(gapPt * 20));
  const lineTwips = block.lineHeightPt
    ? Math.max(220, Math.min(480, Math.round((block.lineHeightPt / (block.fontSize || 12)) * 240)))
    : 276;

  if (block.isListItem) {
    const cleanText = block.text.replace(/^[\u2022•\-\*\u25AA]\s+/, '').trim();
    return [
      new Paragraph({
        alignment,
        bullet: { level: 0 },
        spacing: { before: Math.min(240, beforeTwips), after: 80, line: lineTwips },
        children: [
          new TextRun({
            text: cleanText,
            size: Math.max(12, Math.min(192, Math.round(block.fontSize * 2))),
            color: block.color || '0F172A',
            font: block.fontFamily || 'Calibri',
            bold: block.bold,
            italics: block.italic,
          }),
        ],
      }),
    ];
  }

  const runs: TextRun[] = [];
  if (block.lineItems && block.lineItems.length > 0) {
    block.lineItems.forEach((lineSpans, lineIdx) => {
      lineSpans.forEach((span, spanIdx) => {
        const prev = spanIdx > 0 ? lineSpans[spanIdx - 1] : null;
        const gapX = prev ? span.x - (prev.x + prev.width) : 0;
        const spacePrefix =
          spanIdx > 0 && gapX > span.fontSize * 0.16 && !span.text.startsWith(' ') ? ' ' : '';

        runs.push(
          new TextRun({
            text: `${spacePrefix}${span.text}`,
            size: Math.max(12, Math.min(192, Math.round(span.fontSize * 2))),
            color: span.color || block.color || '0F172A',
            font: span.fontFamily || block.fontFamily || 'Calibri',
            bold: span.bold ?? (block.bold || block.isHeading),
            italics: span.italic ?? block.italic,
            break: spanIdx === 0 && lineIdx > 0 ? 1 : undefined,
          })
        );
      });
    });
  } else {
    runs.push(
      new TextRun({
        text: block.text,
        size: Math.max(12, Math.min(192, Math.round(block.fontSize * 2))),
        color: block.color || '0F172A',
        font: block.fontFamily || 'Calibri',
        bold: block.bold ?? block.isHeading,
        italics: block.italic,
      })
    );
  }

  return [
    new Paragraph({
      alignment,
      heading: block.isHeading
        ? block.fontSize >= 22
          ? HeadingLevel.HEADING_1
          : HeadingLevel.HEADING_2
        : undefined,
      spacing: { before: beforeTwips, after: 100, line: lineTwips },
      children: runs,
    }),
  ];
}

function buildDocxDataTable(table: ExtractedTable, printableWidthTwips: number): Table {
  const numCols = Math.max(1, table.rows[0]?.length || 1);
  const colWidthTwips = Math.max(600, Math.floor(printableWidthTwips / numCols));

  return new Table({
    width: { size: Math.min(printableWidthTwips, colWidthTwips * numCols), type: WidthType.DXA },
    rows: table.rows.map((row, rIdx) => {
      const paddedRow = Array.from({ length: numCols }, (_, cIdx) => row[cIdx] || { text: '' });
      return new TableRow({
        children: paddedRow.map(
          (cell) =>
            new TableCell({
              width: { size: colWidthTwips, type: WidthType.DXA },
              shading: rIdx === 0 ? { fill: 'F1F5F9' } : undefined,
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              },
              children: [
                new Paragraph({
                  spacing: { before: 40, after: 40 },
                  children: [
                    new TextRun({
                      text: cell.text,
                      bold: rIdx === 0,
                      size: 20,
                      color: rIdx === 0 ? '0F172A' : '334155',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            })
        ),
      });
    }),
  });
}

function buildTwoColumnTable(
  leftBlocks: ExtractedTextBlock[],
  rightBlocks: ExtractedTextBlock[],
  printableWidthTwips: number
): Table {
  const colW = Math.max(1200, Math.floor(printableWidthTwips / 2));
  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const cellBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

  const renderCol = (items: ExtractedTextBlock[]) => {
    const sorted = [...items].sort((a, b) => a.y - b.y);
    const out: Paragraph[] = [];
    let prevY = sorted[0]?.y ?? 0;
    for (const blk of sorted) {
      out.push(...blockToParagraphs(blk, prevY, out.length > 0));
      prevY = blk.y + blk.height;
    }
    return out.length > 0 ? out : [new Paragraph('')];
  };

  return new Table({
    width: { size: colW * 2, type: WidthType.DXA },
    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: colW, type: WidthType.DXA },
            borders: cellBorders,
            margins: { right: 180 },
            children: renderCol(leftBlocks),
          }),
          new TableCell({
            width: { size: colW, type: WidthType.DXA },
            borders: cellBorders,
            margins: { left: 180 },
            children: renderCol(rightBlocks),
          }),
        ],
      }),
    ],
  });
}

/**
 * Convert a PDF document (ArrayBuffer) to Microsoft Word (.docx):
 * - 'preserve-layout' (Visually Faithful): inserts high-resolution page images sized cleanly to
 *   each original PDF page dimension with zero margins and exact aspect ratio.
 * - 'editable-content' (Editable Output): reconstructs sections matching exact PDF page dimensions,
 *   inferred margins, aligned headings/paragraphs/lists, font sizes/families/colors/bold/italic,
 *   multi-column layouts, tables, and embedded images.
 */
export async function convertPdfToDocx(
  pdfBuffer: ArrayBuffer,
  filename: string,
  options: PdfToDocxOptions = {}
): Promise<ConversionResult> {
  const startTime = Date.now();
  const {
    mode = 'editable-content',
    includeImages = true,
    detectTables = true,
    enableOcr = true,
    onProgress,
  } = options;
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

  const sections: ISectionOptions[] = [];
  const renderScale = mode === 'preserve-layout' ? 2.2 : 1.8;
  let ocrApplied = false;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const pagePercent = Math.round(15 + ((pageNum - 1) / totalPages) * 70);
    onProgress?.({
      stage: `Processing page ${pageNum} of ${totalPages}...`,
      percent: pagePercent,
      currentPage: pageNum,
      totalPages,
    });

    const page = await pdfDoc.getPage(pageNum);
    const fullPage = await processFullPdfPage(page, pageNum, renderScale);

    const pageWidthTwips = Math.max(1440, Math.round(fullPage.widthPt * 20));
    const pageHeightTwips = Math.max(1440, Math.round(fullPage.heightPt * 20));
    const orientation =
      fullPage.widthPt > fullPage.heightPt
        ? PageOrientation.LANDSCAPE
        : PageOrientation.PORTRAIT;

    if (mode === 'preserve-layout') {
      // ─── Mode 1: Visually Faithful (Fidelity-First) ─────────────────────────
      const { bytes, type } = dataUrlToUint8Array(fullPage.imageDataUrl);
      const imgW_px = Math.max(100, Math.round((fullPage.widthPt * 96) / 72));
      // Subtract 2px safety epsilon so Word never pushes a trailing blank overflow page after a full-page image
      const imgH_px = Math.max(100, Math.round((fullPage.heightPt * 96) / 72) - 2);

      sections.push({
        properties: {
          page: {
            size: { width: pageWidthTwips, height: pageHeightTwips, orientation },
            margin: { top: 0, right: 0, bottom: 0, left: 0 },
          },
        },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new ImageRun({
                data: bytes,
                type,
                transformation: { width: imgW_px, height: imgH_px },
              }),
            ],
          }),
        ],
      });
      continue;
    }

    // ─── Mode 2: Editable Output ─────────────────────────────────────────────
    let blocks = fullPage.textBlocks;
    const isScanned = !fullPage.hasDigitalText || fullPage.totalTextLength < 25;

    if (isScanned && enableOcr) {
      const ocrBlocks = await performOcrOnCanvas(
        fullPage.canvas,
        fullPage.widthPt,
        fullPage.heightPt,
        options.ocrLanguage || 'eng'
      );
      if (ocrBlocks.length > 0) {
        blocks = ocrBlocks;
        ocrApplied = true;
      }
    }

    // Estimate page margins from block coordinates
    const hasBlocks = blocks.length > 0;
    const minLeftPt = hasBlocks ? Math.min(...blocks.map((b) => b.x)) : 48;
    const maxRightPt = hasBlocks
      ? Math.max(...blocks.map((b) => b.x + b.width))
      : fullPage.widthPt - 48;
    const minTopPt = hasBlocks ? Math.min(...blocks.map((b) => b.y)) : 48;

    const leftMarginTwips = Math.max(360, Math.min(1440, Math.round(minLeftPt * 20)));
    const rightMarginTwips = Math.max(
      360,
      Math.min(1440, Math.round(Math.max(18, fullPage.widthPt - maxRightPt) * 20))
    );
    const topMarginTwips = Math.max(360, Math.min(1440, Math.round(minTopPt * 20)));
    const bottomMarginTwips = 720;

    const printableWidthTwips = Math.max(2400, pageWidthTwips - leftMarginTwips - rightMarginTwips);
    const printableWidthPx = Math.round((printableWidthTwips / 1440) * 96);

    const children: Array<Paragraph | Table> = [];

    // Pure scanned page without OCR text -> embed scan image proportionally cleanly
    if (isScanned && blocks.length === 0) {
      warnings.push(
        `Page ${pageNum} has no selectable digital text; inserted high-resolution page visual.`
      );
      const { bytes, type } = dataUrlToUint8Array(fullPage.imageDataUrl);
      const fitH = Math.round(printableWidthPx * (fullPage.heightPt / (fullPage.widthPt || 1)));
      children.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: bytes,
              type,
              transformation: { width: printableWidthPx, height: fitH },
            }),
          ],
        })
      );
      sections.push({
        properties: {
          page: {
            size: { width: pageWidthTwips, height: pageHeightTwips, orientation },
            margin: {
              top: topMarginTwips,
              right: rightMarginTwips,
              bottom: bottomMarginTwips,
              left: leftMarginTwips,
            },
          },
        },
        children,
      });
      continue;
    }

    // Separate detected tables first
    const tableResult = detectTables
      ? detectTablesFromBlocks(blocks)
      : { tables: [], consumedBlocks: new Set<ExtractedTextBlock>() };

    // Build vertical layout items (paragraphs, tables, images)
    interface FlowItem {
      y: number;
      render: () => Array<Paragraph | Table>;
    }
    const flowItems: FlowItem[] = [];

    if (includeImages) {
      for (const g of fullPage.graphics || []) {
        if (g.type !== 'image' || !g.imageDataUrl) continue;
        const imgUrl = g.imageDataUrl;
        const wPx = Math.min(
          printableWidthPx,
          Math.max(24, Math.round((g.width * 96) / 72))
        );
        const hPx = Math.max(18, Math.round(wPx * (g.height / Math.max(1, g.width))));
        flowItems.push({
          y: g.y,
          render: () => {
            const { bytes, type } = dataUrlToUint8Array(imgUrl);
            return [
              new Paragraph({
                spacing: { before: 80, after: 120 },
                children: [
                  new ImageRun({
                    data: bytes,
                    type,
                    transformation: { width: wPx, height: hPx },
                  }),
                ],
              }),
            ];
          },
        });
      }
    }

    for (const tbl of tableResult.tables) {
      flowItems.push({
        y: tbl.y,
        render: () => [buildDocxDataTable(tbl, printableWidthTwips)],
      });
    }

    // Check for clean 2-column region among non-table blocks
    const remainingBlocks = blocks.filter((b) => !tableResult.consumedBlocks.has(b));
    const midX = fullPage.widthPt * 0.5;
    const leftStrict = remainingBlocks.filter((b) => b.x + b.width < midX - 6);
    const rightStrict = remainingBlocks.filter((b) => b.x > midX + 6);
    const crossBlocks = remainingBlocks.filter(
      (b) => !(b.x + b.width < midX - 6) && !(b.x > midX + 6)
    );

    const hasTwoColumns =
      leftStrict.length >= 2 &&
      rightStrict.length >= 2 &&
      crossBlocks.every((cb) => cb.y + cb.height < Math.min(...leftStrict.map((l) => l.y), ...rightStrict.map((r) => r.y)) || cb.y > Math.max(...leftStrict.map((l) => l.y + l.height), ...rightStrict.map((r) => r.y + r.height)));

    if (hasTwoColumns) {
      for (const blk of crossBlocks) {
        flowItems.push({
          y: blk.y,
          render: () => blockToParagraphs(blk, blk.y, true),
        });
      }
      const colStartY = Math.min(
        ...leftStrict.map((l) => l.y),
        ...rightStrict.map((r) => r.y)
      );
      flowItems.push({
        y: colStartY,
        render: () => [buildTwoColumnTable(leftStrict, rightStrict, printableWidthTwips)],
      });
    } else {
      let prevBottomY = minTopPt;
      const sortedBlocks = [...remainingBlocks].sort((a, b) => a.y - b.y || a.x - b.x);
      for (const blk of sortedBlocks) {
        const capturedPrev = prevBottomY;
        flowItems.push({
          y: blk.y,
          render: () => blockToParagraphs(blk, capturedPrev, true),
        });
        prevBottomY = Math.max(prevBottomY, blk.y + blk.height);
      }
    }

    flowItems.sort((a, b) => a.y - b.y);
    for (const item of flowItems) {
      children.push(...item.render());
    }

    sections.push({
      properties: {
        page: {
          size: { width: pageWidthTwips, height: pageHeightTwips, orientation },
          margin: {
            top: topMarginTwips,
            right: rightMarginTwips,
            bottom: bottomMarginTwips,
            left: leftMarginTwips,
          },
        },
      },
      children: children.length > 0 ? children : [new Paragraph('')],
    });
  }

  onProgress?.({
    stage: 'Building Word document (.docx)...',
    percent: 90,
  });

  const doc = new Document({
    creator: 'Zenvio FXO Document Studio',
    title: filename.replace(/\.pdf$/i, ''),
    sections,
  });

  const blob = await Packer.toBlob(doc);
  const duration = Date.now() - startTime;
  const outFilename = filename.replace(/\.[^/.]+$/, '') + '.docx';

  if (mode === 'preserve-layout') {
    warnings.push(
      'Visually Faithful mode: Each page was inserted as a high-resolution full-bleed image at exact original dimensions & proportions. Text inside these page images is not directly editable.'
    );
  } else {
    warnings.push(
      'Editable Output mode: Text styling, sizes, colors, alignment, tables, 2-column sections, and embedded images were reconstructed natively. Custom PDF fonts not installed on your device will fall back to system equivalents.'
    );
  }
  if (ocrApplied) {
    warnings.push('Optical Character Recognition (OCR) was applied to scanned pages.');
  }

  onProgress?.({
    stage: 'Conversion complete!',
    percent: 100,
  });

  return {
    blob,
    filename: outFilename,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pageCount: totalPages,
    warnings,
    metadata: {
      originalSize: pdfBuffer.byteLength,
      convertedSize: blob.size,
      processingTimeMs: duration,
      pagesConverted: totalPages,
      modeUsed: mode,
      ocrApplied,
    },
  };
}
