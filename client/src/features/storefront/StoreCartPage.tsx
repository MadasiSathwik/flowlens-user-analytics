import { useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Minus, Plus, Trash2 } from 'lucide-react';
import { STORE_PRODUCTS } from '@/features/storefront/products';
import { useStoreCart } from '@/features/storefront/storeContextDef';

export function StoreCartPage({ previewMode = false }: { previewMode?: boolean }) {
  const { items, subtotal, updateQuantity, removeFromCart, clearCart } = useStoreCart();
  const [orderCompleted, setOrderCompleted] = useState(false);

  useLayoutEffect(() => {
    if (!previewMode) {
      document.title = 'Shopping Bag — FORM & FIELD';
    }
  }, [previewMode]);

  const displayItems =
    previewMode && items.length === 0
      ? [{ product: STORE_PRODUCTS[0], quantity: 1 }]
      : items;
  const displaySubtotal =
    previewMode && items.length === 0 ? STORE_PRODUCTS[0].price : subtotal;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-store-border pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-store-accent">
            Shopping Bag
          </p>
          <h1 className="mt-1 font-serif text-3xl text-store-ink sm:text-4xl">
            Your Selection
          </h1>
        </div>
        <Link
          to="/store/products"
          data-track-id="cart-continue-shopping"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-store-muted hover:text-store-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Continue browsing
        </Link>
      </div>

      {orderCompleted ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
          <h2 className="mt-3 font-serif text-2xl text-store-ink">
            Demo interaction complete
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-store-muted">
            Your demo cart action was recorded. No payment or personal information
            is collected by FORM &amp; FIELD.
          </p>
          <Link
            to="/store/products"
            data-track-id="cart-back-to-objects"
            className="mt-5 inline-flex rounded-full bg-store-ink px-5 py-2.5 text-xs font-medium text-white"
          >
            Browse more objects
          </Link>
        </div>
      ) : displayItems.length === 0 ? (
        <div className="rounded-2xl border border-store-border bg-white p-12 text-center">
          <h2 className="font-serif text-2xl text-store-ink">Your bag is empty</h2>
          <p className="mt-1 text-xs text-store-muted">
            Explore ceramics, desk tools, lighting, and textiles to begin.
          </p>
          <Link
            to="/store/products"
            data-track-id="empty-cart-browse"
            className="mt-5 inline-flex rounded-full bg-store-ink px-5 py-2.5 text-xs font-medium text-white"
          >
            Explore Objects
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {displayItems.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="flex flex-col gap-4 rounded-xl border border-store-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4">
                  <Link
                    to={`/store/products/${product.slug}`}
                    data-track-id={`cart-item-link-${product.slug}`}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F5F2EB]"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-store-muted">
                      {product.category}
                    </div>
                    <Link
                      to={`/store/products/${product.slug}`}
                      className="text-sm font-medium text-store-ink hover:text-store-accent"
                    >
                      {product.name}
                    </Link>
                    <div className="mt-0.5 text-xs text-store-muted tabular-nums">
                      ${product.price} each
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-full border border-store-border px-2 py-0.5">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${product.name}`}
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      data-track-id={`cart-qty-dec-${product.slug}`}
                      className="p-1 text-store-muted hover:text-store-ink"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-7 text-center text-xs font-medium text-store-ink tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${product.name}`}
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      data-track-id={`cart-qty-inc-${product.slug}`}
                      className="p-1 text-store-muted hover:text-store-ink"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-16 text-right text-sm font-semibold text-store-ink tabular-nums">
                    ${(product.price * quantity).toFixed(0)}
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => removeFromCart(product.id)}
                    data-track-id={`cart-remove-${product.slug}`}
                    className="rounded-lg p-1.5 text-store-muted hover:bg-stone-100 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="rounded-xl border border-store-border bg-white p-6 lg:col-span-4 lg:self-start">
            <h2 className="font-serif text-xl text-store-ink">Order Summary</h2>
            <dl className="mt-4 space-y-2.5 border-b border-store-border pb-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-store-muted">Subtotal</dt>
                <dd className="font-medium text-store-ink tabular-nums">
                  ${displaySubtotal.toFixed(0)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-store-muted">Ground shipping</dt>
                <dd className="text-store-ink">Complimentary</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center justify-between text-sm font-semibold text-store-ink">
              <span>Estimated Total</span>
              <span className="tabular-nums">${displaySubtotal.toFixed(0)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setOrderCompleted(true);
              }}
              data-track-id="cart-demo-checkout"
              className="mt-5 w-full rounded-full bg-store-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800"
            >
              Complete Demo Order
            </button>
            <p className="mt-3 text-[11px] leading-relaxed text-store-muted">
              Demo storefront only — no payment details or personal information are requested.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}

