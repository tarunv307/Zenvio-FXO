import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const BASE_URL = 'https://zenvio-fxo.vercel.app';
const TODAY = new Date().toISOString().split('T')[0];

// 1. Parse CATEGORIES and RAW_TOOLS directly from centralized src/data/tools.ts
const toolsFilePath = path.join(projectRoot, 'src', 'data', 'tools.ts');
const toolsContent = fs.readFileSync(toolsFilePath, 'utf8');

const categoriesBlockMatch = toolsContent.match(
  /export const CATEGORIES:\s*ToolCategory_\[\]\s*=\s*(\[[\s\S]*?\]);/
);
const rawToolsBlockMatch = toolsContent.match(
  /const RAW_TOOLS:\s*Tool\[\]\s*=\s*(\[[\s\S]*?\]);/
);

const parsedCategories = categoriesBlockMatch ? JSON.parse(categoriesBlockMatch[1]) : [];
const parsedTools = rawToolsBlockMatch ? JSON.parse(rawToolsBlockMatch[1]) : [];

const categories = parsedCategories
  .slice()
  .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
  .map((c) => c.id);

const toolSlugs = [];
for (const tool of parsedTools) {
  if (tool.status !== 'coming-soon' && tool.slug && !toolSlugs.includes(tool.slug)) {
    toolSlugs.push(tool.slug);
  }
}

// 2. Read Government Jobs data (only active or curated detail routes)
const jobsFilePath = path.join(projectRoot, 'src', 'data', 'jobs', 'curatedJobs.ts');
const jobSlugs = [];
if (fs.existsSync(jobsFilePath)) {
  const jobsContent = fs.readFileSync(jobsFilePath, 'utf8');
  const jobSlugMatches = jobsContent.matchAll(/slug:\s*'([a-z0-9_-]+)'/g);
  for (const match of jobSlugMatches) {
    const slug = match[1];
    if (!jobSlugs.includes(slug)) {
      jobSlugs.push(slug);
    }
  }
}

const govtJobCategories = [
  'central-government',
  'tamil-nadu',
  'railway',
  'ssc',
  'upsc',
  'banking',
  'defence',
  'admit-cards',
  'results',
];

const urls = [
  { loc: `${BASE_URL}/`, priority: '1.0', changefreq: 'daily' },
  { loc: `${BASE_URL}/tools`, priority: '0.9', changefreq: 'daily' },
  { loc: `${BASE_URL}/document-studio`, priority: '0.9', changefreq: 'daily' },
  { loc: `${BASE_URL}/jobs`, priority: '0.9', changefreq: 'daily' },
  { loc: `${BASE_URL}/about`, priority: '0.6', changefreq: 'monthly' },
  { loc: `${BASE_URL}/faq`, priority: '0.6', changefreq: 'weekly' },
  { loc: `${BASE_URL}/privacy`, priority: '0.5', changefreq: 'monthly' },
  { loc: `${BASE_URL}/terms`, priority: '0.5', changefreq: 'monthly' },
  { loc: `${BASE_URL}/contact`, priority: '0.5', changefreq: 'monthly' },
];

for (const cat of categories) {
  urls.push({
    loc: `${BASE_URL}/category/${cat}`,
    priority: '0.8',
    changefreq: 'weekly',
  });
}

for (const jobCat of govtJobCategories) {
  urls.push({
    loc: `${BASE_URL}/jobs/${jobCat}`,
    priority: '0.8',
    changefreq: 'daily',
  });
}

for (const slug of toolSlugs) {
  urls.push({
    loc: `${BASE_URL}/tools/${slug}`,
    priority: '0.8',
    changefreq: 'monthly',
  });
}

for (const slug of jobSlugs) {
  urls.push({
    loc: `${BASE_URL}/jobs/${slug}`,
    priority: '0.8',
    changefreq: 'daily',
  });
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

const outputPath = path.join(projectRoot, 'public', 'sitemap.xml');
fs.writeFileSync(outputPath, xml, 'utf8');

console.log(
  `Successfully generated sitemap.xml with ${urls.length} verified URLs (${categories.length} categories, ${toolSlugs.length} tools) at ${outputPath}`
);
