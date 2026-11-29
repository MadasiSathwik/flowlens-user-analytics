import { useLayoutEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Search } from 'lucide-react';
import {
  STORE_CATEGORIES,
  STORE_PRODUCTS,
  type ProductCategory,
} from '@/features/storefront/products';
import { useStoreCart } from '@/features/storefront/storeContextDef';
import { cn } from '@/utils/cn';

type SortOption = 'featured' | 'price-asc' | 'price-desc';

export function StoreProductsPage({ previewMode = false }: { previewMode?: boolean }) {
  useLayoutEffect(() => {
    if (!previewMode) {
      document.title = 'Catalog — FORM & FIELD';
    }
  }, [previewMode]);
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get('category');
  const validInitial = STORE_CATEGORIES.includes(initialCat as 'All' | ProductCategory)
    ? (initialCat as 'All' | ProductCategory)
    : 'All';

  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>(
    validInitial
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const { addToCart } = useStoreCart();

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = STORE_PRODUCTS.filter((product) => {
      const matchesCat =
        selectedCategory === 'All' || product.category === selectedCategory;
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.shortDescription.toLowerCase().includes(q) ||
        product.material.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [selectedCategory, searchQuery, sortBy]);

  const handleQuickAdd = (product: (typeof STORE_PRODUCTS)[number]) => {
    addToCart(product, 1);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-store-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-store-accent">
            Catalog
          </p>
          <h1 className="mt-1 font-serif text-3xl text-store-ink sm:text-4xl">
            All Objects
          </h1>
          <p className="mt-1 text-sm text-store-muted">
            Thoughtfully proportioned goods crafted from stoneware, brass, flax, and glass.
          </p>
        </div>
        <div className="text-xs text-store-muted tabular-nums">
          Showing {filteredProducts.length} of {STORE_PRODUCTS.length} objects
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Product categories">
          {STORE_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            const slug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                data-track-id={`filter-category-${slug}`}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-store-ink text-white'
                    : 'border border-store-border bg-white text-store-ink hover:border-stone-400'
                )}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-store-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search objects or materials…"
              aria-label="Search products"
              data-track-id="product-search-input"
              className="h-9 w-full rounded-full border border-store-border bg-white pl-8 pr-4 text-xs text-store-ink placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:w-56"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort products"
            data-track-id="product-sort-select"
            className="h-9 rounded-full border border-store-border bg-white px-3.5 text-xs font-medium text-store-ink focus:border-stone-500 focus:outline-none"
          >
            <option value="featured">Sort: Curated</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-store-border bg-white p-12 text-center">
          <p className="font-serif text-xl text-store-ink">No matching objects</p>
          <p className="mt-1 text-xs text-store-muted">
            Try clearing your search or selecting a different material category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            data-track-id="reset-catalog-filters"
            className="mt-4 rounded-full bg-store-ink px-4 py-2 text-xs font-medium text-white"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const added = justAddedId === product.id;
            return (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-xl border border-store-border bg-white"
              >
                <Link
                  to={`/store/products/${product.slug}`}
                  data-track-id={`product-card-${product.slug}`}
                  className="group block overflow-hidden bg-[#F5F2EB]"
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </Link>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-store-muted">
                      {product.category}
                    </div>
                    <Link
                      to={`/store/products/${product.slug}`}
                      data-track-id={`product-title-${product.slug}`}
                      className="mt-1 block text-sm font-medium text-store-ink hover:text-store-accent"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-1 text-xs text-store-muted">
                      {product.shortDescription}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-store-border pt-3">
                    <span className="text-sm font-semibold text-store-ink tabular-nums">
                      ${product.price}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(product)}
                      data-track-id={`quick-add-${product.slug}`}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                        added
                          ? 'bg-emerald-700 text-white'
                          : 'border border-store-border text-store-ink hover:bg-store-ink hover:text-white'
                      )}
                    >
                      {added && <Check className="h-3 w-3" />}
                      {added ? 'Added' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

