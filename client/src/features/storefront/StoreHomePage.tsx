import { useLayoutEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { STORE_CATEGORIES, STORE_PRODUCTS } from '@/features/storefront/products';
import { useStoreCart } from '@/features/storefront/storeContextDef';

export function StoreHomePage({ previewMode = false }: { previewMode?: boolean }) {
  const { addToCart } = useStoreCart();
  const featuredProducts = STORE_PRODUCTS.filter((p) => p.featured);

  useLayoutEffect(() => {
    if (!previewMode) {
      document.title = 'FORM & FIELD — Home';
    }
  }, [previewMode]);

  return (
    <div className="space-y-16">
      {/* Editorial Hero */}
      <section className="grid items-center gap-8 rounded-2xl border border-store-border bg-white p-6 sm:p-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-store-accent">
            Autumn / Studio Edition
          </p>
          <h1 className="font-serif text-4xl leading-[1.08] text-store-ink sm:text-5xl">
            Quiet objects for daily practice.
          </h1>
          <p className="text-sm leading-relaxed text-store-muted">
            Small-batch stoneware, unlacquered brass, and Belgian flax designed
            for calm workspaces and unhurried morning rituals.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/store/products"
              data-track-id="hero-shop-collection"
              className="inline-flex items-center gap-2 rounded-full bg-store-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800"
            >
              Explore Collection
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/store/products/ridge-ceramic-pour-over"
              data-track-id="hero-featured-pour-over"
              className="inline-flex items-center rounded-full border border-store-border px-5 py-2.5 text-sm font-medium text-store-ink transition-colors hover:border-stone-400"
            >
              View Pour-Over
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl bg-store-sand lg:col-span-7">
          <img
            src="/images/hero-table.jpg"
            alt="Ceramic pour-over, brushed brass tray, and folded linen on oak table"
            className="aspect-[16/10] w-full object-cover"
          />
        </div>
      </section>

      {/* Categories Strip */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-serif text-2xl text-store-ink">Browse by material</h2>
            <p className="text-xs text-store-muted">
              Four core disciplines across table, lighting, and carry.
            </p>
          </div>
          <Link
            to="/store/products"
            data-track-id="home-view-all-categories"
            className="text-xs font-medium text-store-accent hover:underline"
          >
            All 8 objects →
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STORE_CATEGORIES.filter((c) => c !== 'All').map((category) => {
            const slug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            return (
              <Link
                key={category}
                to={`/store/products?category=${encodeURIComponent(category)}`}
                data-track-id={`home-category-${slug}`}
                className="group rounded-xl border border-store-border bg-white p-4 transition-colors hover:border-stone-400"
              >
                <div className="text-xs uppercase tracking-wider text-store-muted">
                  Collection
                </div>
                <div className="mt-1 flex items-center justify-between text-sm font-medium text-store-ink">
                  <span>{category}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-store-muted transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Objects */}
      <section className="space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-serif text-2xl text-store-ink">Featured objects</h2>
            <p className="text-xs text-store-muted">
              Signature pieces currently in stock from our studio workshop.
            </p>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((product) => (
            <article
              key={product.id}
              className="flex flex-col overflow-hidden rounded-xl border border-store-border bg-white"
            >
              <Link
                to={`/store/products/${product.slug}`}
                data-track-id={`featured-product-${product.slug}`}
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
                    data-track-id={`featured-title-${product.slug}`}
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
                    onClick={() => addToCart(product, 1)}
                    data-track-id={`featured-add-${product.slug}`}
                    className="rounded-full border border-store-border px-3 py-1 text-xs font-medium text-store-ink transition-colors hover:bg-store-ink hover:text-white"
                  >
                    Add to Bag
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

