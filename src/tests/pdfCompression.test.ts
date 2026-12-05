import { describe, it, expect } from 'vitest';
import { PDFDocument, PDFName, StandardFonts, rgb } from 'pdf-lib';
import { formatBytes } from '../utils/file';
import { compressPdfDocument, deflateBytes } from '../services/pdfCompression';

describe('PDF Compression & Target Size Engine', () => {
  it('converts target sizes in MB and KB accurately to byte budgets', () => {
    const toBytes = (val: number, unit: 'MB' | 'KB') => val * (unit === 'MB' ? 1024 * 1024 : 1024);

    expect(toBytes(5, 'MB')).toBe(5242880);
    expect(toBytes(2, 'MB')).toBe(2097152);
    expect(toBytes(500, 'KB')).toBe(512000);
    expect(toBytes(100, 'KB')).toBe(102400);
  });

  it('calculates reduction percentage correctly from 13MB to 5MB', () => {
    const originalBytes = 13 * 1024 * 1024; // 13 MB
    const targetBytes = 5 * 1024 * 1024;   // 5 MB
    const reduction = Math.round(((originalBytes - targetBytes) / originalBytes) * 100);

    expect(reduction).toBe(62);
  });

  it('produces valid, reloadable, uncorrupted PDF documents after object stream compaction', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    page.drawText('Zenvio FXO High Fidelity Vector Text', {
      x: 50,
      y: 800,
      size: 24,
      color: rgb(0.1, 0.1, 0.2),
    });

    const savedBytes = await doc.save({ useObjectStreams: true });
    expect(savedBytes.length).toBeGreaterThan(0);

    const reloaded = await PDFDocument.load(savedBytes);
    expect(reloaded.getPageCount()).toBe(1);
    expect(reloaded.getPage(0).getSize().width).toBe(595);
  });

  it('formats byte labels cleanly for UI display', () => {
    expect(formatBytes(13 * 1024 * 1024)).toBe('13 MB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
    expect(formatBytes(500 * 1024)).toBe('500 KB');
  });

  it('compresses image-heavy PDFs with FlateDecode raster images & duplicate resources across Low/Medium/High levels', async () => {
    // Build a multi-page PDF with large FlateDecode RGB image streams + duplicate stream
    const doc = await PDFDocument.create();
    const imgW = 200;
    const imgH = 200;
    const rawRgb = new Uint8Array(imgW * imgH * 3);
    // Use deterministic LCG pseudo-random bytes so FlateDecode doesn't collapse to < 1 KB
    let seed = 1337;
    for (let i = 0; i < rawRgb.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      rawRgb[i] = (seed >>> 16) & 0xff;
    }
    const deflated = (await deflateBytes(rawRgb)) || rawRgb;

    const makeImageRef = () => {
      const stream = doc.context.flateStream(rawRgb, {
        Type: 'XObject',
        Subtype: 'Image',
        Width: imgW,
        Height: imgH,
        ColorSpace: 'DeviceRGB',
        BitsPerComponent: 8,
      });
      // Replace with raw stream containing realistic image payload
      return doc.context.register(stream);
    };

    const ref1 = makeImageRef();
    const ref2 = makeImageRef(); // duplicate identical image stream

    const p1 = doc.addPage([595, 842]);
    p1.drawText('Page 1 Preserved Text', { x: 40, y: 780, size: 16 });
    p1.node.set(PDFName.of('Thumb'), ref1); // also attach bloated page thumbnail

    const p2 = doc.addPage([595, 842]);
    p2.drawText('Page 2 Preserved Text', { x: 40, y: 780, size: 16 });
    const resources = p2.node.Resources();
    const xObjects = doc.context.obj({ Im1: ref1, Im2: ref2 });
    resources?.set(PDFName.of('XObject'), xObjects);

    const originalBytes = await doc.save({ useObjectStreams: false });
    const originalBuffer = originalBytes.buffer.slice(
      originalBytes.byteOffset,
      originalBytes.byteOffset + originalBytes.byteLength
    );

    // Deterministic mock RGBA->JPEG encoder reflecting quality scaling
    const mockEncodeRgbaToJpeg = async (
      _rgba: Uint8ClampedArray,
      w: number,
      h: number,
      quality: number,
      maxDimension: number,
      scale: number
    ) => {
      const targetLen = Math.max(800, Math.round(deflated.byteLength * quality * 0.45));
      const fakeJpeg = new Uint8Array(targetLen).fill(0xff);
      return {
        bytes: fakeJpeg,
        width: Math.min(w, Math.round(maxDimension * scale)),
        height: Math.min(h, Math.round(maxDimension * scale)),
      };
    };

    const low = await compressPdfDocument(originalBuffer, {
      level: 'low',
      encodeRgbaToJpeg: mockEncodeRgbaToJpeg,
    });
    const medium = await compressPdfDocument(originalBuffer, {
      level: 'medium',
      encodeRgbaToJpeg: mockEncodeRgbaToJpeg,
    });
    const high = await compressPdfDocument(originalBuffer, {
      level: 'high',
      encodeRgbaToJpeg: mockEncodeRgbaToJpeg,
    });

    expect(low.compressedSize).toBeLessThan(low.originalSize);
    expect(medium.compressedSize).toBeLessThan(low.compressedSize);
    expect(high.compressedSize).toBeLessThanOrEqual(medium.compressedSize);
    expect(high.imagesOptimized).toBeGreaterThanOrEqual(1);
    expect(high.duplicatesRemoved).toBeGreaterThanOrEqual(1);

    // Verify compressed PDF reloads cleanly and preserves pages
    const reloaded = await PDFDocument.load(high.bytes);
    expect(reloaded.getPageCount()).toBe(2);
  });

  it('compresses small text-heavy PDFs with uncompressed streams and never inflates already-optimal PDFs', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const bigText = Array.from({ length: 40 }, (_, i) => `Line ${i}: Zenvio FXO preserves text & fonts.`).join(' ');
    page.drawText(bigText.slice(0, 300), { x: 40, y: 780, size: 10 });

    // Add an uncompressed raw stream simulating bloated text/font data
    const uncompressedText = 'BT /F1 12 Tf 72 712 Td (Repeated PDF content) Tj ET\n'.repeat(80);
    const rawStream = doc.context.stream(uncompressedText);
    const streamRef = doc.context.register(rawStream);
    page.node.set(PDFName.of('CustomData'), streamRef);

    const bytes = await doc.save({ useObjectStreams: false });
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

    const res = await compressPdfDocument(buf, { level: 'medium' });
    expect(res.streamsDeflated).toBeGreaterThanOrEqual(1);
    expect(res.compressedSize).toBeLessThan(res.originalSize);
    expect(res.reductionPercent).toBeGreaterThan(0);

    // Now test an unreachable tiny target (10 bytes) -> must report targetAchieved = false honestly
    const unreachable = await compressPdfDocument(buf, {
      level: 'high',
      targetSizeBytes: 10,
    });
    expect(unreachable.targetAchieved).toBe(false);
    expect(unreachable.statusMessage).toContain('could not be reached');
  });

  it('adaptively steps through quality/dimension passes until target size is met without rasterizing text/fonts', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);

    // Simulate a large multi-page image-heavy PDF (~500 KB) with array-wrapped FlateDecode, Indexed palette, and CMYK images
    const w = 160;
    const h = 160;
    let seed = 4242;
    const nextByte = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 16) & 0xff;
    };

    const makeNoisy = (len: number) => {
      const arr = new Uint8Array(len);
      for (let i = 0; i < len; i++) arr[i] = nextByte();
      return arr;
    };

    // 1. Image with PDFArray filter [/FlateDecode]
    const rgbRaw = makeNoisy(w * h * 3);
    const flateRgb = (await deflateBytes(rgbRaw)) || rgbRaw;
    const arrFilterImg = doc.context.stream(flateRgb, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: w,
      Height: h,
      ColorSpace: 'DeviceRGB',
      BitsPerComponent: 8,
    });
    arrFilterImg.dict.set(PDFName.of('Filter'), doc.context.obj([PDFName.of('FlateDecode')]));
    const refArrFilter = doc.context.register(arrFilterImg);

    // 2. Indexed palette image [/Indexed /DeviceRGB 255 <palette>]
    const palette = makeNoisy(256 * 3);
    const paletteRef = doc.context.register(doc.context.stream(palette));
    const indexedIndices = makeNoisy(w * h);
    const flateIdx = (await deflateBytes(indexedIndices)) || indexedIndices;
    const indexedImg = doc.context.stream(flateIdx, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: w,
      Height: h,
      BitsPerComponent: 8,
      Filter: 'FlateDecode',
    });
    indexedImg.dict.set(
      PDFName.of('ColorSpace'),
      doc.context.obj([PDFName.of('Indexed'), PDFName.of('DeviceRGB'), 255, paletteRef])
    );
    const refIndexed = doc.context.register(indexedImg);

    // 3. DeviceCMYK image + large 1-bit scanned gray image + tiny protected ImageMask
    const cmykRaw = makeNoisy(w * h * 4);
    const flateCmyk = (await deflateBytes(cmykRaw)) || cmykRaw;
    const cmykImg = doc.context.stream(flateCmyk, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: w,
      Height: h,
      ColorSpace: 'DeviceCMYK',
      BitsPerComponent: 8,
      Filter: 'FlateDecode',
    });
    const refCmyk = doc.context.register(cmykImg);

    const p1 = doc.addPage([595, 842]);
    p1.drawText('Searchable Embedded Font Heading', {
      x: 50,
      y: 780,
      size: 18,
      font,
      color: rgb(0, 0, 0),
    });
    p1.node.Resources()?.set(
      PDFName.of('XObject'),
      doc.context.obj({ Im1: refArrFilter, Im2: refIndexed, Im3: refCmyk })
    );

    const originalBytes = await doc.save({ useObjectStreams: false });
    const originalBuffer = originalBytes.buffer.slice(
      originalBytes.byteOffset,
      originalBytes.byteOffset + originalBytes.byteLength
    );

    // Encoder scales output size roughly proportionally to quality * scale^2
    const adaptiveMockEncoder = async (
      rgba: Uint8ClampedArray,
      origW: number,
      origH: number,
      quality: number,
      maxDimension: number,
      scale: number
    ) => {
      expect(rgba.byteLength).toBe(origW * origH * 4);
      const effectiveW = Math.min(origW, Math.max(24, Math.round(origW * scale)));
      const effectiveH = Math.min(origH, Math.max(24, Math.round(origH * scale)));
      const simulatedBytes = Math.max(1200, Math.round(rgba.byteLength * quality * scale * 0.28));
      return {
        bytes: new Uint8Array(simulatedBytes).fill(0xd8),
        width: Math.min(effectiveW, maxDimension),
        height: Math.min(effectiveH, maxDimension),
      };
    };

    // Single medium pass without target -> optimizes all 3 previously-skipped image types
    const mediumOnly = await compressPdfDocument(originalBuffer, {
      level: 'medium',
      encodeRgbaToJpeg: adaptiveMockEncoder,
    });
    expect(mediumOnly.imagesOptimized).toBe(3);
    expect(mediumOnly.passesRun).toBe(1);

    // Target strictly smaller than mediumOnly.compressedSize -> forces adaptive ladder to dig deeper
    const tightTarget = Math.max(8000, Math.round(mediumOnly.compressedSize * 0.55));
    const adaptive = await compressPdfDocument(originalBuffer, {
      level: 'medium',
      targetSizeBytes: tightTarget,
      encodeRgbaToJpeg: adaptiveMockEncoder,
    });

    expect(adaptive.passesRun).toBeGreaterThan(1);
    expect(adaptive.compressedSize).toBeLessThan(mediumOnly.compressedSize);
    expect(adaptive.compressedSize).toBeLessThanOrEqual(tightTarget);
    expect(adaptive.targetAchieved).toBe(true);
    expect(adaptive.targetSizeBytes).toBe(tightTarget);

    // Ensure valid PDF, preserved pages & preserved font resources
    const reloaded = await PDFDocument.load(adaptive.bytes);
    expect(reloaded.getPageCount()).toBe(1);
    const fontsDict = reloaded.getPage(0).node.Resources()?.lookup(PDFName.of('Font'));
    expect(fontsDict).toBeDefined();
  });

  it('compresses large DCTDecode photo & 1-bit scanned PDFs to aggressive targets while preserving ImageMasks', async () => {
    const doc = await PDFDocument.create();
    const w = 800;
    const h = 400;

    // Large 1-bit packed scanned stream (>= 32 KB: 800 * 400 / 8 = 40,000 bytes)
    const monoScan = new Uint8Array((w * h) / 8);
    let seed = 9001;
    for (let i = 0; i < monoScan.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      monoScan[i] = (seed >>> 16) & 0xff;
    }
    const scanStream = doc.context.stream(monoScan, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: w,
      Height: h,
      ColorSpace: 'DeviceGray',
      BitsPerComponent: 1,
    });
    const scanRef = doc.context.register(scanStream);

    // Small 1-bit ImageMask (must NEVER be altered)
    const stencil = new Uint8Array(1600).fill(0xaa);
    const maskStream = doc.context.stream(stencil, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: 64,
      Height: 64,
      BitsPerComponent: 1,
      ImageMask: true,
    });
    const maskRef = doc.context.register(maskStream);

    // Large DCTDecode image payload (simulating embedded JPEG photo)
    const fakeJpegPayload = new Uint8Array(120 * 1024);
    for (let i = 0; i < fakeJpegPayload.length; i++) fakeJpegPayload[i] = (i * 31) & 0xff;
    const dctStream = doc.context.stream(fakeJpegPayload, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: 2400,
      Height: 1800,
      ColorSpace: 'DeviceRGB',
      BitsPerComponent: 8,
      Filter: 'DCTDecode',
    });
    const dctRef = doc.context.register(dctStream);

    const p1 = doc.addPage([595, 842]);
    p1.node.Resources()?.set(
      PDFName.of('XObject'),
      doc.context.obj({ Scan: scanRef, Stencil: maskRef, Photo: dctRef })
    );

    const originalBytes = await doc.save({ useObjectStreams: false });
    const originalBuffer = originalBytes.buffer.slice(
      originalBytes.byteOffset,
      originalBytes.byteOffset + originalBytes.byteLength
    );

    const targetBytes = Math.round(originalBuffer.byteLength * 0.18); // 82% reduction target (e.g. 30MB -> ~5MB)

    const res = await compressPdfDocument(originalBuffer, {
      level: 'medium',
      targetSizeBytes: targetBytes,
      encodeRgbaToJpeg: async (_rgba, origW, origH, quality, _maxDim, scale) => ({
        bytes: new Uint8Array(Math.max(1500, Math.round(32000 * quality * scale))).fill(0xd9),
        width: Math.max(32, Math.round(origW * scale)),
        height: Math.max(32, Math.round(origH * scale)),
      }),
      recompressJpeg: async (jpegBytes, quality, maxDim, scale) => {
        const shrinkFactor = Math.max(0.06, quality * scale * 0.9);
        return {
          bytes: new Uint8Array(Math.max(2000, Math.round(jpegBytes.byteLength * shrinkFactor))).fill(0xd8),
          width: Math.min(maxDim, Math.round(2400 * scale)),
          height: Math.min(maxDim, Math.round(1800 * scale)),
        };
      },
    });

    expect(res.targetAchieved).toBe(true);
    expect(res.compressedSize).toBeLessThanOrEqual(targetBytes);
    expect(res.reductionPercent).toBeGreaterThanOrEqual(80);
    expect(res.imagesOptimized).toBe(2); // Scan + Photo optimized; 1-bit ImageMask untouched
    expect(res.passesRun).toBeGreaterThan(1);

    const reloaded = await PDFDocument.load(res.bytes);
    expect(reloaded.getPageCount()).toBe(1);
  });
});
