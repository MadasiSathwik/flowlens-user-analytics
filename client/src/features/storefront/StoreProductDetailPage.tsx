import { useLayoutEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus } from 'lucide-react';
import { STORE_PRODUCTS, getProductBySlug } from '@/features/storefront/products';
import { useStoreCart } from '@/features/storefront/storeContextDef';

export function StoreProductDetailPage({
  previewSlug,
}: {
  previewSlug?: string;
}) {
  const params = useParams<{ slug: string }>();
  const resolvedSlug = previewSlug ?? params.slug ?? STORE_PRODUCTS[0].slug;
  const product = getProductBySlug(resolvedSlug);

  useLayoutEffect(() => {
    if (!previewSlug && product) {
      document.title = `${product.name} — FORM & FIELD`;
    }
  }, [previewSlug, product]);

  const [quantity, setQuantity] = useState(1);
  const [addedBanner, setAddedBanner] = useState(false);
  const { addToCart } = useStoreCart();

  if (!product) {
    return (
      <div className="rounded-2xl border border-store-border bg-white p-12 text-center">
        <h1 className="font-serif text-2xl text-store-ink">Object not found</h1>
        <p className="mt-1 text-xs text-store-muted">
          The requested item is no longer in our current edition.
        </p>
        <Link
          to="/store/products"
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-store-ink px-4 py-2 text-xs font-medium text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Objects
        </Link>
      </div>
    );
  }

  const related = STORE_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 3);

  const handleAddToBag = () => {
    addToCart(product, quantity);
    setAddedBanner(true);
  };

  return (
    <div className="space-y-14">
      <div className="flex items-center gap-2 text-xs text-store-muted">
        <Link to="/store" data-track-id="detail-breadcrumb-home" className="hover:text-store-ink">
          Home
        </Link>
        <span>/</span>
        <Link
          to="/store/products"
          data-track-id="detail-breadcrumb-catalog"
          className="hover:text-store-ink"
        >
          Objects
        </Link>
        <span>/</span>
        <span className="text-store-ink">{product.name}</span>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-store-border bg-[#F5F2EB] lg:col-span-6">
          <img
            src={product.image}
            alt={product.name}
            className="aspect-square w-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-store-accent">
              {product.category}
            </p>
            <h1 className="mt-2 font-serif text-3xl text-store-ink sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-2 text-xl font-semibold text-store-ink tabular-nums">
              ${product.price}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-store-muted">
            {product.description}
          </p>

          <dl className="grid grid-cols-2 gap-4 border-y border-store-border py-4 text-xs">
            <div>
              <dt className="text-store-muted">Material</dt>
              <dd className="mt-1 font-medium text-store-ink">{product.material}</dd>
            </div>
            <div>
              <dt className="text-store-muted">Dimensions</dt>
              <dd className="mt-1 font-medium text-store-ink">{product.dimensions}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center rounded-full border border-store-border bg-white px-2 py-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                data-track-id="detail-qty-dec"
                className="rounded-full p-1.5 text-store-muted hover:text-store-ink"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-8 text-center text-sm font-medium text-store-ink tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                data-track-id="detail-qty-inc"
                className="rounded-full p-1.5 text-store-muted hover:text-store-ink"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToBag}
              data-track-id="add-to-cart"
              className="flex-1 rounded-full bg-store-ink px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-stone-800 sm:flex-none sm:min-w-[200px]"
            >
              Add to Bag — ${(product.price * quantity).toFixed(0)}
            </button>
          </div>

          {addedBanner && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <span className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-emerald-700" />
                Added {quantity} × {product.name} to your bag.
              </span>
              <Link
                to="/store/cart"
                data-track-id="added-banner-view-cart"
                className="font-semibold underline underline-offset-4"
              >
                View Bag →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Related Objects */}
      <section className="space-y-4 border-t border-store-border pt-10">
        <h2 className="font-serif text-2xl text-store-ink">Companion pieces</h2>
        <div className="grid gap-6 sm:grid-cols-3">
          {related.map((item) => (
            <Link
              key={item.id}
              to={`/store/products/${item.slug}`}
              data-track-id={`related-product-${item.slug}`}
              className="group flex items-center gap-4 rounded-xl border border-store-border bg-white p-3 transition-colors hover:border-stone-400"
            >
              <img
                src={item.image}
                alt={item.name}
                className="h-20 w-20 rounded-lg bg-[#F5F2EB] object-cover"
              />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-store-muted">
                  {item.category}
                </div>
                <div className="text-sm font-medium text-store-ink group-hover:text-store-accent">
                  {item.name}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-store-ink tabular-nums">
                  ${item.price}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

