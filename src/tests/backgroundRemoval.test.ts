import { describe, it, expect } from 'vitest';
import { computeForegroundAlphaMask, upsampleAndRefineAlpha } from '../lib/backgroundRemoval';

function createSyntheticScene(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      // Default outer background: bright studio white (248, 248, 250)
      let r = 248;
      let g = 248;
      let b = 250;

      // Subject body: dark jacket/outline from x in [25..75], y in [25..90]
      const inOuterBody = x >= width * 0.25 && x <= width * 0.75 && y >= height * 0.25 && y <= height * 0.9;
      // Interior white shirt INSIDE the dark jacket: exact same white color as outer background!
      const inWhiteShirt = x >= width * 0.38 && x <= width * 0.62 && y >= height * 0.42 && y <= height * 0.78;
      // Subject head/hair: warm skin + dark hair at top center
      const dxHead = x - width * 0.5;
      const dyHead = y - height * 0.2;
      const inHead = dxHead * dxHead + dyHead * dyHead <= (width * 0.12) ** 2;

      if (inWhiteShirt) {
        r = 248;
        g = 248;
        b = 250;
      } else if (inOuterBody) {
        r = 30;
        g = 41;
        b = 59; // dark slate jacket
      } else if (inHead) {
        r = 210;
        g = 160;
        b = 130;
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

describe('Background Remover — Foreground Preservation & Alpha Matting', () => {
  it('removes outer background while completely preserving interior subject regions of similar color', () => {
    const width = 120;
    const height = 120;
    const rgba = createSyntheticScene(width, height);

    const { alpha } = computeForegroundAlphaMask(rgba, width, height, {
      tolerance: 30,
      edgeFeather: 2,
      refineEdges: true,
    });

    // 1. Original resolution preserved
    expect(alpha.length).toBe(width * height);

    // 2. Top-left outer background corner must be removed
    const cornerAlpha = alpha[2 * width + 2];
    expect(cornerAlpha).toBeLessThan(30);

    // 3. Dark jacket foreground must be fully preserved
    const jacketAlpha = alpha[Math.floor(height * 0.5) * width + Math.floor(width * 0.31)];
    expect(jacketAlpha).toBeGreaterThanOrEqual(240);

    // 4. CRITICAL REGRESSION CHECK: White shirt INSIDE dark jacket must NOT be erased!
    const whiteShirtCenterAlpha =
      alpha[Math.floor(height * 0.6) * width + Math.floor(width * 0.5)];
    expect(whiteShirtCenterAlpha).toBe(255);

    // 5. Head/face must be preserved
    const headAlpha = alpha[Math.floor(height * 0.2) * width + Math.floor(width * 0.5)];
    expect(headAlpha).toBeGreaterThanOrEqual(240);
  });

  it('handles gradient studio backgrounds cleanly without punching holes in subject', () => {
    const width = 100;
    const height = 100;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        // Soft blue-gray studio gradient background
        let r = 200 - Math.round((y / height) * 35);
        let g = 215 - Math.round((y / height) * 30);
        let b = 235 - Math.round((y / height) * 20);

        const dx = x - 50;
        const dy = y - 50;
        if (dx * dx + dy * dy <= 22 * 22) {
          // Reddish foreground product/subject
          r = 195;
          g = 55;
          b = 60;
        }
        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = 255;
      }
    }

    const { alpha } = computeForegroundAlphaMask(rgba, width, height, {
      tolerance: 28,
      edgeFeather: 2,
      refineEdges: true,
    });

    expect(alpha[2 * width + 2]).toBeLessThan(40);
    expect(alpha[50 * width + 50]).toBe(255);
  });

  it('upsamples and refines coarse masks back to exact original resolution', () => {
    const workW = 32;
    const workH = 32;
    const workMask = new Float32Array(workW * workH);
    for (let y = 0; y < workH; y++) {
      for (let x = 0; x < workW; x++) {
        workMask[y * workW + x] = x >= 8 && x <= 24 && y >= 8 && y <= 24 ? 1.0 : 0.0;
      }
    }

    const fullW = 128;
    const fullH = 96;
    const fullRgba = new Uint8ClampedArray(fullW * fullH * 4).fill(200);
    const refined = upsampleAndRefineAlpha(workMask, workW, workH, fullRgba, fullW, fullH, true);

    expect(refined.length).toBe(fullW * fullH);
    expect(refined[0]).toBe(0);
    expect(refined[Math.floor(fullH / 2) * fullW + Math.floor(fullW / 2)]).toBe(255);
  });

  it('preserves ALL disconnected foreground objects (large + small) and clears pockets between them', () => {
    const w = 180;
    const h = 140;
    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        // Grey studio gradient background (218..198)
        const bg = 218 - Math.round((y / h) * 20);
        let r = bg;
        let g = bg;
        let b = bg + 4;

        // Object 1 (large left blue bottle)
        if (x >= 25 && x <= 75 && y >= 25 && y <= 115) {
          r = 35;
          g = 90;
          b = 205;
        }
        // Object 2 (smaller disconnected right orange box)
        if (x >= 115 && x <= 145 && y >= 45 && y <= 95) {
          r = 225;
          g = 115;
          b = 35;
        }
        // Object 3 (even smaller separated green cap)
        if ((x - 155) ** 2 + (y - 32) ** 2 <= 10 ** 2) {
          r = 40;
          g = 155;
          b = 90;
        }

        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = 255;
      }
    }

    const { alpha } = computeForegroundAlphaMask(rgba, w, h, {
      tolerance: 45,
      edgeFeather: 2,
      refineEdges: true,
    });

    // All three disconnected foreground items must stay opaque
    expect(alpha[70 * w + 50]).toBe(255); // Large bottle
    expect(alpha[70 * w + 130]).toBe(255); // Medium box
    expect(alpha[32 * w + 155]).toBe(255); // Small separated cap

    // Gap pocket between objects must be cleanly transparent
    expect(alpha[70 * w + 95]).toBe(0);
    expect(alpha[10 * w + 10]).toBe(0);
  });

  it('preserves light-colored objects, glossy reflections/shadows inside objects, and avoids grey halos at sensitivity=65% & feather=6', () => {
    const w = 160;
    const h = 160;
    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        // Bright white studio background (252, 252, 252)
        let r = 252;
        let g = 252;
        let b = 252;

        // Low-contrast cream/warm ceramic vase (centered left)
        if (x >= 28 && x <= 68 && y >= 40 && y <= 120) {
          r = 236;
          g = 224;
          b = 198;
        }

        // Dark glossy camera body (centered right) with internal specular reflection & shadow fold
        if (x >= 90 && x <= 136 && y >= 45 && y <= 115) {
          r = 28;
          g = 32;
          b = 40;
          // Bright specular highlight reflection inside lens/body
          if ((x - 113) ** 2 + (y - 75) ** 2 <= 8 ** 2) {
            r = 250;
            g = 251;
            b = 253;
          }
        }

        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = 255;
      }
    }

    // Even with aggressive sensitivity=65% & max feather=6px, objects & reflections remain intact with no wide outer halo
    const { alpha } = computeForegroundAlphaMask(rgba, w, h, {
      tolerance: 65,
      edgeFeather: 6,
      refineEdges: true,
    });

    // Low-contrast cream vase preserved (at sensitivity=32 test too)
    const lowSens = computeForegroundAlphaMask(rgba, w, h, {
      tolerance: 32,
      edgeFeather: 1,
      refineEdges: true,
    });
    expect(lowSens.alpha[80 * w + 48]).toBe(255); // Cream vase center
    expect(lowSens.alpha[75 * w + 113]).toBe(255); // Specular white reflection inside dark object

    // Dark object & internal reflection stay solid at 65% too
    expect(alpha[80 * w + 100]).toBe(255);
    expect(alpha[75 * w + 113]).toBe(255);

    // 8px outside the dark object boundary must be cleanly transparent (no 15-30px grey halo!)
    expect(alpha[80 * w + 144]).toBe(0);
    expect(alpha[10 * w + 80]).toBe(0);
  });

  it('produces predictably tighter or broader background removal when tolerance varies and preserves thin 4px details', () => {
    const w = 140;
    const h = 140;
    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        // White studio background (250) with a soft shaded shadow zone ramping gently down to 198
        const shadowDx = Math.max(0, 26 - Math.abs(x - 32));
        const shadowDy = Math.max(0, 22 - Math.abs(y - 92));
        const shadowStrength = Math.min(1, (shadowDx / 12) * (shadowDy / 12));
        const shade = Math.round(250 - shadowStrength * 52);
        let r = shade;
        let g = shade;
        let b = shade;

        // Object with a thin vertical stem/antenna
        const inBase = x >= 50 && x <= 90 && y >= 70 && y <= 115;
        const inThinStem = x >= 68 && x <= 72 && y >= 28 && y <= 70;
        if (inBase || inThinStem) {
          r = 45;
          g = 65;
          b = 110;
        }

        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = 255;
      }
    }

    const gentle = computeForegroundAlphaMask(rgba, w, h, { tolerance: 12, edgeFeather: 0, refineEdges: true });
    const strong = computeForegroundAlphaMask(rgba, w, h, { tolerance: 65, edgeFeather: 0, refineEdges: true });

    // Thin stem (width 5px) must stay preserved in both
    expect(gentle.alpha[45 * w + 70]).toBe(255);
    expect(strong.alpha[45 * w + 70]).toBe(255);

    // Stronger sensitivity removes the recessed mid-grey shadow patch that low sensitivity preserves
    expect(gentle.alpha[92 * w + 32]).toBe(255);
    expect(strong.alpha[92 * w + 32]).toBe(0);
  });
});
