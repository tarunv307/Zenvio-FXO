import type { Tool, ToolCategory, ToolCategory_ } from '../types';

// ─── Centralized Category Definitions (Ordered) ───────────────────────────────

export const CATEGORIES: ToolCategory_[] = [
  {
    "id": "pdfkit",
    "name": "PDF Tools",
    "label": "PDF Tools",
    "description": "Merge, split, compress, rotate, organize, and convert PDF documents.",
    "icon": "FileText",
    "color": "#D97706",
    "bgColor": "bg-amber-50",
    "textColor": "text-amber-700",
    "order": 1,
    "route": "/category/pdfkit"
  },
  {
    "id": "imagekit",
    "name": "Image Tools",
    "label": "Image Tools",
    "description": "AI background remover, subject cutout, image enhancer, upscaler, compressor, cropper, and converter.",
    "icon": "Image",
    "color": "#2563EB",
    "bgColor": "bg-blue-50",
    "textColor": "text-blue-600",
    "order": 2,
    "route": "/category/imagekit"
  },
  {
    "id": "dockit",
    "name": "Document Tools",
    "label": "Document Tools",
    "description": "Document Studio conversions, text utilities, markdown previewer, and invoice generator.",
    "icon": "FileEdit",
    "color": "#4F46E5",
    "bgColor": "bg-indigo-50",
    "textColor": "text-indigo-600",
    "order": 3,
    "route": "/category/dockit"
  },
  {
    "id": "aikit",
    "name": "AI Tools",
    "label": "AI Utilities",
    "description": "Summarize, rewrite, check grammar, draft emails, explain code, and generate outlines with AI.",
    "icon": "Sparkles",
    "color": "#2563EB",
    "bgColor": "bg-blue-50",
    "textColor": "text-blue-600",
    "order": 4,
    "route": "/category/aikit"
  },
  {
    "id": "devkit",
    "name": "Developer Tools",
    "label": "Developer Tools",
    "description": "JSON, CSV, Base64, UUID, regex, JWT, hash generators, and developer formatters.",
    "icon": "Code2",
    "color": "#0D9488",
    "bgColor": "bg-teal-50",
    "textColor": "text-teal-700",
    "order": 5,
    "route": "/category/devkit"
  },
  {
    "id": "qrkit",
    "name": "QR Tools",
    "label": "QR Tools",
    "description": "Generate, customize, and scan QR codes for URLs, contacts, Wi-Fi, and text.",
    "icon": "QrCode",
    "color": "#059669",
    "bgColor": "bg-teal-50",
    "textColor": "text-teal-700",
    "order": 6,
    "route": "/category/qrkit"
  },
  {
    "id": "studentkit",
    "name": "Student Tools",
    "label": "Student Tools",
    "description": "GPA calculators, study timers, flashcards, citation formatter, and academic utilities.",
    "icon": "GraduationCap",
    "color": "#16A34A",
    "bgColor": "bg-emerald-50",
    "textColor": "text-emerald-700",
    "order": 7,
    "route": "/category/studentkit"
  },
  {
    "id": "careerkit",
    "name": "Career & Productivity",
    "label": "Career Tools",
    "description": "Resume builders, cover letters, skills checklists, and job application trackers.",
    "icon": "Briefcase",
    "color": "#0284C7",
    "bgColor": "bg-sky-50",
    "textColor": "text-sky-700",
    "order": 8,
    "route": "/category/careerkit"
  },
  {
    "id": "mediakit",
    "name": "Media Tools",
    "label": "Media Tools",
    "description": "Aspect ratio calculators and video/audio media file size estimators.",
    "icon": "Play",
    "color": "#7C3AED",
    "bgColor": "bg-purple-50",
    "textColor": "text-purple-700",
    "order": 9,
    "route": "/category/mediakit"
  },
  {
    "id": "privacykit",
    "name": "Privacy Tools",
    "label": "Privacy Tools",
    "description": "Diceware passphrases, salted cryptographic hashers, and privacy-first security utilities.",
    "icon": "ShieldCheck",
    "color": "#2563EB",
    "bgColor": "bg-blue-50",
    "textColor": "text-blue-700",
    "order": 10,
    "route": "/category/privacykit"
  }
];

// Legacy URL aliases preserved so old links redirect cleanly without duplicate cards
export const TOOL_SLUG_ALIASES: Record<string, string> = {
  'qr-code-generator': 'qr-studio',
};

export function resolveToolSlugAlias(slug: string): string {
  return TOOL_SLUG_ALIASES[slug] || slug;
}

// ─── Centralized Tool Registry ────────────────────────────────────────────────
// To add a future tool without disturbing existing order:
// 1. Add the entry below with a unique id/slug, valid category, route, status, and explicit order.
// 2. Append with an order greater than the last tool in that category (e.g. +10).
// 3. Register its lazy component in src/pages/ToolPage.tsx.

const RAW_TOOLS: Tool[] = [
  {
    "id": "merge-pdf",
    "name": "Merge PDF",
    "description": "Combine multiple PDF files into one document in the order you choose.",
    "category": "pdfkit",
    "slug": "merge-pdf",
    "route": "/tools/merge-pdf",
    "icon": "Combine",
    "status": "live",
    "order": 10,
    "tags": [
      "merge",
      "combine",
      "join",
      "pdf"
    ],
    "isFeatured": true,
    "relatedTools": [
      "split-pdf",
      "pdf-organizer"
    ]
  },
  {
    "id": "split-pdf",
    "name": "Split PDF",
    "description": "Split a PDF into multiple files by page ranges or extract individual pages.",
    "category": "pdfkit",
    "slug": "split-pdf",
    "route": "/tools/split-pdf",
    "icon": "Scissors",
    "status": "live",
    "order": 20,
    "tags": [
      "split",
      "extract pages",
      "divide",
      "pdf"
    ],
    "isFeatured": true,
    "relatedTools": [
      "merge-pdf",
      "pdf-page-extractor"
    ]
  },
  {
    "id": "compress-pdf",
    "name": "Compress PDF",
    "description": "Reduce PDF file size by removing redundant data. Results vary based on content.",
    "category": "pdfkit",
    "slug": "compress-pdf",
    "route": "/tools/compress-pdf",
    "icon": "PackageMinus",
    "status": "live",
    "order": 30,
    "tags": [
      "compress",
      "reduce size",
      "optimize",
      "pdf"
    ],
    "isFeatured": true,
    "relatedTools": [
      "merge-pdf"
    ]
  },
  {
    "id": "rotate-pdf",
    "name": "Rotate PDF Pages",
    "description": "Rotate individual pages or all pages in a PDF by 90°, 180°, or 270°.",
    "category": "pdfkit",
    "slug": "rotate-pdf",
    "route": "/tools/rotate-pdf",
    "icon": "RotateCw",
    "status": "live",
    "order": 40,
    "tags": [
      "rotate",
      "orientation",
      "pdf pages"
    ],
    "relatedTools": [
      "pdf-organizer",
      "merge-pdf"
    ]
  },
  {
    "id": "pdf-organizer",
    "name": "PDF Page Organizer",
    "description": "Reorder, delete, and rearrange pages in a PDF with a drag-and-drop interface.",
    "category": "pdfkit",
    "slug": "pdf-organizer",
    "route": "/tools/pdf-organizer",
    "icon": "LayoutList",
    "status": "live",
    "order": 50,
    "tags": [
      "reorder",
      "delete pages",
      "organize",
      "pdf"
    ],
    "isFeatured": true,
    "relatedTools": [
      "merge-pdf",
      "split-pdf"
    ]
  },
  {
    "id": "pdf-page-extractor",
    "name": "Extract PDF Pages",
    "description": "Extract specific pages from a PDF and save them as a new PDF file.",
    "category": "pdfkit",
    "slug": "pdf-page-extractor",
    "route": "/tools/pdf-page-extractor",
    "icon": "FileMinus",
    "status": "live",
    "order": 60,
    "tags": [
      "extract",
      "pages",
      "select",
      "pdf"
    ],
    "relatedTools": [
      "split-pdf",
      "pdf-organizer"
    ]
  },
  {
    "id": "images-to-pdf",
    "name": "Images to PDF",
    "description": "Convert one or more images (JPG, PNG, WebP) into a single PDF document.",
    "category": "pdfkit",
    "slug": "images-to-pdf",
    "route": "/tools/images-to-pdf",
    "icon": "Images",
    "status": "live",
    "order": 70,
    "tags": [
      "images to pdf",
      "jpg to pdf",
      "png to pdf",
      "convert"
    ],
    "isFeatured": true,
    "relatedTools": [
      "pdf-to-images",
      "merge-pdf"
    ]
  },
  {
    "id": "pdf-to-images",
    "name": "PDF to Images",
    "description": "Convert each page of a PDF into a downloadable PNG or JPG image.",
    "category": "pdfkit",
    "slug": "pdf-to-images",
    "route": "/tools/pdf-to-images",
    "icon": "ImageDown",
    "status": "live",
    "order": 80,
    "tags": [
      "pdf to image",
      "screenshot",
      "png",
      "jpg"
    ],
    "relatedTools": [
      "images-to-pdf"
    ]
  },
  {
    "id": "pdf-info",
    "name": "PDF Information Viewer",
    "description": "View PDF metadata including page count, creator, creation date, and file size.",
    "category": "pdfkit",
    "slug": "pdf-info",
    "route": "/tools/pdf-info",
    "icon": "FileSearch",
    "status": "live",
    "order": 90,
    "tags": [
      "pdf info",
      "metadata",
      "properties",
      "details"
    ],
    "relatedTools": [
      "merge-pdf"
    ]
  },
  {
    "id": "add-page-numbers",
    "name": "Add Page Numbers to PDF",
    "description": "Automatically add page numbers to a PDF in your preferred position and style.",
    "category": "pdfkit",
    "slug": "add-page-numbers",
    "route": "/tools/add-page-numbers",
    "icon": "Hash",
    "status": "live",
    "order": 100,
    "tags": [
      "page numbers",
      "footer",
      "header",
      "pdf"
    ],
    "relatedTools": [
      "pdf-organizer",
      "merge-pdf"
    ]
  },
  {
    "id": "pdf-watermark",
    "name": "Add Text Watermark to PDF",
    "description": "Add a custom text watermark to all pages of a PDF document.",
    "category": "pdfkit",
    "slug": "pdf-watermark",
    "route": "/tools/pdf-watermark",
    "icon": "Stamp",
    "status": "live",
    "order": 110,
    "tags": [
      "watermark",
      "text overlay",
      "pdf",
      "branding"
    ],
    "relatedTools": [
      "pdf-organizer"
    ]
  },
  {
    "id": "pdf-to-pptx",
    "name": "PDF to PowerPoint (.pptx)",
    "description": "Convert Canva & AI PDF slides to editable PowerPoint presentations with Preserve Layout & Editable Content modes and OCR.",
    "category": "pdfkit",
    "slug": "pdf-to-pptx",
    "route": "/tools/pdf-to-pptx",
    "icon": "Presentation",
    "status": "live",
    "order": 120,
    "tags": [
      "pdf to pptx",
      "pdf to powerpoint",
      "canva to pptx",
      "convert pdf to slides",
      "editable presentation",
      "ocr"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "document-studio",
      "powerpoint-to-pdf",
      "pdf-to-docx",
      "images-to-pdf"
    ]
  },
  {
    "id": "pdf-to-docx",
    "name": "PDF to Word (.docx)",
    "description": "Convert PDF documents into editable Microsoft Word (.docx) files preserving headings, formatting, and tables.",
    "category": "pdfkit",
    "slug": "pdf-to-docx",
    "route": "/tools/pdf-to-docx",
    "icon": "FileText",
    "status": "live",
    "order": 130,
    "tags": [
      "pdf to docx",
      "pdf to word",
      "convert pdf to word",
      "editable docx"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "document-studio",
      "word-to-pdf",
      "pdf-to-pptx",
      "pdf-to-excel"
    ]
  },
  {
    "id": "pdf-to-excel",
    "name": "PDF to Excel (.xlsx)",
    "description": "Extract tables, rows, numbers, and data from PDF documents into formatted Microsoft Excel (.xlsx) spreadsheets.",
    "category": "pdfkit",
    "slug": "pdf-to-excel",
    "route": "/tools/pdf-to-excel",
    "icon": "Table",
    "status": "live",
    "order": 140,
    "tags": [
      "pdf to excel",
      "pdf to xlsx",
      "extract tables",
      "spreadsheet"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "document-studio",
      "pdf-to-docx",
      "csv-to-json"
    ]
  },
  {
    "id": "background-remover",
    "name": "Background Remover",
    "description": "Automatically remove image background with AI precision and export transparent PNGs.",
    "category": "imagekit",
    "slug": "background-remover",
    "route": "/tools/background-remover",
    "icon": "Sparkles",
    "status": "live",
    "order": 10,
    "tags": [
      "background remover",
      "transparent",
      "png",
      "ai",
      "isolate",
      "cutout",
      "remove bg"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "image-cutout",
      "image-enhancer",
      "image-compressor",
      "image-format-converter"
    ]
  },
  {
    "id": "image-enhancer",
    "name": "Image Enhancer",
    "description": "Enhance image clarity, recover blurred textures, and boost contrast automatically.",
    "category": "imagekit",
    "slug": "image-enhancer",
    "route": "/tools/image-enhancer",
    "icon": "Sparkles",
    "status": "live",
    "order": 20,
    "tags": [
      "enhance",
      "clarity",
      "sharpen",
      "ai",
      "upscale",
      "photo quality",
      "unblur"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "image-upscaler",
      "background-remover",
      "image-compressor"
    ]
  },
  {
    "id": "image-cutout",
    "name": "Image Cutout",
    "description": "Isolate subjects and people from photos to create clean transparent cutout assets.",
    "category": "imagekit",
    "slug": "image-cutout",
    "route": "/tools/image-cutout",
    "icon": "Scissors",
    "status": "live",
    "order": 30,
    "tags": [
      "cutout",
      "isolate subject",
      "transparent",
      "ecommerce",
      "product photo",
      "clip"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "background-remover",
      "image-cropper",
      "passport-photo-maker"
    ]
  },
  {
    "id": "image-upscaler",
    "name": "Image Upscaler",
    "description": "Increase image resolution by 2x or 4x with advanced super-resolution detail enhancement.",
    "category": "imagekit",
    "slug": "image-upscaler",
    "route": "/tools/image-upscaler",
    "icon": "Maximize2",
    "status": "live",
    "order": 40,
    "tags": [
      "upscale",
      "super resolution",
      "2x",
      "4x",
      "enlarge",
      "high resolution",
      "clarity"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "image-enhancer",
      "image-resizer",
      "image-compressor"
    ]
  },
  {
    "id": "image-compressor",
    "name": "Image Compressor",
    "description": "Compress JPG, PNG, and WebP images to reduce file size without visible quality loss.",
    "category": "imagekit",
    "slug": "image-compressor",
    "route": "/tools/image-compressor",
    "icon": "Minimize2",
    "status": "live",
    "order": 50,
    "tags": [
      "compress",
      "jpg",
      "png",
      "webp",
      "optimize",
      "reduce size"
    ],
    "isFeatured": true,
    "relatedTools": [
      "image-resizer",
      "image-format-converter",
      "target-file-size-compressor"
    ]
  },
  {
    "id": "image-resizer",
    "name": "Image Resizer",
    "description": "Resize images to exact pixel dimensions or by percentage while preserving aspect ratio.",
    "category": "imagekit",
    "slug": "image-resizer",
    "route": "/tools/image-resizer",
    "icon": "Expand",
    "status": "live",
    "order": 60,
    "tags": [
      "resize",
      "dimensions",
      "width",
      "height",
      "scale"
    ],
    "isFeatured": true,
    "relatedTools": [
      "image-compressor",
      "image-cropper"
    ]
  },
  {
    "id": "image-cropper",
    "name": "Image Cropper",
    "description": "Crop images to any custom dimensions or preset aspect ratios.",
    "category": "imagekit",
    "slug": "image-cropper",
    "route": "/tools/image-cropper",
    "icon": "Crop",
    "status": "live",
    "order": 70,
    "tags": [
      "crop",
      "trim",
      "aspect ratio",
      "cut"
    ],
    "relatedTools": [
      "image-resizer",
      "image-rotator"
    ]
  },
  {
    "id": "image-format-converter",
    "name": "Image Format Converter",
    "description": "Convert images between JPG, PNG, WebP, and other formats.",
    "category": "imagekit",
    "slug": "image-format-converter",
    "route": "/tools/image-format-converter",
    "icon": "RefreshCw",
    "status": "live",
    "order": 80,
    "tags": [
      "convert",
      "jpg",
      "png",
      "webp",
      "format"
    ],
    "isFeatured": true,
    "relatedTools": [
      "image-compressor",
      "image-resizer",
      "target-file-size-compressor"
    ]
  },
  {
    "id": "image-rotator",
    "name": "Image Rotator & Flipper",
    "description": "Rotate images by 90°, 180°, or any custom angle, and flip horizontally or vertically.",
    "category": "imagekit",
    "slug": "image-rotator",
    "route": "/tools/image-rotator",
    "icon": "RotateCw",
    "status": "live",
    "order": 90,
    "tags": [
      "rotate",
      "flip",
      "mirror",
      "orientation"
    ],
    "relatedTools": [
      "image-cropper",
      "image-resizer"
    ]
  },
  {
    "id": "image-to-base64",
    "name": "Image to Base64",
    "description": "Convert any image to a Base64 data URL string for use in CSS or HTML.",
    "category": "imagekit",
    "slug": "image-to-base64",
    "route": "/tools/image-to-base64",
    "icon": "Binary",
    "status": "live",
    "order": 100,
    "tags": [
      "base64",
      "encode",
      "data url",
      "embed"
    ],
    "relatedTools": [
      "base64-to-image",
      "base64-encoder"
    ]
  },
  {
    "id": "base64-to-image",
    "name": "Base64 to Image",
    "description": "Decode a Base64 string back into a downloadable image file.",
    "category": "imagekit",
    "slug": "base64-to-image",
    "route": "/tools/base64-to-image",
    "icon": "FileImage",
    "status": "live",
    "order": 110,
    "tags": [
      "base64",
      "decode",
      "image"
    ],
    "relatedTools": [
      "image-to-base64"
    ]
  },
  {
    "id": "image-metadata-viewer",
    "name": "Image Metadata Viewer",
    "description": "View EXIF metadata including camera settings, GPS coordinates, and file details.",
    "category": "imagekit",
    "slug": "image-metadata-viewer",
    "route": "/tools/image-metadata-viewer",
    "icon": "Info",
    "status": "live",
    "order": 120,
    "tags": [
      "exif",
      "metadata",
      "gps",
      "camera",
      "information"
    ],
    "relatedTools": [
      "image-compressor"
    ]
  },
  {
    "id": "target-file-size-compressor",
    "name": "Target File Size Compressor",
    "description": "Compress an image to reach a specific target file size as closely as possible.",
    "category": "imagekit",
    "slug": "target-file-size-compressor",
    "route": "/tools/target-file-size-compressor",
    "icon": "Target",
    "status": "live",
    "order": 130,
    "tags": [
      "compress",
      "target size",
      "kb",
      "upload ready"
    ],
    "isFeatured": true,
    "relatedTools": [
      "image-compressor"
    ]
  },
  {
    "id": "passport-photo-maker",
    "name": "Passport Photo Maker",
    "description": "Crop and resize your photo to standard passport, visa, and ID photo dimensions.",
    "category": "imagekit",
    "slug": "passport-photo-maker",
    "route": "/tools/passport-photo-maker",
    "icon": "CreditCard",
    "status": "live",
    "order": 140,
    "tags": [
      "passport",
      "id photo",
      "visa",
      "size",
      "crop"
    ],
    "isFeatured": true,
    "relatedTools": [
      "image-cropper",
      "image-resizer"
    ]
  },
  {
    "id": "social-media-resizer",
    "name": "Social Media Image Resizer",
    "description": "Resize images to optimal dimensions for Instagram, Twitter, Facebook, LinkedIn, and YouTube.",
    "category": "imagekit",
    "slug": "social-media-resizer",
    "route": "/tools/social-media-resizer",
    "icon": "Share2",
    "status": "live",
    "order": 150,
    "tags": [
      "social media",
      "instagram",
      "twitter",
      "facebook",
      "resize"
    ],
    "relatedTools": [
      "image-resizer",
      "image-cropper"
    ]
  },
  {
    "id": "image-color-picker",
    "name": "Image Color Picker",
    "description": "Pick any color from an image and get its HEX, RGB, and HSL values.",
    "category": "imagekit",
    "slug": "image-color-picker",
    "route": "/tools/image-color-picker",
    "icon": "Pipette",
    "status": "live",
    "order": 160,
    "tags": [
      "color picker",
      "hex",
      "rgb",
      "hsl",
      "eyedropper"
    ],
    "relatedTools": [
      "color-converter"
    ]
  },
  {
    "id": "image-watermark",
    "name": "Image Watermark Tool",
    "description": "Add a custom text or transparent overlay watermark to your images.",
    "category": "imagekit",
    "slug": "image-watermark",
    "route": "/tools/image-watermark",
    "icon": "Stamp",
    "status": "live",
    "order": 170,
    "tags": [
      "watermark",
      "text overlay",
      "protect",
      "branding"
    ],
    "relatedTools": [
      "image-resizer"
    ]
  },
  {
    "id": "image-dimension-checker",
    "name": "Image Dimension Checker",
    "description": "Check the exact width, height, aspect ratio, and file size of any image.",
    "category": "imagekit",
    "slug": "image-dimension-checker",
    "route": "/tools/image-dimension-checker",
    "icon": "Ruler",
    "status": "live",
    "order": 180,
    "tags": [
      "dimensions",
      "width",
      "height",
      "file info",
      "aspect ratio"
    ],
    "relatedTools": [
      "image-metadata-viewer",
      "image-resizer"
    ]
  },
  {
    "id": "document-studio",
    "name": "Document Studio",
    "description": "Premium document conversion hub: convert PDF to editable PowerPoint, Word, Excel, and back with layout fidelity.",
    "category": "dockit",
    "slug": "document-studio",
    "route": "/tools/document-studio",
    "icon": "Sparkles",
    "status": "live",
    "order": 10,
    "tags": [
      "document studio",
      "pdf to pptx",
      "pdf to word",
      "canva converter",
      "convert",
      "pdf to docx",
      "word to pdf",
      "powerpoint to pdf",
      "pdf to excel"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "pdf-to-pptx",
      "pdf-to-docx",
      "word-to-pdf",
      "powerpoint-to-pdf",
      "pdf-to-excel",
      "images-to-pdf",
      "pdf-to-images",
      "html-to-pdf"
    ]
  },
  {
    "id": "word-to-pdf",
    "name": "Word to PDF",
    "description": "Convert Microsoft Word (.docx, .doc) documents into standard vector PDF files with clean formatting.",
    "category": "dockit",
    "slug": "word-to-pdf",
    "route": "/tools/word-to-pdf",
    "icon": "FileCheck",
    "status": "live",
    "order": 20,
    "tags": [
      "word to pdf",
      "docx to pdf",
      "convert doc to pdf",
      "document to pdf"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "document-studio",
      "pdf-to-docx",
      "powerpoint-to-pdf"
    ]
  },
  {
    "id": "powerpoint-to-pdf",
    "name": "PowerPoint to PDF",
    "description": "Convert PowerPoint (.pptx) presentations to clean widescreen 16:9 PDF documents.",
    "category": "dockit",
    "slug": "powerpoint-to-pdf",
    "route": "/tools/powerpoint-to-pdf",
    "icon": "Presentation",
    "status": "live",
    "order": 30,
    "tags": [
      "pptx to pdf",
      "powerpoint to pdf",
      "convert slides to pdf",
      "presentation to pdf"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "document-studio",
      "pdf-to-pptx",
      "word-to-pdf"
    ]
  },
  {
    "id": "html-to-pdf",
    "name": "HTML to PDF",
    "description": "Convert HTML files or raw HTML/CSS code into formatted, multi-page PDF documents.",
    "category": "dockit",
    "slug": "html-to-pdf",
    "route": "/tools/html-to-pdf",
    "icon": "Code2",
    "status": "live",
    "order": 40,
    "tags": [
      "html to pdf",
      "web to pdf",
      "convert html to pdf",
      "code to pdf"
    ],
    "isNew": true,
    "isFeatured": true,
    "relatedTools": [
      "document-studio",
      "word-to-pdf",
      "images-to-pdf"
    ]
  },
  {
    "id": "word-counter",
    "name": "Word & Character Counter",
    "description": "Count words, characters, sentences, paragraphs, and reading time in real time.",
    "category": "dockit",
    "slug": "word-counter",
    "route": "/tools/word-counter",
    "icon": "FileText",
    "status": "live",
    "order": 50,
    "tags": [
      "word count",
      "character count",
      "reading time",
      "text"
    ],
    "isFeatured": true,
    "relatedTools": [
      "case-converter",
      "text-diff"
    ]
  },
  {
    "id": "case-converter",
    "name": "Case Converter",
    "description": "Convert text to UPPERCASE, lowercase, Title Case, sentence case, and more.",
    "category": "dockit",
    "slug": "case-converter",
    "route": "/tools/case-converter",
    "icon": "CaseSensitive",
    "status": "live",
    "order": 60,
    "tags": [
      "uppercase",
      "lowercase",
      "title case",
      "text transform"
    ],
    "relatedTools": [
      "word-counter"
    ]
  },
  {
    "id": "remove-extra-spaces",
    "name": "Remove Extra Spaces",
    "description": "Clean up text by removing double spaces, leading/trailing whitespace, and blank lines.",
    "category": "dockit",
    "slug": "remove-extra-spaces",
    "route": "/tools/remove-extra-spaces",
    "icon": "AlignJustify",
    "status": "live",
    "order": 70,
    "tags": [
      "remove spaces",
      "clean text",
      "whitespace",
      "format"
    ],
    "relatedTools": [
      "word-counter",
      "case-converter"
    ]
  },
  {
    "id": "text-diff",
    "name": "Text Diff Checker",
    "description": "Compare two texts side by side and highlight additions, deletions, and changes.",
    "category": "dockit",
    "slug": "text-diff",
    "route": "/tools/text-diff",
    "icon": "GitCompare",
    "status": "live",
    "order": 80,
    "tags": [
      "diff",
      "compare",
      "changes",
      "text comparison"
    ],
    "relatedTools": [
      "word-counter"
    ]
  },
  {
    "id": "markdown-previewer",
    "name": "Markdown Previewer",
    "description": "Write Markdown on the left and see a live rendered preview on the right.",
    "category": "dockit",
    "slug": "markdown-previewer",
    "route": "/tools/markdown-previewer",
    "icon": "FileCode",
    "status": "live",
    "order": 90,
    "tags": [
      "markdown",
      "preview",
      "render",
      "md"
    ],
    "isFeatured": true,
    "relatedTools": [
      "text-diff",
      "word-counter"
    ]
  },
  {
    "id": "invoice-generator",
    "name": "Invoice Generator",
    "description": "Create professional invoices with your branding, line items, and taxes. Export to PDF.",
    "category": "dockit",
    "slug": "invoice-generator",
    "route": "/tools/invoice-generator",
    "icon": "Receipt",
    "status": "live",
    "order": 100,
    "tags": [
      "invoice",
      "billing",
      "pdf",
      "business"
    ],
    "isFeatured": true,
    "relatedTools": [
      "resume-builder"
    ]
  },
  {
    "id": "ai-summarizer",
    "name": "AI Summarizer",
    "description": "Summarize articles, research papers, and documents into clear key takeaways or executive paragraphs.",
    "category": "aikit",
    "slug": "ai-summarizer",
    "route": "/tools/ai-summarizer",
    "icon": "Sparkles",
    "status": "live",
    "order": 10,
    "tags": [
      "ai",
      "summarize",
      "summary",
      "tldr",
      "document",
      "article",
      "condense"
    ],
    "isFeatured": true,
    "relatedTools": [
      "ai-notes-summarizer",
      "ai-bullet-points",
      "ai-text-simplifier"
    ]
  },
  {
    "id": "ai-rewriter",
    "name": "Natural Writing Assistant / Rewriter",
    "description": "Rewrite sentences, enhance flow, elevate vocabulary, and improve clarity naturally.",
    "category": "aikit",
    "slug": "ai-rewriter",
    "route": "/tools/ai-rewriter",
    "icon": "Edit3",
    "status": "live",
    "order": 20,
    "tags": [
      "ai",
      "rewrite",
      "writing assistant",
      "paraphrase",
      "flow",
      "improve writing"
    ],
    "isFeatured": true,
    "relatedTools": [
      "ai-paraphraser",
      "ai-tone-changer",
      "ai-grammar-checker"
    ]
  },
  {
    "id": "ai-grammar-checker",
    "name": "Grammar Checker",
    "description": "Detect and fix grammatical issues, spelling mistakes, awkward phrasing, and punctuation errors.",
    "category": "aikit",
    "slug": "ai-grammar-checker",
    "route": "/tools/ai-grammar-checker",
    "icon": "CheckCircle2",
    "status": "live",
    "order": 30,
    "tags": [
      "ai",
      "grammar",
      "spell check",
      "proofread",
      "editing",
      "punctuation"
    ],
    "relatedTools": [
      "ai-rewriter",
      "ai-paraphraser"
    ]
  },
  {
    "id": "ai-paraphraser",
    "name": "AI Paraphraser",
    "description": "Rephrase sentences and express thoughts in multiple styles while maintaining 100% original meaning.",
    "category": "aikit",
    "slug": "ai-paraphraser",
    "route": "/tools/ai-paraphraser",
    "icon": "RefreshCw",
    "status": "live",
    "order": 40,
    "tags": [
      "ai",
      "paraphrase",
      "rephrase",
      "word changer",
      "rewrite"
    ],
    "relatedTools": [
      "ai-rewriter",
      "ai-tone-changer",
      "ai-text-simplifier"
    ]
  },
  {
    "id": "ai-tone-changer",
    "name": "Tone Changer",
    "description": "Adjust the tone of any message: professional, casual, diplomatic, persuasive, or academic.",
    "category": "aikit",
    "slug": "ai-tone-changer",
    "route": "/tools/ai-tone-changer",
    "icon": "Smile",
    "status": "live",
    "order": 50,
    "tags": [
      "ai",
      "tone",
      "voice",
      "professional",
      "diplomatic",
      "casual",
      "email tone"
    ],
    "relatedTools": [
      "ai-email-generator",
      "ai-rewriter"
    ]
  },
  {
    "id": "ai-text-simplifier",
    "name": "Text Simplifier",
    "description": "Convert dense legal, medical, or technical jargon into simple, plain English everyone understands.",
    "category": "aikit",
    "slug": "ai-text-simplifier",
    "route": "/tools/ai-text-simplifier",
    "icon": "BookOpen",
    "status": "live",
    "order": 60,
    "tags": [
      "ai",
      "simplify",
      "plain english",
      "5th grade",
      "jargon",
      "clarity"
    ],
    "relatedTools": [
      "ai-summarizer",
      "ai-bullet-points"
    ]
  },
  {
    "id": "ai-bullet-points",
    "name": "Bullet Point Generator",
    "description": "Condense long articles and disorganized meeting notes into structured, scannable bullet points.",
    "category": "aikit",
    "slug": "ai-bullet-points",
    "route": "/tools/ai-bullet-points",
    "icon": "List",
    "status": "live",
    "order": 70,
    "tags": [
      "ai",
      "bullet points",
      "list",
      "action items",
      "condense",
      "summary"
    ],
    "relatedTools": [
      "ai-summarizer",
      "ai-notes-summarizer"
    ]
  },
  {
    "id": "ai-email-generator",
    "name": "Email Draft Generator",
    "description": "Generate complete, persuasive professional emails from rough notes and key context in seconds.",
    "category": "aikit",
    "slug": "ai-email-generator",
    "route": "/tools/ai-email-generator",
    "icon": "Mail",
    "status": "live",
    "order": 80,
    "tags": [
      "ai",
      "email",
      "draft",
      "outreach",
      "follow up",
      "business communication"
    ],
    "isFeatured": true,
    "relatedTools": [
      "ai-tone-changer",
      "ai-rewriter"
    ]
  },
  {
    "id": "ai-blog-outline",
    "name": "Blog Outline Generator",
    "description": "Produce high-converting, SEO-optimized blog article outlines with H2/H3 headings and talking points.",
    "category": "aikit",
    "slug": "ai-blog-outline",
    "route": "/tools/ai-blog-outline",
    "icon": "FileText",
    "status": "live",
    "order": 90,
    "tags": [
      "ai",
      "blog",
      "outline",
      "seo",
      "content strategy",
      "headings"
    ],
    "relatedTools": [
      "ai-summarizer",
      "ai-bullet-points"
    ]
  },
  {
    "id": "ai-notes-summarizer",
    "name": "Notes Summarizer",
    "description": "Extract decisions, key deliverables, and assigned action items from messy meeting or lecture notes.",
    "category": "aikit",
    "slug": "ai-notes-summarizer",
    "route": "/tools/ai-notes-summarizer",
    "icon": "FileSpreadsheet",
    "status": "live",
    "order": 100,
    "tags": [
      "ai",
      "notes",
      "meeting notes",
      "action items",
      "transcription",
      "lecture"
    ],
    "relatedTools": [
      "ai-summarizer",
      "ai-bullet-points"
    ]
  },
  {
    "id": "ai-flashcard-generator",
    "name": "Flashcard Generator",
    "description": "Generate active-recall study flashcards and Q&A pairs from any textbook or study guide.",
    "category": "aikit",
    "slug": "ai-flashcard-generator",
    "route": "/tools/ai-flashcard-generator",
    "icon": "Layers",
    "status": "live",
    "order": 110,
    "tags": [
      "ai",
      "flashcards",
      "study",
      "student",
      "quiz",
      "memorization"
    ],
    "relatedTools": [
      "ai-quiz-generator",
      "ai-text-simplifier"
    ]
  },
  {
    "id": "ai-quiz-generator",
    "name": "Quiz Question Generator",
    "description": "Create multi-choice and true/false assessment questions with verified answers and explanations.",
    "category": "aikit",
    "slug": "ai-quiz-generator",
    "route": "/tools/ai-quiz-generator",
    "icon": "HelpCircle",
    "status": "live",
    "order": 120,
    "tags": [
      "ai",
      "quiz",
      "test",
      "exam",
      "multiple choice",
      "questions"
    ],
    "relatedTools": [
      "ai-flashcard-generator",
      "ai-summarizer"
    ]
  },
  {
    "id": "ai-code-explainer",
    "name": "Code Explainer",
    "description": "Understand unfamiliar code snippets, complex algorithms, and data structures with plain-language explanations.",
    "category": "aikit",
    "slug": "ai-code-explainer",
    "route": "/tools/ai-code-explainer",
    "icon": "Code2",
    "status": "live",
    "order": 130,
    "tags": [
      "ai",
      "code",
      "explain code",
      "developer",
      "algorithm",
      "complexity",
      "debugging"
    ],
    "isFeatured": true,
    "relatedTools": [
      "ai-error-explainer",
      "ai-readme-generator"
    ]
  },
  {
    "id": "ai-error-explainer",
    "name": "Error Message Explainer",
    "description": "Decode cryptic compiler errors, stack traces, and framework warnings with step-by-step fix guides.",
    "category": "aikit",
    "slug": "ai-error-explainer",
    "route": "/tools/ai-error-explainer",
    "icon": "AlertCircle",
    "status": "live",
    "order": 140,
    "tags": [
      "ai",
      "error",
      "stack trace",
      "debug",
      "compiler",
      "fix error"
    ],
    "relatedTools": [
      "ai-code-explainer",
      "ai-readme-generator"
    ]
  },
  {
    "id": "ai-readme-generator",
    "name": "README Generator",
    "description": "Generate comprehensive, professional GitHub README.md markdown documentation for any project.",
    "category": "aikit",
    "slug": "ai-readme-generator",
    "route": "/tools/ai-readme-generator",
    "icon": "FileCode",
    "status": "live",
    "order": 150,
    "tags": [
      "ai",
      "readme",
      "markdown",
      "github",
      "documentation",
      "open source"
    ],
    "relatedTools": [
      "ai-code-explainer",
      "ai-blog-outline"
    ]
  },
  {
    "id": "csv-to-json",
    "name": "CSV to JSON",
    "description": "Convert CSV data to JSON format, with optional header row support.",
    "category": "devkit",
    "slug": "csv-to-json",
    "route": "/tools/csv-to-json",
    "icon": "ArrowRightLeft",
    "status": "live",
    "order": 10,
    "tags": [
      "csv",
      "json",
      "convert",
      "data"
    ],
    "relatedTools": [
      "json-to-csv",
      "json-formatter"
    ]
  },
  {
    "id": "json-to-csv",
    "name": "JSON to CSV",
    "description": "Convert JSON arrays into CSV files you can open in Excel or Google Sheets.",
    "category": "devkit",
    "slug": "json-to-csv",
    "route": "/tools/json-to-csv",
    "icon": "Table",
    "status": "live",
    "order": 20,
    "tags": [
      "json",
      "csv",
      "convert",
      "spreadsheet"
    ],
    "relatedTools": [
      "csv-to-json",
      "json-formatter"
    ]
  },
  {
    "id": "json-formatter",
    "name": "JSON Formatter & Validator",
    "description": "Format, validate, and minify JSON data with syntax highlighting.",
    "category": "devkit",
    "slug": "json-formatter",
    "route": "/tools/json-formatter",
    "icon": "Braces",
    "status": "live",
    "order": 30,
    "tags": [
      "json",
      "format",
      "validate",
      "minify",
      "pretty print"
    ],
    "isFeatured": true,
    "relatedTools": [
      "csv-to-json",
      "jwt-decoder"
    ]
  },
  {
    "id": "base64-encoder",
    "name": "Base64 Encoder / Decoder",
    "description": "Encode text or data to Base64 and decode Base64 strings back to plain text.",
    "category": "devkit",
    "slug": "base64-encoder",
    "route": "/tools/base64-encoder",
    "icon": "Binary",
    "status": "live",
    "order": 40,
    "tags": [
      "base64",
      "encode",
      "decode",
      "text"
    ],
    "isFeatured": true,
    "relatedTools": [
      "url-encoder",
      "image-to-base64"
    ]
  },
  {
    "id": "url-encoder",
    "name": "URL Encoder / Decoder",
    "description": "Encode and decode URL components to handle special characters correctly.",
    "category": "devkit",
    "slug": "url-encoder",
    "route": "/tools/url-encoder",
    "icon": "Link",
    "status": "live",
    "order": 50,
    "tags": [
      "url",
      "encode",
      "decode",
      "percent encoding"
    ],
    "relatedTools": [
      "base64-encoder",
      "url-parser"
    ]
  },
  {
    "id": "uuid-generator",
    "name": "UUID Generator",
    "description": "Generate UUID v4 identifiers — cryptographically random and unique.",
    "category": "devkit",
    "slug": "uuid-generator",
    "route": "/tools/uuid-generator",
    "icon": "Fingerprint",
    "status": "live",
    "order": 60,
    "tags": [
      "uuid",
      "guid",
      "unique id",
      "random"
    ],
    "isFeatured": true,
    "relatedTools": [
      "password-generator",
      "hash-generator"
    ]
  },
  {
    "id": "password-generator",
    "name": "Password Generator",
    "description": "Generate strong, cryptographically secure passwords with custom length and character sets.",
    "category": "devkit",
    "slug": "password-generator",
    "route": "/tools/password-generator",
    "icon": "KeyRound",
    "status": "live",
    "order": 70,
    "tags": [
      "password",
      "secure",
      "random",
      "generate"
    ],
    "isFeatured": true,
    "relatedTools": [
      "uuid-generator",
      "hash-generator"
    ]
  },
  {
    "id": "hash-generator",
    "name": "Hash Generator",
    "description": "Generate MD5, SHA-1, SHA-256, and SHA-512 hashes for text or file content.",
    "category": "devkit",
    "slug": "hash-generator",
    "route": "/tools/hash-generator",
    "icon": "Hash",
    "status": "live",
    "order": 80,
    "tags": [
      "hash",
      "sha256",
      "md5",
      "sha1",
      "crypto"
    ],
    "relatedTools": [
      "password-generator",
      "uuid-generator"
    ]
  },
  {
    "id": "regex-tester",
    "name": "Regex Tester",
    "description": "Test and debug regular expressions against sample text with match highlighting.",
    "category": "devkit",
    "slug": "regex-tester",
    "route": "/tools/regex-tester",
    "icon": "Regex",
    "status": "live",
    "order": 90,
    "tags": [
      "regex",
      "regular expression",
      "pattern",
      "match",
      "test"
    ],
    "relatedTools": [
      "json-formatter"
    ]
  },
  {
    "id": "jwt-decoder",
    "name": "JWT Decoder",
    "description": "Decode JWT tokens to inspect their header and payload. Note: this does not verify signatures.",
    "category": "devkit",
    "slug": "jwt-decoder",
    "route": "/tools/jwt-decoder",
    "icon": "Key",
    "status": "live",
    "order": 100,
    "tags": [
      "jwt",
      "token",
      "decode",
      "json web token"
    ],
    "relatedTools": [
      "json-formatter",
      "base64-encoder"
    ]
  },
  {
    "id": "color-converter",
    "name": "Color Converter",
    "description": "Convert colors between HEX, RGB, HSL, HSV, and CMYK formats instantly.",
    "category": "devkit",
    "slug": "color-converter",
    "route": "/tools/color-converter",
    "icon": "Palette",
    "status": "live",
    "order": 110,
    "tags": [
      "color",
      "hex",
      "rgb",
      "hsl",
      "convert"
    ],
    "relatedTools": [
      "image-color-picker"
    ]
  },
  {
    "id": "lorem-ipsum",
    "name": "Lorem Ipsum Generator",
    "description": "Generate placeholder Lorem Ipsum text by paragraphs, sentences, or words.",
    "category": "devkit",
    "slug": "lorem-ipsum",
    "route": "/tools/lorem-ipsum",
    "icon": "TextCursorInput",
    "status": "live",
    "order": 120,
    "tags": [
      "lorem ipsum",
      "placeholder text",
      "dummy content",
      "generate"
    ],
    "relatedTools": [
      "word-counter"
    ]
  },
  {
    "id": "timestamp-converter",
    "name": "Unix Timestamp Converter",
    "description": "Convert Unix timestamps to human-readable dates and vice versa. Supports multiple timezones.",
    "category": "devkit",
    "slug": "timestamp-converter",
    "route": "/tools/timestamp-converter",
    "icon": "Clock",
    "status": "live",
    "order": 130,
    "tags": [
      "unix timestamp",
      "epoch",
      "date",
      "time",
      "convert"
    ],
    "relatedTools": [
      "uuid-generator"
    ]
  },
  {
    "id": "html-entity-encoder",
    "name": "HTML Entity Encoder / Decoder",
    "description": "Encode and decode HTML entities to safely embed text in HTML documents.",
    "category": "devkit",
    "slug": "html-entity-encoder",
    "route": "/tools/html-entity-encoder",
    "icon": "Code",
    "status": "live",
    "order": 140,
    "tags": [
      "html",
      "entities",
      "encode",
      "decode",
      "&amp;"
    ],
    "relatedTools": [
      "url-encoder",
      "base64-encoder"
    ]
  },
  {
    "id": "url-parser",
    "name": "URL Parser",
    "description": "Parse a URL into its components: protocol, hostname, path, query parameters, and hash.",
    "category": "devkit",
    "slug": "url-parser",
    "route": "/tools/url-parser",
    "icon": "Globe",
    "status": "live",
    "order": 150,
    "tags": [
      "url",
      "parse",
      "query string",
      "hostname"
    ],
    "relatedTools": [
      "url-encoder"
    ]
  },
  {
    "id": "qr-code-scanner",
    "name": "QR Code Scanner",
    "description": "Scan a QR code from an uploaded image or using your camera.",
    "category": "qrkit",
    "slug": "qr-code-scanner",
    "route": "/tools/qr-code-scanner",
    "icon": "ScanQrCode",
    "status": "live",
    "order": 10,
    "tags": [
      "qr code",
      "scan",
      "camera",
      "read"
    ],
    "relatedTools": [
      "qr-studio",
      "qr-url",
      "qr-wifi"
    ]
  },
  {
    "id": "qr-url",
    "name": "URL QR Code",
    "description": "Create a QR code for any website URL. Download as PNG or SVG.",
    "category": "qrkit",
    "slug": "qr-url",
    "route": "/tools/qr-url",
    "icon": "Link",
    "status": "live",
    "order": 20,
    "tags": [
      "qr",
      "url",
      "link",
      "website"
    ],
    "isFeatured": true,
    "relatedTools": [
      "qr-text",
      "qr-wifi"
    ]
  },
  {
    "id": "qr-text",
    "name": "Text QR Code",
    "description": "Encode any plain text message in a QR code.",
    "category": "qrkit",
    "slug": "qr-text",
    "route": "/tools/qr-text",
    "icon": "MessageSquare",
    "status": "live",
    "order": 30,
    "tags": [
      "qr",
      "text",
      "message"
    ],
    "relatedTools": [
      "qr-url",
      "qr-wifi"
    ]
  },
  {
    "id": "qr-wifi",
    "name": "Wi-Fi QR Code",
    "description": "Generate a QR code that connects guests to your Wi-Fi when scanned.",
    "category": "qrkit",
    "slug": "qr-wifi",
    "route": "/tools/qr-wifi",
    "icon": "Wifi",
    "status": "live",
    "order": 40,
    "tags": [
      "qr",
      "wifi",
      "network",
      "guest"
    ],
    "isFeatured": true,
    "relatedTools": [
      "qr-url",
      "qr-vcard"
    ]
  },
  {
    "id": "qr-vcard",
    "name": "Contact Card QR Code",
    "description": "Create a vCard QR code that lets people save your contact info by scanning.",
    "category": "qrkit",
    "slug": "qr-vcard",
    "route": "/tools/qr-vcard",
    "icon": "ContactRound",
    "status": "live",
    "order": 50,
    "tags": [
      "qr",
      "vcard",
      "contact",
      "business card"
    ],
    "relatedTools": [
      "qr-studio",
      "qr-url",
      "qr-wifi"
    ]
  },
  {
    "id": "qr-studio",
    "name": "Advanced QR Studio",
    "description": "Design custom static & dynamic QR codes with colors, eye patterns, center logos, and vector export.",
    "category": "qrkit",
    "slug": "qr-studio",
    "route": "/tools/qr-studio",
    "icon": "QrCode",
    "status": "live",
    "order": 60,
    "tags": [
      "qr",
      "qr studio",
      "custom qr",
      "dynamic qr",
      "vector",
      "logo",
      "generator",
      "svg"
    ],
    "isFeatured": true,
    "relatedTools": [
      "qr-url",
      "qr-text",
      "qr-wifi",
      "qr-code-scanner"
    ]
  },
  {
    "id": "gpa-calculator",
    "name": "GPA Calculator",
    "description": "Calculate your GPA with custom grade scale. Supports 4.0, 10-point, and custom scales.",
    "category": "studentkit",
    "slug": "gpa-calculator",
    "route": "/tools/gpa-calculator",
    "icon": "Calculator",
    "status": "live",
    "order": 10,
    "tags": [
      "gpa",
      "grades",
      "academic",
      "university"
    ],
    "isFeatured": true,
    "relatedTools": [
      "cgpa-calculator",
      "percentage-calculator"
    ]
  },
  {
    "id": "cgpa-calculator",
    "name": "CGPA Calculator",
    "description": "Calculate Cumulative GPA across multiple semesters with configurable grade systems.",
    "category": "studentkit",
    "slug": "cgpa-calculator",
    "route": "/tools/cgpa-calculator",
    "icon": "TrendingUp",
    "status": "live",
    "order": 20,
    "tags": [
      "cgpa",
      "cumulative gpa",
      "semesters",
      "academic"
    ],
    "relatedTools": [
      "gpa-calculator"
    ]
  },
  {
    "id": "percentage-calculator",
    "name": "Percentage Calculator",
    "description": "Calculate percentages, percentage change, marks obtained vs total, and more.",
    "category": "studentkit",
    "slug": "percentage-calculator",
    "route": "/tools/percentage-calculator",
    "icon": "Percent",
    "status": "live",
    "order": 30,
    "tags": [
      "percentage",
      "marks",
      "calculate",
      "math"
    ],
    "relatedTools": [
      "gpa-calculator",
      "scientific-calculator"
    ]
  },
  {
    "id": "pomodoro-timer",
    "name": "Pomodoro Timer",
    "description": "Study with the Pomodoro technique — 25 minutes focus, 5 minutes break.",
    "category": "studentkit",
    "slug": "pomodoro-timer",
    "route": "/tools/pomodoro-timer",
    "icon": "Timer",
    "status": "live",
    "order": 40,
    "tags": [
      "pomodoro",
      "timer",
      "study",
      "focus",
      "productivity"
    ],
    "isFeatured": true,
    "relatedTools": [
      "flashcard-creator"
    ]
  },
  {
    "id": "flashcard-creator",
    "name": "Flashcard Creator",
    "description": "Create and study digital flashcards with a flip animation for effective memorization.",
    "category": "studentkit",
    "slug": "flashcard-creator",
    "route": "/tools/flashcard-creator",
    "icon": "BookOpen",
    "status": "live",
    "order": 50,
    "tags": [
      "flashcards",
      "study",
      "memorize",
      "quiz",
      "learning"
    ],
    "relatedTools": [
      "pomodoro-timer"
    ]
  },
  {
    "id": "unit-converter",
    "name": "Unit Converter",
    "description": "Convert between length, weight, temperature, area, speed, volume, and data units.",
    "category": "studentkit",
    "slug": "unit-converter",
    "route": "/tools/unit-converter",
    "icon": "ArrowLeftRight",
    "status": "live",
    "order": 60,
    "tags": [
      "unit",
      "convert",
      "metric",
      "imperial",
      "length",
      "weight",
      "temperature"
    ],
    "isFeatured": true,
    "relatedTools": [
      "scientific-calculator",
      "percentage-calculator"
    ]
  },
  {
    "id": "scientific-calculator",
    "name": "Scientific Calculator",
    "description": "A full-featured scientific calculator with trigonometric, logarithmic, and algebraic functions.",
    "category": "studentkit",
    "slug": "scientific-calculator",
    "route": "/tools/scientific-calculator",
    "icon": "CalculatorIcon",
    "status": "live",
    "order": 70,
    "tags": [
      "calculator",
      "scientific",
      "math",
      "trigonometry",
      "algebra"
    ],
    "relatedTools": [
      "percentage-calculator",
      "unit-converter"
    ]
  },
  {
    "id": "citation-formatter",
    "name": "Citation Formatter",
    "description": "Format citations in APA, MLA, Chicago, and Harvard styles for books, websites, and journals.",
    "category": "studentkit",
    "slug": "citation-formatter",
    "route": "/tools/citation-formatter",
    "icon": "Quote",
    "status": "live",
    "order": 80,
    "tags": [
      "citation",
      "apa",
      "mla",
      "chicago",
      "harvard",
      "reference"
    ],
    "relatedTools": [
      "word-counter"
    ]
  },
  {
    "id": "resume-builder",
    "name": "Resume Builder",
    "description": "Build a professional resume with guided sections. Export to PDF.",
    "category": "careerkit",
    "slug": "resume-builder",
    "route": "/tools/resume-builder",
    "icon": "FileUser",
    "status": "live",
    "order": 10,
    "tags": [
      "resume",
      "cv",
      "professional",
      "job application",
      "pdf"
    ],
    "isFeatured": true,
    "relatedTools": [
      "cover-letter-builder",
      "job-tracker"
    ]
  },
  {
    "id": "cover-letter-builder",
    "name": "Cover Letter Builder",
    "description": "Create a customized cover letter from editable templates. Export to PDF.",
    "category": "careerkit",
    "slug": "cover-letter-builder",
    "route": "/tools/cover-letter-builder",
    "icon": "Mail",
    "status": "live",
    "order": 20,
    "tags": [
      "cover letter",
      "job application",
      "template",
      "professional"
    ],
    "isFeatured": true,
    "relatedTools": [
      "resume-builder",
      "job-tracker"
    ]
  },
  {
    "id": "job-tracker",
    "name": "Job Application Tracker",
    "description": "Track your job applications, statuses, interview dates, and notes in one place.",
    "category": "careerkit",
    "slug": "job-tracker",
    "route": "/tools/job-tracker",
    "icon": "Kanban",
    "status": "live",
    "order": 30,
    "tags": [
      "job tracker",
      "applications",
      "interview",
      "career"
    ],
    "relatedTools": [
      "resume-builder",
      "cover-letter-builder"
    ]
  },
  {
    "id": "skills-checklist",
    "name": "Skills Checklist",
    "description": "Assess and track your professional skills with a structured checklist by domain.",
    "category": "careerkit",
    "slug": "skills-checklist",
    "route": "/tools/skills-checklist",
    "icon": "CheckSquare",
    "status": "live",
    "order": 40,
    "tags": [
      "skills",
      "checklist",
      "professional development",
      "assessment"
    ],
    "relatedTools": [
      "resume-builder"
    ]
  },
  {
    "id": "aspect-ratio-calculator",
    "name": "Aspect Ratio Calculator",
    "description": "Calculate equivalent dimensions when resizing while maintaining a specific aspect ratio.",
    "category": "mediakit",
    "slug": "aspect-ratio-calculator",
    "route": "/tools/aspect-ratio-calculator",
    "icon": "RectangleHorizontal",
    "status": "live",
    "order": 10,
    "tags": [
      "aspect ratio",
      "dimensions",
      "resolution",
      "scale"
    ],
    "relatedTools": [
      "image-resizer"
    ]
  },
  {
    "id": "file-size-calculator",
    "name": "Media File Size Calculator",
    "description": "Estimate video or audio file sizes based on bitrate, resolution, and duration.",
    "category": "mediakit",
    "slug": "file-size-calculator",
    "route": "/tools/file-size-calculator",
    "icon": "HardDrive",
    "status": "live",
    "order": 20,
    "tags": [
      "file size",
      "video",
      "audio",
      "bitrate",
      "calculate"
    ],
    "relatedTools": [
      "aspect-ratio-calculator"
    ]
  },
  {
    "id": "privacy-password-generator",
    "name": "Secure Password Generator",
    "description": "Generate cryptographically secure passwords using the browser's Web Crypto API.",
    "category": "privacykit",
    "slug": "privacy-password-generator",
    "route": "/tools/privacy-password-generator",
    "icon": "ShieldCheck",
    "status": "live",
    "order": 10,
    "tags": [
      "password",
      "secure",
      "privacy",
      "crypto"
    ],
    "isFeatured": true,
    "relatedTools": [
      "hash-generator"
    ]
  },
  {
    "id": "privacy-hash-generator",
    "name": "Privacy Hash Generator",
    "description": "Hash sensitive data using SHA-256 or SHA-512 in the browser. No data is sent anywhere.",
    "category": "privacykit",
    "slug": "privacy-hash-generator",
    "route": "/tools/privacy-hash-generator",
    "icon": "Lock",
    "status": "live",
    "order": 20,
    "tags": [
      "hash",
      "sha256",
      "privacy",
      "crypto",
      "secure"
    ],
    "relatedTools": [
      "privacy-password-generator"
    ]
  }
];

const CATEGORY_ORDER_MAP = new Map<ToolCategory, number>(
  CATEGORIES.map((c) => [c.id, c.order])
);

/**
 * Deterministic, stably ordered tool list sorted by category order, then explicit tool order.
 * Never reorders randomly during render or refresh.
 */
export const TOOLS: Tool[] = [...RAW_TOOLS].sort((a, b) => {
  const catDiff = (CATEGORY_ORDER_MAP.get(a.category) ?? 999) - (CATEGORY_ORDER_MAP.get(b.category) ?? 999);
  if (catDiff !== 0) return catDiff;
  const orderDiff = a.order - b.order;
  if (orderDiff !== 0) return orderDiff;
  return a.id.localeCompare(b.id);
});

// ─── Helper Functions ─────────────────────────────────────────────────────────

export const getOrderedCategories = (): ToolCategory_[] =>
  [...CATEGORIES].sort((a, b) => a.order - b.order);

export const getToolsByCategory = (categoryId: string): Tool[] =>
  TOOLS.filter((t) => t.category === categoryId).sort((a, b) => a.order - b.order);

export const getGroupedTools = (
  tools: Tool[] = TOOLS
): { category: ToolCategory_; tools: Tool[] }[] =>
  getOrderedCategories()
    .map((category) => ({
      category,
      tools: tools
        .filter((t) => t.category === category.id)
        .sort((a, b) => a.order - b.order),
    }))
    .filter((group) => group.tools.length > 0);

export const getToolBySlug = (slug: string): Tool | undefined => {
  const canonical = resolveToolSlugAlias(slug);
  return TOOLS.find((t) => t.slug === canonical);
};

export const getFeaturedTools = (): Tool[] =>
  TOOLS.filter((t) => t.isFeatured && t.status === 'live');

export const getCategoryById = (id: string): ToolCategory_ | undefined =>
  CATEGORIES.find((c) => c.id === id);

export const getLiveTools = (): Tool[] =>
  TOOLS.filter((t) => t.status === 'live');

export const getRelatedTools = (toolId: string): Tool[] => {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool?.relatedTools) return [];
  return tool.relatedTools
    .map((id) => TOOLS.find((t) => t.id === id))
    .filter(Boolean) as Tool[];
};
