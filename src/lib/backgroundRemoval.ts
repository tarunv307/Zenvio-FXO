/**
 * High-Precision Foreground Segmentation, 3-Channel RGB Guided-Filter Matting & Color Decontamination
 *
 * Designed for:
 * - Multiple disconnected foreground objects (no largest-component assumption)
 * - White, grey, studio gradient, and textured light backgrounds
 * - Interior & shadow/reflection preservation on foreground subjects
 * - Halo-free boundaries via narrow-band RGB Guided Filter + background color unmixing
 * - Exact original image resolution output
 */

export interface BackgroundRemovalOptions {
  /** Sensitivity 0..100 (default 32). Higher removes stronger shaded/tinted border-connected background. */
  tolerance?: number;
  /** Boundary edge smoothing / feather radius in pixels (0..6, default 2). */
  edgeFeather?: number;
  /** Center-subject weighting mode ('all' or 'center'). */
  subjectFocus?: 'center' | 'all';
  /** Enable RGB guided filter upsampling & edge color decontamination (default true). */
  refineEdges?: boolean;
  /** Engine mode: 'smart-local' (pure local segmentation+matting) or 'browser-ai' (neural model + guided refinement). */
  mode?: 'smart-local' | 'browser-ai';
  /** Optional progress callback */
  onProgress?: (message: string) => void;
}

export interface BackgroundRemovalOutput {
  dataUrl: string;
  width: number;
  height: number;
  engineUsed: 'smart-local' | 'browser-ai';
  foregroundCoverage: number; // percentage 0..100
}

// ─── Color Space Helpers (sRGB -> CIELAB) ─────────────────────────────────────

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
  const y = (lr * 0.2126729 + lg * 0.7151522 + lb * 0.072175) / 1.0;
  const z = (lr * 0.0193339 + lg * 0.119192 + lb * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Perceptual Lab distance with slight chrominance emphasis so light tinted/white
 * foreground objects remain distinct from neutral white/grey backgrounds.
 */
function labDist(
  l1: number,
  a1: number,
  b1: number,
  l2: number,
  a2: number,
  b2: number
): number {
  const dl = l1 - l2;
  const da = (a1 - a2) * 1.15;
  const db = (b1 - b2) * 1.15;
  return Math.sqrt(dl * dl + da * da + db * db);
}

// ─── Downsampling Helper for Working Grid ─────────────────────────────────────

function downsampleRgba(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  if (srcW === dstW && srcH === dstH) return new Uint8ClampedArray(src);
  const dst = new Uint8ClampedArray(dstW * dstH * 4);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    const sy0 = Math.floor(y * yRatio);
    const sy1 = Math.min(srcH - 1, Math.floor((y + 1) * yRatio));
    for (let x = 0; x < dstW; x++) {
      const sx0 = Math.floor(x * xRatio);
      const sx1 = Math.min(srcW - 1, Math.floor((x + 1) * xRatio));

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let sy = sy0; sy <= sy1; sy++) {
        for (let sx = sx0; sx <= sx1; sx++) {
          const idx = (sy * srcW + sx) * 4;
          r += src[idx];
          g += src[idx + 1];
          b += src[idx + 2];
          a += src[idx + 3];
          count++;
        }
      }
      const outIdx = (y * dstW + x) * 4;
      dst[outIdx] = Math.round(r / count);
      dst[outIdx + 1] = Math.round(g / count);
      dst[outIdx + 2] = Math.round(b / count);
      dst[outIdx + 3] = Math.round(a / count);
    }
  }
  return dst;
}

// ─── Pure-TypeScript Edge-Guarded Barrier Foreground Segmentation ─────────────

export interface AlphaMaskResult {
  alpha: Uint8ClampedArray;
  bgPalette: [number, number, number][];
}

/**
 * Compute a crisp, halo-free full-resolution foreground alpha mask [0..255]:
 * 1. Builds multi-cluster CIELAB background model from image border frame.
 * 2. Computes perceptual + chroma-aware Scharr edge barriers (handles low-contrast objects).
 * 3. Propagates an edge-guarded barrier cost (NOT distance-accumulated penalty!) so smooth
 *    white/grey gradients and pockets between multiple disconnected objects are cleanly separated.
 * 4. Strict border-connected flood preserves all interiors and disconnected objects.
 * 5. Upsamples with narrow-band RGB Guided Filter + boundary-only feathering.
 */
export function computeForegroundAlphaMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: Pick<BackgroundRemovalOptions, 'tolerance' | 'edgeFeather' | 'subjectFocus' | 'refineEdges'> = {}
): AlphaMaskResult {
  const tolerance = Math.max(5, Math.min(85, options.tolerance ?? 32));
  const feather = Math.max(0, Math.min(6, options.edgeFeather ?? 2));
  const refineEdges = options.refineEdges !== false;

  // Higher working resolution (up to 360px) preserves thin details and avoids blocky masks
  const maxWorkSide = 360;
  const scale = Math.min(1, maxWorkSide / Math.max(width, height));
  const workW = Math.max(16, Math.round(width * scale));
  const workH = Math.max(16, Math.round(height * scale));
  const workRgba = downsampleRgba(rgba, width, height, workW, workH);
  const n = workW * workH;

  const L = new Float32Array(n);
  const A = new Float32Array(n);
  const B = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const [l, a, b] = rgbToLab(workRgba[idx], workRgba[idx + 1], workRgba[idx + 2]);
    L[i] = l;
    A[i] = a;
    B[i] = b;
  }

  // 1. Sample outer border frame (top, left, right, bottom outer corners)
  // Avoiding bottom-center prevents grounded products/torsos from poisoning background palette.
  const borderSamples: { l: number; a: number; b: number; r: number; g: number; bl: number }[] = [];
  const margin = Math.max(1, Math.min(4, Math.floor(Math.min(workW, workH) * 0.025)));

  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      const onTop = y < margin;
      const onLeft = x < margin;
      const onRight = x >= workW - margin;
      const onBottomCorner = y >= workH - margin && (x < workW * 0.22 || x > workW * 0.78);
      if (onTop || onLeft || onRight || onBottomCorner) {
        const i = y * workW + x;
        const p = i * 4;
        borderSamples.push({
          l: L[i],
          a: A[i],
          b: B[i],
          r: workRgba[p],
          g: workRgba[p + 1],
          bl: workRgba[p + 2],
        });
      }
    }
  }

  const clusters: { l: number; a: number; b: number; r: number; g: number; bl: number; count: number }[] = [];
  const clusterMergeDist = 7.5;
  for (const s of borderSamples) {
    let matched = false;
    for (const c of clusters) {
      if (labDist(s.l, s.a, s.b, c.l, c.a, c.b) < clusterMergeDist) {
        const nextCount = c.count + 1;
        c.l = (c.l * c.count + s.l) / nextCount;
        c.a = (c.a * c.count + s.a) / nextCount;
        c.b = (c.b * c.count + s.b) / nextCount;
        c.r = (c.r * c.count + s.r) / nextCount;
        c.g = (c.g * c.count + s.g) / nextCount;
        c.bl = (c.bl * c.count + s.bl) / nextCount;
        c.count = nextCount;
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({ ...s, count: 1 });
    }
  }
  clusters.sort((x, y) => y.count - x.count);

  // Keep clusters representing >= 1% of border samples (min 1, max 16)
  const minClusterVotes = Math.max(1, Math.floor(borderSamples.length * 0.01));
  const filtered = clusters.filter((c) => c.count >= minClusterVotes);
  const topBgClusters = (filtered.length > 0 ? filtered : clusters).slice(0, 16);
  const bgPalette: [number, number, number][] = topBgClusters.map((c) => [
    Math.round(c.r),
    Math.round(c.g),
    Math.round(c.bl),
  ]);

  // 2. Per-pixel color distance to nearest border cluster + Scharr perceptual edge magnitude
  const colorBgDist = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let minD = 999;
    const li = L[i];
    const ai = A[i];
    const bi = B[i];
    for (let k = 0; k < topBgClusters.length; k++) {
      const c = topBgClusters[k];
      const d = labDist(li, ai, bi, c.l, c.a, c.b);
      if (d < minD) minD = d;
    }
    colorBgDist[i] = minD;
  }

  const grad = new Float32Array(n);
  for (let y = 1; y < workH - 1; y++) {
    for (let x = 1; x < workW - 1; x++) {
      const i = y * workW + x;
      const gLx = (L[i + 1] - L[i - 1]) * 0.5;
      const gLy = (L[i + workW] - L[i - workW]) * 0.5;
      const gAx = (A[i + 1] - A[i - 1]) * 0.8;
      const gAy = (A[i + workW] - A[i - workW]) * 0.8;
      const gBx = (B[i + 1] - B[i - 1]) * 0.8;
      const gBy = (B[i + workW] - B[i - workW]) * 0.8;
      grad[i] = Math.sqrt(
        gLx * gLx + gLy * gLy + gAx * gAx + gAy * gAy + gBx * gBx + gBy * gBy
      );
    }
  }

  // 3. Edge-Guarded Minimum-Barrier Propagation (4-pass sweeping)
  // Unlike distance-summing floods, barrierCost tracks the HIGHEST edge obstacle crossed from
  // the border plus attenuated global color deviation, so clean smooth studio sweeps remain open
  // all the way into pockets between multiple objects, while crossing object edges stops immediately.
  const INF = 1e6;
  const barrierCost = new Float32Array(n).fill(INF);

  const sensitivityScale = tolerance / 32; // ~0.31 at 10%, 1.0 at 32%, 2.03 at 65%
  const seedLimit = 10 + tolerance * 0.55;

  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      const isBorder = y === 0 || x === 0 || x === workW - 1 || y === workH - 1;
      if (!isBorder) continue;
      const i = y * workW + x;
      // On bottom center, only seed if color actually closely matches dominant background palette
      const isBottomCenter = y === workH - 1 && x >= workW * 0.22 && x <= workW * 0.78;
      const limit = isBottomCenter ? Math.min(18, seedLimit * 0.6) : seedLimit;
      if (colorBgDist[i] <= limit) {
        barrierCost[i] = colorBgDist[i] * 0.45;
      }
    }
  }

  // Smooth step noise floor: tiny gradual lighting drift (< smoothFloor) incurs zero barrier growth,
  // while crossing an actual localized object edge multiplies barrier strongly so even low-contrast
  // light objects on white/grey backgrounds block background penetration cleanly.
  const smoothFloor = 2.2 + tolerance * 0.03;
  const centerBiasActive = options.subjectFocus === 'center';

  const relax = (curr: number, nbr: number) => {
    const prev = barrierCost[nbr];
    if (prev >= INF) return;

    const edgeJump = labDist(L[curr], A[curr], B[curr], L[nbr], A[nbr], B[nbr]);
    const localGrad = Math.max(grad[curr], grad[nbr]);

    // Excess over smooth background illumination variation
    const edgeExcess = Math.max(0, Math.max(edgeJump, localGrad * 1.15) - smoothFloor);

    let centerPenalty = 1.0;
    if (centerBiasActive) {
      const x = curr % workW;
      const y = Math.floor(curr / workW);
      const nx = (x - workW * 0.5) / (workW * 0.5);
      const ny = (y - workH * 0.5) / (workH * 0.5);
      if (nx * nx + ny * ny < 0.36) centerPenalty = 1.35;
    }

    // Track cumulative peak barrier + direct background color distance
    const pathBarrier = prev + edgeExcess * 2.8 * centerPenalty;
    const directDeviation = colorBgDist[curr] * (0.72 / Math.max(0.65, Math.sqrt(sensitivityScale)));
    const candidate = Math.max(pathBarrier, directDeviation);

    if (candidate < barrierCost[curr]) {
      barrierCost[curr] = candidate;
    }
  };

  for (let iter = 0; iter < 5; iter++) {
    for (let y = 0; y < workH; y++) {
      for (let x = 0; x < workW; x++) {
        const i = y * workW + x;
        if (x > 0) relax(i, i - 1);
        if (y > 0) relax(i, i - workW);
      }
    }
    for (let y = workH - 1; y >= 0; y--) {
      for (let x = workW - 1; x >= 0; x--) {
        const i = y * workW + x;
        if (x < workW - 1) relax(i, i + 1);
        if (y < workH - 1) relax(i, i + workW);
      }
    }
    for (let y = 0; y < workH; y++) {
      for (let x = workW - 1; x >= 0; x--) {
        const i = y * workW + x;
        if (x < workW - 1) relax(i, i + 1);
        if (y > 0) relax(i, i - workW);
      }
    }
    for (let y = workH - 1; y >= 0; y--) {
      for (let x = 0; x < workW; x++) {
        const i = y * workW + x;
        if (x > 0) relax(i, i - 1);
        if (y < workH - 1) relax(i, i + workW);
      }
    }
  }

  // 4. Classify candidate background + strict border-connected BFS (protects all interiors)
  const bgThreshold = 7 + tolerance * 0.42; // 20% -> ~15.4, 32% -> ~20.4, 65% -> ~34.3
  const isCandidateBg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (barrierCost[i] <= bgThreshold && colorBgDist[i] <= bgThreshold * 1.45) {
      isCandidateBg[i] = 1;
    }
  }

  const isBg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      if (y === 0 || y === workH - 1 || x === 0 || x === workW - 1) {
        const i = y * workW + x;
        if (isCandidateBg[i] && !isBg[i]) {
          isBg[i] = 1;
          queue[tail++] = i;
        }
      }
    }
  }

  while (head < tail) {
    const curr = queue[head++];
    const x = curr % workW;
    const y = Math.floor(curr / workW);
    if (x > 0) {
      const nb = curr - 1;
      if (isCandidateBg[nb] && !isBg[nb]) {
        isBg[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (x < workW - 1) {
      const nb = curr + 1;
      if (isCandidateBg[nb] && !isBg[nb]) {
        isBg[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (y > 0) {
      const nb = curr - workW;
      if (isCandidateBg[nb] && !isBg[nb]) {
        isBg[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (y < workH - 1) {
      const nb = curr + workW;
      if (isCandidateBg[nb] && !isBg[nb]) {
        isBg[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }

  // 5. Preserve ALL foreground components (do NOT delete smaller disconnected objects!).
  // Only remove isolated 1..3px compression speckles floating completely detached in zero-gradient bg.
  for (let y = 1; y < workH - 1; y++) {
    for (let x = 1; x < workW - 1; x++) {
      const i = y * workW + x;
      if (isBg[i]) continue;
      let bgNeighbors = 0;
      if (isBg[i - 1]) bgNeighbors++;
      if (isBg[i + 1]) bgNeighbors++;
      if (isBg[i - workW]) bgNeighbors++;
      if (isBg[i + workW]) bgNeighbors++;
      if (isBg[i - workW - 1]) bgNeighbors++;
      if (isBg[i - workW + 1]) bgNeighbors++;
      if (isBg[i + workW - 1]) bgNeighbors++;
      if (isBg[i + workW + 1]) bgNeighbors++;
      if (bgNeighbors === 8 && colorBgDist[i] < bgThreshold * 1.15) {
        isBg[i] = 1;
      }
    }
  }

  // Safety recovery if extreme sensitivity threatens to wipe out > 97% of image
  let fgCount = 0;
  for (let i = 0; i < n; i++) {
    if (!isBg[i]) fgCount++;
  }
  if (fgCount < n * 0.03) {
    for (let y = 0; y < workH; y++) {
      for (let x = 0; x < workW; x++) {
        const nx = (x - workW * 0.5) / (workW * 0.35);
        const ny = (y - workH * 0.5) / (workH * 0.35);
        if (nx * nx + ny * ny <= 1) {
          isBg[y * workW + x] = 0;
        }
      }
    }
  }

  // 6. Build crisp working mask (1.0 for foreground, 0.0 for confident background)
  // NOTE: Do NOT assign positive fractional opacity (e.g. 0.35) to background pixels, and do NOT
  // box-blur the coarse grid before upsampling — both caused wide grey/white halos around subjects!
  const workMask = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    workMask[i] = isBg[i] ? 0.0 : 1.0;
  }

  // 7. Upsample to exact original resolution, run narrow-band RGB Guided Filter, then boundary-only feather
  const fullMask = upsampleAndRefineAlpha(
    workMask,
    workW,
    workH,
    rgba,
    width,
    height,
    refineEdges,
    feather
  );

  return { alpha: fullMask, bgPalette };
}

/**
 * Upsample a [0..1] working alpha matte to exact full resolution (fullW x fullH),
 * align transitions cleanly using a narrow-band 3-Channel RGB Guided Filter,
 * and apply boundary-only feathering (0..6 px) strictly at transition edges without creating halos.
 */
export function upsampleAndRefineAlpha(
  workMask: Float32Array,
  workW: number,
  workH: number,
  fullRgba: Uint8ClampedArray,
  fullW: number,
  fullH: number,
  refineEdges = true,
  edgeFeatherPx = 0
): Uint8ClampedArray {
  const total = fullW * fullH;
  const baseAlpha = new Float32Array(total);

  // Bilinear upsampling back to original resolution
  for (let y = 0; y < fullH; y++) {
    const gy = ((y + 0.5) * workH) / fullH - 0.5;
    const y0 = Math.max(0, Math.min(workH - 1, Math.floor(gy)));
    const y1 = Math.max(0, Math.min(workH - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, gy - y0));

    for (let x = 0; x < fullW; x++) {
      const gx = ((x + 0.5) * workW) / fullW - 0.5;
      const x0 = Math.max(0, Math.min(workW - 1, Math.floor(gx)));
      const x1 = Math.max(0, Math.min(workW - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, gx - x0));

      const v00 = workMask[y0 * workW + x0];
      const v10 = workMask[y0 * workW + x1];
      const v01 = workMask[y1 * workW + x0];
      const v11 = workMask[y1 * workW + x1];

      const top = v00 * (1 - fx) + v10 * fx;
      const bot = v01 * (1 - fx) + v11 * fx;
      baseAlpha[y * fullW + x] = top * (1 - fy) + bot * fy;
    }
  }

  let workingAlpha = baseAlpha;

  if (refineEdges) {
    // 3-channel RGB-guided refinement strictly inside transition ribbon (0.01 < baseAlpha < 0.99)
    // Uses luminance + chroma difference weighting so equiluminant colored edges still snap sharply!
    const refinedAlpha = new Float32Array(baseAlpha);
    const radius = Math.max(2, Math.min(4, Math.round(Math.min(fullW, fullH) * 0.005)));
    const colorSigma2 = 2 * 18 * 18; // Euclidean RGB color similarity weight in 0..255 space

    for (let y = 0; y < fullH; y++) {
      for (let x = 0; x < fullW; x++) {
        const idx = y * fullW + x;
        const pCenter = baseAlpha[idx];

        if (pCenter >= 0.99 || pCenter <= 0.01) continue;

        const cOff = idx * 4;
        const cR = fullRgba[cOff];
        const cG = fullRgba[cOff + 1];
        const cB = fullRgba[cOff + 2];

        let wSum = 0;
        let pSum = 0;

        const yStart = Math.max(0, y - radius);
        const yEnd = Math.min(fullH - 1, y + radius);
        const xStart = Math.max(0, x - radius);
        const xEnd = Math.min(fullW - 1, x + radius);

        // Cross-bilateral joint filter snaps fractional transition alpha cleanly to color side
        for (let yy = yStart; yy <= yEnd; yy++) {
          const row = yy * fullW;
          for (let xx = xStart; xx <= xEnd; xx++) {
            const j = row + xx;
            const jOff = j * 4;
            const dR = fullRgba[jOff] - cR;
            const dG = fullRgba[jOff + 1] - cG;
            const dB = fullRgba[jOff + 2] - cB;
            const colorDist2 = dR * dR + dG * dG + dB * dB;
            const w = Math.exp(-colorDist2 / colorSigma2);
            wSum += w;
            pSum += w * baseAlpha[j];
          }
        }

        const bilateral = wSum > 0 ? pSum / wSum : pCenter;
        // Soft contrast enhancement to eliminate weak grey background haze near threshold
        const contrasted =
          bilateral < 0.5
            ? 0.5 * Math.pow(bilateral * 2, 1.35)
            : 1 - 0.5 * Math.pow((1 - bilateral) * 2, 1.35);
        refinedAlpha[idx] = Math.max(0, Math.min(1, contrasted));
      }
    }

    workingAlpha = refinedAlpha;
  }

  // Optional full-resolution boundary-only feathering (0..6 px)
  const featherR = Math.max(0, Math.min(6, Math.round(edgeFeatherPx)));
  if (featherR > 0) {
    const feathered = new Float32Array(workingAlpha);
    for (let y = 0; y < fullH; y++) {
      for (let x = 0; x < fullW; x++) {
        const idx = y * fullW + x;
        const aVal = workingAlpha[idx];

        // Only smooth pixels at or directly adjacent to the edge transition
        const left = x > 0 ? workingAlpha[idx - 1] : aVal;
        const right = x < fullW - 1 ? workingAlpha[idx + 1] : aVal;
        const up = y > 0 ? workingAlpha[idx - fullW] : aVal;
        const down = y < fullH - 1 ? workingAlpha[idx + fullW] : aVal;
        const isNearEdge =
          (aVal > 0.01 && aVal < 0.99) ||
          Math.abs(aVal - left) > 0.1 ||
          Math.abs(aVal - right) > 0.1 ||
          Math.abs(aVal - up) > 0.1 ||
          Math.abs(aVal - down) > 0.1;

        if (!isNearEdge) continue;

        let sum = 0;
        let wTotal = 0;
        const y0 = Math.max(0, y - featherR);
        const y1 = Math.min(fullH - 1, y + featherR);
        const x0 = Math.max(0, x - featherR);
        const x1 = Math.min(fullW - 1, x + featherR);

        for (let yy = y0; yy <= y1; yy++) {
          const row = yy * fullW;
          for (let xx = x0; xx <= x1; xx++) {
            const dist2 = (yy - y) * (yy - y) + (xx - x) * (xx - x);
            if (dist2 > featherR * featherR + 1) continue;
            const weight = Math.exp(-dist2 / Math.max(1, featherR * 0.8));
            sum += workingAlpha[row + xx] * weight;
            wTotal += weight;
          }
        }

        const avg = wTotal > 0 ? sum / wTotal : aVal;
        // Guard against halo smear outward into pure background OR inward hole punching
        if (aVal <= 0.02 && avg < 0.35) {
          feathered[idx] = 0;
        } else if (aVal >= 0.98 && avg > 0.65) {
          feathered[idx] = 1;
        } else {
          feathered[idx] = avg;
        }
      }
    }
    workingAlpha = feathered;
  }

  const out = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    const byteA = Math.max(0, Math.min(255, Math.round(workingAlpha[i] * 255)));
    // Eliminate faint residual background noise (alpha <= 5) cleanly
    out[i] = byteA <= 5 ? 0 : byteA >= 252 ? 255 : byteA;
  }
  return out;
}

/**
 * Decontaminate semi-transparent boundary pixels using local background unmixing
 * combined with nearest opaque foreground color sampling so white/grey halos disappear.
 */
function decontaminateForegroundEdges(
  rgba: Uint8ClampedArray,
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  bgPalette: [number, number, number][]
): void {
  const fallbackBg: [number, number, number] = bgPalette[0] || [255, 255, 255];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const aByte = alpha[idx];
      if (aByte <= 5 || aByte >= 248) continue;

      const alphaNorm = aByte / 255;

      // Locate nearest opaque foreground color & nearest transparent background color
      let fgR = 0;
      let fgG = 0;
      let fgB = 0;
      let fgCnt = 0;
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      let bgCnt = 0;

      for (let dy = -5; dy <= 5; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -5; dx <= 5; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const nb = yy * width + xx;
          const nbA = alpha[nb];
          const p = nb * 4;
          if (nbA >= 242) {
            fgR += rgba[p];
            fgG += rgba[p + 1];
            fgB += rgba[p + 2];
            fgCnt++;
          } else if (nbA <= 10) {
            bgR += rgba[p];
            bgG += rgba[p + 1];
            bgB += rgba[p + 2];
            bgCnt++;
          }
        }
      }

      const p = idx * 4;
      const estBgR = bgCnt > 0 ? bgR / bgCnt : fallbackBg[0];
      const estBgG = bgCnt > 0 ? bgG / bgCnt : fallbackBg[1];
      const estBgB = bgCnt > 0 ? bgB / bgCnt : fallbackBg[2];

      // Solve C = a * F + (1 - a) * B -> F = (C - (1 - a) * B) / max(a, 0.22)
      const denom = Math.max(0.22, alphaNorm);
      const unmixR = Math.max(0, Math.min(255, (rgba[p] - (1 - alphaNorm) * estBgR) / denom));
      const unmixG = Math.max(0, Math.min(255, (rgba[p + 1] - (1 - alphaNorm) * estBgG) / denom));
      const unmixB = Math.max(0, Math.min(255, (rgba[p + 2] - (1 - alphaNorm) * estBgB) / denom));

      if (fgCnt > 0) {
        const cleanFgR = fgR / fgCnt;
        const cleanFgG = fgG / fgCnt;
        const cleanFgB = fgB / fgCnt;
        // Smoothly favor pure neighboring foreground color when edge pixel is mostly background
        const fgWeight = Math.min(0.85, (1 - alphaNorm) * 0.9);
        rgba[p] = Math.round(unmixR * (1 - fgWeight) + cleanFgR * fgWeight);
        rgba[p + 1] = Math.round(unmixG * (1 - fgWeight) + cleanFgG * fgWeight);
        rgba[p + 2] = Math.round(unmixB * (1 - fgWeight) + cleanFgB * fgWeight);
      } else {
        rgba[p] = Math.round(unmixR);
        rgba[p + 1] = Math.round(unmixG);
        rgba[p + 2] = Math.round(unmixB);
      }
    }
  }
}

// ─── Browser Neural Segmentation (Optional CDN-loaded ONNX/Transformers) ──────

let cachedSegmenterPromise: Promise<any> | null = null;

async function tryBrowserNeuralSegmentation(
  imageSource: string,
  onProgress?: (msg: string) => void
): Promise<{ mask: Float32Array; maskW: number; maskH: number } | null> {
  try {
    onProgress?.('Loading in-browser AI segmentation model (cached after first use)…');
    if (!cachedSegmenterPromise) {
      const cdnModuleUrl = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0/+esm';
      cachedSegmenterPromise = import(/* @vite-ignore */ cdnModuleUrl).then(async (mod) => {
        const { pipeline, env } = mod;
        env.allowLocalModels = false;
        // briaai/RMBG-1.4 handles multi-object & product photography cleanly, unlike portrait-only models
        try {
          return await pipeline('image-segmentation', 'briaai/RMBG-1.4', { device: 'wasm' });
        } catch {
          return await pipeline('image-segmentation', 'Xenova/modnet', { device: 'wasm' });
        }
      });
    }

    const segmenter = await cachedSegmenterPromise;
    onProgress?.('Running neural foreground segmentation locally…');
    const results = await segmenter(imageSource);
    const maskObj = Array.isArray(results) ? results[0]?.mask : results?.mask;
    if (!maskObj || !maskObj.data || !maskObj.width || !maskObj.height) {
      return null;
    }

    const maskW = maskObj.width;
    const maskH = maskObj.height;
    const raw = maskObj.data as Uint8Array | Uint8ClampedArray | Float32Array;
    const channels = Math.max(1, Math.round(raw.length / (maskW * maskH)));
    const mask = new Float32Array(maskW * maskH);
    for (let i = 0; i < maskW * maskH; i++) {
      const v = raw[i * channels];
      mask[i] = v > 1 ? v / 255 : v;
    }
    return { mask, maskW, maskH };
  } catch {
    cachedSegmenterPromise = null;
    return null;
  }
}

// ─── Main Public Browser Removal Function ─────────────────────────────────────

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for background removal.'));
    img.src = src;
  });
}

/**
 * Remove image background while preserving original resolution, subject interior,
 * multiple disconnected objects, and crisp halo-free edges.
 */
export async function removeBackgroundSmart(
  imageSource: string,
  options: BackgroundRemovalOptions = {}
): Promise<BackgroundRemovalOutput> {
  const img = await loadHtmlImage(imageSource);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error('Uploaded image has invalid dimensions.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not obtain canvas 2D context.');

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const rgba = imgData.data;

  let alphaMask: Uint8ClampedArray | null = null;
  let bgPalette: [number, number, number][] = [[255, 255, 255]];
  let engineUsed: 'smart-local' | 'browser-ai' = 'smart-local';

  if (options.mode === 'browser-ai') {
    const neural = await tryBrowserNeuralSegmentation(imageSource, options.onProgress);
    if (neural) {
      options.onProgress?.('Refining hair & edges at full original resolution…');
      alphaMask = upsampleAndRefineAlpha(
        neural.mask,
        neural.maskW,
        neural.maskH,
        rgba,
        width,
        height,
        options.refineEdges !== false,
        options.edgeFeather ?? 2
      );
      engineUsed = 'browser-ai';
    } else {
      options.onProgress?.('AI model unavailable offline — switching to Smart Local Segmentation…');
    }
  }

  if (!alphaMask) {
    options.onProgress?.('Running edge-guarded foreground segmentation & RGB guided matting…');
    const res = computeForegroundAlphaMask(rgba, width, height, {
      tolerance: options.tolerance,
      edgeFeather: options.edgeFeather,
      subjectFocus: options.subjectFocus,
      refineEdges: options.refineEdges,
    });
    alphaMask = res.alpha;
    bgPalette = res.bgPalette;
    engineUsed = 'smart-local';
  }

  if (options.refineEdges !== false) {
    decontaminateForegroundEdges(rgba, alphaMask, width, height, bgPalette);
  }

  let fgPixels = 0;
  for (let i = 0; i < width * height; i++) {
    const a = alphaMask[i];
    rgba[i * 4 + 3] = a;
    if (a > 128) fgPixels++;
  }

  ctx.putImageData(imgData, 0, 0);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    engineUsed,
    foregroundCoverage: Math.round((fgPixels / (width * height)) * 100),
  };
}
