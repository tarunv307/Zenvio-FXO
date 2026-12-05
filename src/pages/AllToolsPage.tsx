import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X, Filter, SortAsc, ChevronRight } from 'lucide-react';
import * as Icons from 'lucide-react';
import { TOOLS, getOrderedCategories, getGroupedTools } from '../data/tools';
import { searchTools, filterByCategory, sortAlphabetically } from '../utils/search';
import { ToolCard, EmptyState } from '../components/ui/Cards';
import type { Tool } from '../types';
import { SEO } from '../components/common/SEO';

export function AllToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = React.useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = React.useState(searchParams.get('category') || '');
  const [sortOrder, setSortOrder] = React.useState<'grouped' | 'alpha'>('grouped');
  const inputRef = React.useRef<HTMLInputElement>(null);

  const orderedCategories = React.useMemo(() => getOrderedCategories(), []);
  const liveToolsCount = React.useMemo(
    () => TOOLS.filter((t) => t.status === 'live').length,
    []
  );

  // Compute filtered results deterministically (never randomly reordered)
  const filtered = React.useMemo((): Tool[] => {
    let results: Tool[] = TOOLS.filter((t) => t.status !== 'coming-soon');

    if (query.trim().length >= 2) {
      results = searchTools(query, results).map((r) => r.tool);
    }

    if (selectedCategory) {
      results = filterByCategory(results, selectedCategory);
    }

    if (sortOrder === 'alpha') {
      results = sortAlphabetically(results);
    }

    return results;
  }, [query, selectedCategory, sortOrder]);

  const grouped = React.useMemo(() => getGroupedTools(filtered), [filtered]);

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    const params = new URLSearchParams(searchParams);
    if (e.target.value) params.set('q', e.target.value);
    else params.delete('q');
    setSearchParams(params, { replace: true });
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    const params = new URLSearchParams(searchParams);
    if (cat) params.set('category', cat);
    else params.delete('category');
    setSearchParams(params, { replace: true });
  };

  const handleClearAll = () => {
    setQuery('');
    setSelectedCategory('');
    setSortOrder('grouped');
    setSearchParams({}, { replace: true });
    inputRef.current?.focus();
  };

  const hasFilters = Boolean(query || selectedCategory || sortOrder !== 'grouped');
  const isSearchingOrAlpha = query.trim().length >= 2 || sortOrder === 'alpha';

  const allToolsSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'All Free Online Tools – Zenvio FXO',
    description:
      'Explore free browser-based tools on Zenvio FXO organized cleanly across PDF, Image, Document, AI, Developer, QR, Student, Career, Media, and Privacy categories.',
    url: 'https://zenvio-fxo.vercel.app/tools',
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <SEO
        title="All Free Online Tools Directory – Zenvio FXO"
        description="Explore all free browser-based tools on Zenvio FXO organized by category: PDF Tools, Image Tools, Document Tools, AI Tools, Developer Tools, QR Tools, and more."
        canonicalPath="/tools"
        jsonLd={allToolsSchema}
      />

      {/* Page Header */}
      <div className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <h1 className="text-2xl font-bold text-[#0F172A]">Tools Directory</h1>
          <p className="mt-1 text-sm text-[#475569]">
            {liveToolsCount} free browser-based tools organized across {orderedCategories.length} categories — search, filter, and get things done.
          </p>

          {/* Search & Filters */}
          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={handleQueryChange}
                placeholder="Search tools…"
                aria-label="Search tools"
                className="w-full pl-9 pr-4 py-2 text-sm border border-[#E2E8F0] rounded-xl bg-white text-[#0F172A] placeholder-[#64748B]
                  focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-colors"
              />
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <Filter className="size-4 text-[#64748B] shrink-0" aria-hidden="true" />
              <select
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                aria-label="Filter by category"
                className="pl-3 pr-8 py-2 text-sm border border-[#E2E8F0] rounded-xl bg-white text-[#0F172A]
                  focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-colors"
              >
                <option value="">All Categories</option>
                {orderedCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort */}
            <div className="flex items-center gap-2">
              <SortAsc className="size-4 text-[#64748B] shrink-0" aria-hidden="true" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'grouped' | 'alpha')}
                aria-label="Sort tools"
                className="pl-3 pr-8 py-2 text-sm border border-[#E2E8F0] rounded-xl bg-white text-[#0F172A]
                  focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-colors"
              >
                <option value="grouped">Grouped by Category</option>
                <option value="alpha">Alphabetical (A–Z)</option>
              </select>
            </div>

            {/* Clear Filters */}
            {hasFilters && (
              <button
                onClick={handleClearAll}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors border border-red-200"
              >
                <X className="size-4" />
                Clear filters
              </button>
            )}
          </div>

          {/* Results count */}
          <p className="mt-3 text-xs text-[#64748B]">
            Showing <strong className="text-[#0F172A]">{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'tool' : 'tools'}
            {!isSearchingOrAlpha && grouped.length > 0 ? ` across ${grouped.length} categories` : ''}
            {hasFilters ? ' (filtered)' : ''}
          </p>
        </div>
      </div>

      {/* Category Pills */}
      <div className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category filters">
            <button
              onClick={() => handleCategoryChange('')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors border
                ${
                  !selectedCategory
                    ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-blue-300 hover:text-[#2563EB]'
                }`}
              aria-pressed={!selectedCategory}
            >
              All ({liveToolsCount})
            </button>
            {orderedCategories.map((cat) => {
              const count = TOOLS.filter((t) => t.category === cat.id && t.status !== 'coming-soon').length;
              return (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryChange(selectedCategory === cat.id ? '' : cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors border
                    ${
                      selectedCategory === cat.id
                        ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                        : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-blue-300 hover:text-[#2563EB]'
                    }`}
                  aria-pressed={selectedCategory === cat.id}
                >
                  {cat.name} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tools Directory */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {filtered.length === 0 ? (
          <EmptyState
            title="No tools found"
            description={`No tools match "${query}". Try a different search term or clear filters.`}
            action={
              <button
                onClick={handleClearAll}
                className="px-4 py-2 text-sm font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] transition-colors shadow-sm"
              >
                Clear filters
              </button>
            }
          />
        ) : isSearchingOrAlpha ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        ) : (
          <div className="space-y-10">
            {grouped.map(({ category, tools }) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const CatIcon = (Icons as any)[category.icon] || Icons.Grid;
              return (
                <section key={category.id} aria-labelledby={`cat-heading-${category.id}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E2E8F0]">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex size-9 items-center justify-center rounded-xl ${category.bgColor} border border-[#E2E8F0]`}
                      >
                        <CatIcon className={`size-5 ${category.textColor}`} aria-hidden="true" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 id={`cat-heading-${category.id}`} className="text-lg font-bold text-[#0F172A]">
                            {category.name}
                          </h2>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-[#475569]">
                            {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B]">{category.description}</p>
                      </div>
                    </div>

                    <Link
                      to={category.route}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] shrink-0"
                    >
                      Open {category.name} <ChevronRight className="size-3.5" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tools.map((tool) => (
                      <ToolCard key={tool.id} tool={tool} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
