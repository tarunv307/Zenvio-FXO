import { describe, it, expect, vi } from 'vitest';
import { TOOLS } from '../data/tools';
import { searchGlobal } from '../utils/search';
import {
  groupTextIntoBlocks,
  detectTablesFromBlocks,
} from '../services/documentConversion/pdfRenderer';
import * as pdfRenderer from '../services/documentConversion/pdfRenderer';
import { convertPdfToPptx } from '../services/documentConversion/pdfToPptx';
import { convertPdfToDocx } from '../services/documentConversion/pdfToDocx';
import { convertPowerPointToPdf } from '../services/documentConversion/powerpointToPdf';
import { executeDocumentConversion } from '../services/documentConversion';
import { readFileAsArrayBuffer } from '../utils/file';
import JSZip from 'jszip';
import { PDFDocument, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';
import type { ExtractedTextItem, RenderedPdfPage } from '../services/documentConversion/types';

describe('Document Studio — Tool Registry & Navigation', () => {
  const REQUIRED_STUDIO_TOOLS = [
    { slug: 'document-studio', name: 'Document Studio', category: 'dockit' },
    { slug: 'pdf-to-pptx', name: 'PDF to PowerPoint (.pptx)', category: 'pdfkit' },
    { slug: 'pdf-to-docx', name: 'PDF to Word (.docx)', category: 'pdfkit' },
    { slug: 'word-to-pdf', name: 'Word to PDF', category: 'dockit' },
    { slug: 'powerpoint-to-pdf', name: 'PowerPoint to PDF', category: 'dockit' },
    { slug: 'pdf-to-excel', name: 'PDF to Excel (.xlsx)', category: 'pdfkit' },
    { slug: 'pdf-to-images', name: 'PDF to Images', category: 'pdfkit' },
    { slug: 'images-to-pdf', name: 'Images to PDF', category: 'pdfkit' },
    { slug: 'html-to-pdf', name: 'HTML to PDF', category: 'dockit' },
  ];

  it('registers all Document Studio tools in the tool registry', () => {
    for (const expected of REQUIRED_STUDIO_TOOLS) {
      const tool = TOOLS.find((t) => t.slug === expected.slug);
      expect(tool, `Tool ${expected.slug} should be registered`).toBeDefined();
      expect(tool?.category).toBe(expected.category);
      expect(tool?.status).toBe('live');
    }
  });

  it('ensures zero duplicates among conversion tools', () => {
    for (const expected of REQUIRED_STUDIO_TOOLS) {
      const matches = TOOLS.filter((t) => t.slug === expected.slug);
      expect(matches.length, `Expected exactly 1 registration for ${expected.slug}`).toBe(1);
    }
  });

  it('enables discovery through global search with keywords like Canva, PPTX, Word, Excel', () => {
    const pptxResults = searchGlobal('pptx');
    expect(pptxResults.some((r) => r.path.includes('pdf-to-pptx'))).toBe(true);

    const canvaResults = searchGlobal('canva');
    expect(canvaResults.some((r) => r.path.includes('pdf-to-pptx') || r.path.includes('document-studio'))).toBe(true);

    const docxResults = searchGlobal('docx');
    expect(docxResults.some((r) => r.path.includes('pdf-to-docx') || r.path.includes('word-to-pdf'))).toBe(true);

    const excelResults = searchGlobal('excel');
    expect(excelResults.some((r) => r.path.includes('pdf-to-excel'))).toBe(true);
  });
});

describe('Document Studio — Text Extraction & Layout Reconstructor', () => {
  it('groups items into lines and coherent paragraph blocks', () => {
    const rawItems: ExtractedTextItem[] = [
      { text: 'Executive', x: 50, y: 100, width: 80, height: 28, fontSize: 28, fontFamily: 'Arial' },
      { text: 'Summary', x: 135, y: 100, width: 80, height: 28, fontSize: 28, fontFamily: 'Arial' },
      { text: 'This presentation', x: 50, y: 140, width: 120, height: 14, fontSize: 14, fontFamily: 'Arial' },
      { text: 'highlights key metrics', x: 175, y: 140, width: 140, height: 14, fontSize: 14, fontFamily: 'Arial' },
      { text: 'for Q4 performance.', x: 320, y: 140, width: 120, height: 14, fontSize: 14, fontFamily: 'Arial' },
      { text: 'Second paragraph with details.', x: 50, y: 162, width: 200, height: 14, fontSize: 14, fontFamily: 'Arial' },
    ];

    const blocks = groupTextIntoBlocks(rawItems, 800, 600);

    expect(blocks.length).toBeGreaterThan(0);
    // Heading should be identified by larger font size (28 vs 14)
    const headingBlock = blocks.find((b) => b.isHeading);
    expect(headingBlock).toBeDefined();
    expect(headingBlock?.text).toContain('Executive Summary');
  });

  it('handles empty or pure whitespace text items cleanly without errors', () => {
    const blocks = groupTextIntoBlocks([], 800, 600);
    expect(blocks).toEqual([]);

    const whitespaceItems: ExtractedTextItem[] = [
      { text: '   ', x: 10, y: 10, width: 5, height: 12, fontSize: 12 },
      { text: '\t', x: 20, y: 10, width: 5, height: 12, fontSize: 12 },
    ];
    const whitespaceBlocks = groupTextIntoBlocks(whitespaceItems, 800, 600);
    expect(whitespaceBlocks).toEqual([]);
  });
});

describe('Document Studio — PowerPoint to PDF Engine', () => {
  it('unpacks PPTX presentation archive and creates valid PDF slides', async () => {
    // Construct a synthetic .pptx archive using JSZip
    const zip = new JSZip();
    zip.file(
      'ppt/slides/slide1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
       <p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
              xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
         <p:cSld>
           <p:spTree>
             <p:sp>
               <p:txBody>
                 <a:p><a:r><a:t>Quarterly Strategy Review</a:t></a:r></a:p>
                 <a:p><a:r><a:t>Revenue exceeded expectations by 24% year-over-year.</a:t></a:r></a:p>
               </p:txBody>
             </p:sp>
           </p:spTree>
         </p:cSld>
       </p:sld>`
    );

    zip.file(
      'ppt/slides/slide2.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
       <p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
              xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
         <p:cSld>
           <p:spTree>
             <p:sp>
               <p:txBody>
                 <a:p><a:r><a:t>Next Steps &amp; Action Items</a:t></a:r></a:p>
                 <a:p><a:r><a:t>Launch Document Studio across production.</a:t></a:r></a:p>
               </p:txBody>
             </p:sp>
           </p:spTree>
         </p:cSld>
       </p:sld>`
    );

    const pptxArray = await zip.generateAsync({ type: 'arraybuffer' });
    const progressUpdates: string[] = [];

    const result = await convertPowerPointToPdf(pptxArray, 'strategy.pptx', {
      onProgress: (p) => progressUpdates.push(p.stage),
    });

    expect(result.filename).toBe('strategy.pdf');
    expect(result.mimeType).toBe('application/pdf');
    expect(result.pageCount).toBe(2);
    expect(result.blob.size).toBeGreaterThan(0);
    expect(progressUpdates.length).toBeGreaterThan(0);

    // Verify PDF validity with pdf-lib
    const pdfBytes = await readFileAsArrayBuffer(result.blob);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    expect(pdfDoc.getPageCount()).toBe(2);

    const page1 = pdfDoc.getPage(0);
    expect(page1.getSize().width).toBe(960);
    expect(page1.getSize().height).toBe(540); // 16:9 widescreen
  });
});

describe('Document Studio — Universal Converter Routing', () => {
  it('throws descriptive error on unsupported route', async () => {
    const dummyBuffer = new ArrayBuffer(10);
    await expect(
      executeDocumentConversion(
        { name: 'test.xyz', buffer: dummyBuffer },
        { sourceFormat: 'html' as any, targetFormat: 'pptx' as any }
      )
    ).rejects.toThrow(/Unsupported conversion route/);
  });
});

describe('PDF to PPTX & PDF to DOCX Layout Fidelity', () => {
  it('separates multi-column text blocks on the same row and detects structured tables', () => {
    const items: ExtractedTextItem[] = [
      // Left column prose block (longer multi-sentence paragraph)
      {
        text: 'Column One Title with detailed introduction',
        x: 40,
        y: 80,
        width: 220,
        height: 14,
        fontSize: 14,
        bold: true,
        color: '1D4ED8',
      },
      {
        text: 'This left column paragraph explains quarterly operational trends across all regions in detail.',
        x: 40,
        y: 102,
        width: 240,
        height: 12,
        fontSize: 12,
        color: '0F172A',
      },
      // Right column prose block separated horizontally
      {
        text: 'Column Two Title covering strategic outlook',
        x: 340,
        y: 80,
        width: 220,
        height: 14,
        fontSize: 14,
        bold: true,
        color: '1D4ED8',
      },
      {
        text: 'This right column paragraph summarizes financial projections and customer retention metrics.',
        x: 340,
        y: 102,
        width: 240,
        height: 12,
        fontSize: 12,
        color: '0F172A',
      },
      // Centered title near top
      { text: 'Annual Report', x: 240, y: 30, width: 120, height: 22, fontSize: 22, bold: true, fontFamily: 'Georgia' },
      // Structured 2x2 table below
      { text: 'Metric', x: 60, y: 200, width: 50, height: 12, fontSize: 12 },
      { text: 'Value', x: 260, y: 200, width: 50, height: 12, fontSize: 12 },
      { text: 'Revenue', x: 60, y: 222, width: 60, height: 12, fontSize: 12 },
      { text: '$4.2M', x: 260, y: 222, width: 50, height: 12, fontSize: 12 },
    ];

    const blocks = groupTextIntoBlocks(items, 600, 800);
    // Must not merge Column One & Column Two into a single merged text block!
    expect(blocks.some((b) => b.text.includes('Column One') && b.text.includes('Column Two'))).toBe(false);

    const centeredHeading = blocks.find((b) => b.text.includes('Annual Report'));
    expect(centeredHeading?.alignment).toBe('center');
    expect(centeredHeading?.fontFamily).toBe('Georgia');

    const { tables } = detectTablesFromBlocks(blocks);
    expect(tables.length).toBeGreaterThanOrEqual(1);
    expect(tables[0].rows.length).toBeGreaterThanOrEqual(2);
    expect(tables[0].rows[0][0].text).toBe('Metric');
    expect(tables[0].rows[1][1].text).toBe('$4.2M');
  });

  // 1x1 tiny valid PNG data URL for OOXML zip packaging in tests
  const TINY_PNG_DATA_URL =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  it('preserves exact PDF proportions, colors, fonts, shapes & tables in PPTX (Visually Faithful & Editable)', async () => {
    const page1Width = 324; // 4.5 inches (narrow custom portrait dimension — previously warped to 5in!)
    const page1Height = 576; // 8.0 inches

    const mockPage: RenderedPdfPage = {
      pageNumber: 1,
      widthPt: page1Width,
      heightPt: page1Height,
      aspectRatio: page1Width / page1Height,
      canvas: {} as HTMLCanvasElement,
      imageDataUrl: TINY_PNG_DATA_URL,
      pageBgColor: 'F8FAFC',
      hasDigitalText: true,
      totalTextLength: 42,
      textItems: [],
      graphics: [
        {
          type: 'shape',
          x: 20,
          y: 20,
          width: 280,
          height: 50,
          fillColor: '2563EB',
        },
        {
          type: 'image',
          x: 30,
          y: 240,
          width: 120,
          height: 90,
          imageDataUrl: TINY_PNG_DATA_URL,
        },
      ],
      textBlocks: [
        {
          text: 'Brand Header',
          x: 40,
          y: 34,
          width: 220,
          height: 24,
          fontSize: 22,
          fontFamily: 'Georgia',
          color: 'FFFFFF',
          bold: true,
          italic: false,
          alignment: 'center',
          isHeading: true,
          lines: ['Brand Header'],
        },
        {
          text: 'Aligned colorful caption',
          x: 40,
          y: 120,
          width: 200,
          height: 14,
          fontSize: 13,
          fontFamily: 'Times New Roman',
          color: 'DC2626',
          bold: false,
          italic: true,
          alignment: 'right',
          isHeading: false,
          lines: ['Aligned colorful caption'],
        },
      ],
    };

    const loadSpy = vi.spyOn(pdfRenderer, 'loadPdfDocument').mockResolvedValue({
      numPages: 1,
      getPage: async () => ({
        getViewport: () => ({ width: page1Width, height: page1Height }),
      }),
    } as any);
    const procSpy = vi.spyOn(pdfRenderer, 'processFullPdfPage').mockResolvedValue(mockPage);

    try {
      // 1. Visually Faithful mode
      const faithful = await convertPdfToPptx(new ArrayBuffer(16), 'custom-slide.pdf', {
        mode: 'preserve-layout',
        enableOcr: false,
      });
      const faithfulZip = await JSZip.loadAsync(await readFileAsArrayBuffer(faithful.blob));
      const presXml = await faithfulZip.file('ppt/presentation.xml')?.async('text');
      const slide1Xml = await faithfulZip.file('ppt/slides/slide1.xml')?.async('text');
      const notes1Xml = await faithfulZip.file('ppt/notesSlides/notesSlide1.xml')?.async('text');

      // Slide dimensions: 4.5 in = 4114800 EMU, 8.0 in = 7315200 EMU (no forced >=5in min warp!)
      expect(presXml).toContain('cx="4114800"');
      expect(presXml).toContain('cy="7315200"');
      // Visually faithful mode renders clean full slide image without duplicate overlay text boxes
      expect(slide1Xml).toContain('<p:pic>');
      expect(slide1Xml).not.toContain('Brand Header');
      expect(notes1Xml).toContain('Brand Header');

      // 2. Editable Output mode
      const editable = await convertPdfToPptx(new ArrayBuffer(16), 'custom-slide.pdf', {
        mode: 'editable-content',
        enableOcr: false,
      });
      const editableZip = await JSZip.loadAsync(await readFileAsArrayBuffer(editable.blob));
      const editSlideXml = await editableZip.file('ppt/slides/slide1.xml')?.async('text');

      expect(editSlideXml).toContain('Brand Header');
      expect(editSlideXml).toContain('Aligned colorful caption');
      expect(editSlideXml).toContain('DC2626'); // Original red text color preserved
      expect(editSlideXml).toContain('2563EB'); // Shape fill color preserved
      expect(editSlideXml).toContain('Georgia'); // Original font preserved
      expect(editSlideXml).toContain('<p:pic>'); // Extracted image placed cleanly
    } finally {
      loadSpy.mockRestore();
      procSpy.mockRestore();
    }
  });

  it('generates valid Word (.docx) with exact PDF page dimensions, colors, alignment, tables, and Fidelity-First image pages', async () => {
    const a4W = 595; // A4 width in pt (11900 twips)
    const a4H = 842; // A4 height in pt (16840 twips)

    const mockPage: RenderedPdfPage = {
      pageNumber: 1,
      widthPt: a4W,
      heightPt: a4H,
      aspectRatio: a4W / a4H,
      canvas: {} as HTMLCanvasElement,
      imageDataUrl: TINY_PNG_DATA_URL,
      pageBgColor: 'FFFFFF',
      hasDigitalText: true,
      totalTextLength: 60,
      textItems: [],
      graphics: [
        { type: 'image', x: 60, y: 120, width: 180, height: 100, imageDataUrl: TINY_PNG_DATA_URL },
      ],
      textBlocks: [
        {
          text: 'Centered Crimson Title',
          x: 180,
          y: 50,
          width: 240,
          height: 24,
          fontSize: 24,
          fontFamily: 'Georgia',
          color: 'B91C1C',
          bold: true,
          alignment: 'center',
          isHeading: true,
          lines: ['Centered Crimson Title'],
        },
        {
          text: 'Col A',
          x: 60,
          y: 260,
          width: 80,
          height: 12,
          fontSize: 12,
          lines: ['Col A'],
        },
        {
          text: 'Col B',
          x: 320,
          y: 260,
          width: 80,
          height: 12,
          fontSize: 12,
          lines: ['Col B'],
        },
        {
          text: '100',
          x: 60,
          y: 282,
          width: 60,
          height: 12,
          fontSize: 12,
          lines: ['100'],
        },
        {
          text: '200',
          x: 320,
          y: 282,
          width: 60,
          height: 12,
          fontSize: 12,
          lines: ['200'],
        },
      ],
    };

    const loadSpy = vi.spyOn(pdfRenderer, 'loadPdfDocument').mockResolvedValue({
      numPages: 1,
      getPage: async () => ({
        getViewport: () => ({ width: a4W, height: a4H }),
      }),
    } as any);
    const procSpy = vi.spyOn(pdfRenderer, 'processFullPdfPage').mockResolvedValue(mockPage);

    try {
      // 1. Editable Output DOCX
      const editable = await convertPdfToDocx(new ArrayBuffer(16), 'report.pdf', {
        mode: 'editable-content',
        includeImages: true,
        detectTables: true,
        enableOcr: false,
      });
      const editZip = await JSZip.loadAsync(await readFileAsArrayBuffer(editable.blob));
      const docXml = await editZip.file('word/document.xml')?.async('text');

      expect(docXml).toContain('w:w="11900"'); // Exact A4 width in twips
      expect(docXml).toContain('w:h="16840"'); // Exact A4 height in twips
      expect(docXml).toContain('Centered Crimson Title');
      expect(docXml).toContain('B91C1C'); // Crimson color preserved
      expect(docXml).toContain('Georgia'); // Font preserved
      expect(docXml).toContain('w:val="48"'); // 24pt = 48 half-points preserved without clamping!
      expect(docXml).toContain('w:val="center"'); // Alignment preserved
      expect(docXml).toContain('<w:tbl>'); // Table reconstructed
      expect(editZip.file(/word\/media\//).length).toBeGreaterThanOrEqual(1); // Embedded image present

      // 2. Visually Faithful DOCX
      const faithful = await convertPdfToDocx(new ArrayBuffer(16), 'report.pdf', {
        mode: 'preserve-layout',
      });
      const faithfulZip = await JSZip.loadAsync(await readFileAsArrayBuffer(faithful.blob));
      const faithfulDocXml = await faithfulZip.file('word/document.xml')?.async('text');
      expect(faithfulDocXml).toContain('w:w="11900"');
      expect(faithfulDocXml).toContain('w:top="0"');
      expect(faithfulZip.file(/word\/media\//).length).toBeGreaterThanOrEqual(1);
    } finally {
      loadSpy.mockRestore();
      procSpy.mockRestore();
    }
  });
});
