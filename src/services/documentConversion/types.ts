export type DocumentFormat =
  | 'pdf'
  | 'pptx'
  | 'docx'
  | 'xlsx'
  | 'png'
  | 'jpg'
  | 'html';

export type PptxConversionMode = 'preserve-layout' | 'editable-content';
export type DocxConversionMode = 'preserve-layout' | 'editable-content';

export interface ConversionProgress {
  stage: string;
  percent: number; // 0 to 100
  currentPage?: number;
  totalPages?: number;
}

export type ProgressCallback = (progress: ConversionProgress) => void;

export interface ExtractedTextItem {
  text: string;
  x: number; // in PDF points (from left)
  y: number; // in PDF points (from top)
  width: number;
  height: number;
  fontSize: number;
  fontFamily?: string;
  rawFontName?: string;
  bold?: boolean;
  italic?: boolean;
  color?: string; // 6-char uppercase hex e.g. '0F172A'
  bgColor?: string; // local sampled background hex
  rotationDeg?: number;
  hasEol?: boolean;
}

export interface ExtractedTextBlock {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily?: string;
  color?: string;
  bgColor?: string;
  bold?: boolean;
  italic?: boolean;
  alignment?: 'left' | 'center' | 'right';
  lineHeightPt?: number;
  rotationDeg?: number;
  isHeading?: boolean;
  isListItem?: boolean;
  lines: string[];
  lineItems?: ExtractedTextItem[][];
}

export interface ExtractedGraphicRegion {
  type: 'image' | 'shape';
  x: number; // PDF pt
  y: number; // PDF pt
  width: number;
  height: number;
  imageDataUrl?: string;
  fillColor?: string; // 6-char hex
  strokeColor?: string; // 6-char hex
  lineWidthPt?: number;
}

export interface TableCell {
  text: string;
  colSpan?: number;
  rowSpan?: number;
}

export interface ExtractedTable {
  rows: TableCell[][];
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RenderedPdfPage {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  aspectRatio: number;
  canvas: HTMLCanvasElement;
  imageDataUrl: string;
  pageBgColor?: string;
  textItems: ExtractedTextItem[];
  textBlocks: ExtractedTextBlock[];
  graphics?: ExtractedGraphicRegion[];
  tables?: ExtractedTable[];
  hasDigitalText: boolean;
  totalTextLength: number;
}

export interface PdfToPptxOptions {
  mode: PptxConversionMode;
  enableOcr?: boolean;
  ocrLanguage?: string;
  onProgress?: ProgressCallback;
}

export interface PdfToDocxOptions {
  mode?: DocxConversionMode;
  includeImages?: boolean;
  detectTables?: boolean;
  enableOcr?: boolean;
  ocrLanguage?: string;
  onProgress?: ProgressCallback;
}

export interface WordToPdfOptions {
  pageSize?: 'a4' | 'letter';
  margins?: number;
  onProgress?: ProgressCallback;
}

export interface PptxToPdfOptions {
  slideFormat?: '16x9' | '4x3';
  onProgress?: ProgressCallback;
}

export interface PdfToExcelOptions {
  sheetPerPage?: boolean;
  onProgress?: ProgressCallback;
}

export interface HtmlToPdfOptions {
  title?: string;
  pageSize?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  onProgress?: ProgressCallback;
}

export interface ConversionResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  pageCount?: number;
  warnings?: string[];
  previewUrl?: string;
  metadata?: {
    originalSize: number;
    convertedSize: number;
    processingTimeMs: number;
    pagesConverted: number;
    modeUsed?: string;
    ocrApplied?: boolean;
  };
}

