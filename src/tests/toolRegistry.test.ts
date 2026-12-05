import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATEGORIES,
  TOOLS,
  TOOL_SLUG_ALIASES,
  getGroupedTools,
  getOrderedCategories,
  getToolBySlug,
  getToolsByCategory,
  resolveToolSlugAlias,
} from '../data/tools';

describe('Centralized Tool Registry & Organization', () => {
  it('ensures every tool conforms to the required schema (id, name, description, category, route, icon, status, order)', () => {
    const categoryIds = new Set(CATEGORIES.map((c) => c.id));
    const toolIds = new Set<string>();
    const toolSlugs = new Set<string>();
    const toolRoutes = new Set<string>();

    for (const tool of TOOLS) {
      expect(tool.id).toBeTruthy();
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(categoryIds.has(tool.category)).toBe(true);
      expect(tool.slug).toBeTruthy();
      expect(tool.route).toBe(`/tools/${tool.slug}`);
      expect(tool.icon).toBeTruthy();
      expect(['live', 'beta', 'coming-soon']).toContain(tool.status);
      expect(typeof tool.order).toBe('number');
      expect(tool.order).toBeGreaterThan(0);

      // No duplicates
      expect(toolIds.has(tool.id)).toBe(false);
      expect(toolSlugs.has(tool.slug)).toBe(false);
      expect(toolRoutes.has(tool.route)).toBe(false);

      toolIds.add(tool.id);
      toolSlugs.add(tool.slug);
      toolRoutes.add(tool.route);
    }

    // All relatedTools references must point to valid tool IDs
    for (const tool of TOOLS) {
      for (const relId of tool.relatedTools || []) {
        expect(toolIds.has(relId), `Broken relatedTools ref '${relId}' in '${tool.id}'`).toBe(true);
      }
    }
  });

  it('keeps categories and tools in deterministic explicit order (never shuffled)', () => {
    const orderedCats = getOrderedCategories();
    for (let i = 0; i < orderedCats.length - 1; i++) {
      expect(orderedCats[i].order).toBeLessThan(orderedCats[i + 1].order);
    }

    const grouped = getGroupedTools();
    expect(grouped.length).toBe(orderedCats.length);
    for (const group of grouped) {
      const catTools = getToolsByCategory(group.category.id);
      expect(group.tools.map((t) => t.id)).toEqual(catTools.map((t) => t.id));
      for (let i = 0; i < group.tools.length - 1; i++) {
        expect(group.tools[i].order).toBeLessThan(group.tools[i + 1].order);
      }
    }
  });

  it('places QR Scanner in qrkit, CSV/JSON converters in devkit, and eliminates duplicate qr-code-generator card', () => {
    expect(TOOLS.find((t) => t.id === 'qr-code-generator')).toBeUndefined();
    expect(resolveToolSlugAlias('qr-code-generator')).toBe('qr-studio');
    expect(getToolBySlug('qr-code-generator')?.id).toBe('qr-studio');
    expect(TOOL_SLUG_ALIASES['qr-code-generator']).toBe('qr-studio');

    expect(getToolBySlug('qr-code-scanner')?.category).toBe('qrkit');
    expect(getToolBySlug('csv-to-json')?.category).toBe('devkit');
    expect(getToolBySlug('json-to-csv')?.category).toBe('devkit');
  });

  it('keeps existing tool order intact when a new tool is appended to a category', () => {
    const pdfToolsBefore = getToolsByCategory('pdfkit').map((t) => t.id);
    const maxOrder = Math.max(...getToolsByCategory('pdfkit').map((t) => t.order));

    const simulated = [
      ...TOOLS,
      {
        id: 'future-pdf-signer',
        name: 'PDF Signer',
        description: 'Sign PDF documents',
        category: 'pdfkit' as const,
        slug: 'future-pdf-signer',
        route: '/tools/future-pdf-signer',
        icon: 'FileText',
        status: 'live' as const,
        order: maxOrder + 10,
        tags: ['sign', 'pdf'],
      },
    ];

    const pdfToolsAfter = simulated
      .filter((t) => t.category === 'pdfkit')
      .sort((a, b) => a.order - b.order)
      .map((t) => t.id);

    expect(pdfToolsAfter.slice(0, pdfToolsBefore.length)).toEqual(pdfToolsBefore);
    expect(pdfToolsAfter[pdfToolsAfter.length - 1]).toBe('future-pdf-signer');
  });

  it('verifies every registered tool slug has a corresponding implementation in ToolPage.tsx', () => {
    const toolPageSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/pages/ToolPage.tsx'),
      'utf8'
    );
    for (const tool of TOOLS) {
      expect(
        toolPageSource.includes(`'${tool.slug}':`),
        `ToolPage.tsx missing component mapping for '${tool.slug}'`
      ).toBe(true);
    }
  });
});
