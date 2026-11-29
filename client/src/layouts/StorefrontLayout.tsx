import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { useStoreCart } from '@/features/storefront/storeContextDef';
import { getApiBaseUrl } from '@/services/api';
import { cn } from '@/utils/cn';

function injectFlowLensTracker() {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector('script[data-flowlens-store-sdk]');
  if (existing) {
    if (window.__FLOWLENS_TRACKER__?.trackPageView) {
      window.__FLOWLENS_TRACKER__.trackPageView();
    }
    return;
  }

  const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  const base = configuredBase ? configuredBase.replace(/\/+$/, '') : '';
  const scriptSrc = base ? `${base}/tracker.js` : '/tracker.js';
  const endpointUrl = base
    ? `${base}/api/events`
    : `${getApiBaseUrl()}/api/events`;

  const script = document.createElement('script');
  script.src = scriptSrc;
  script.defer = true;
  script.setAttribute('data-endpoint', endpointUrl);
  script.setAttribute('data-include-paths', '/store');
  script.setAttribute('data-flowlens-store-sdk', 'true');
  document.head.appendChild(script);
}

declare global {
  interface Window {
    __FLOWLENS_TRACKER__?: {
      version: string;
      getSessionId: () => string;
      trackPageView: () => void;
    };
  }
}

export function StorefrontLayout({
  previewMode = false,
  previewRoute,
  children,
}: {
  previewMode?: boolean;
  previewRoute?: string;
  children?: ReactNode;
}) {
  const { totalItems } = useStoreCart();

  useEffect(() => {
    if (!previewMode) {
      injectFlowLensTracker();
    }
  }, [previewMode]);

  return (
    <div
      className={cn(
        'bg-store-bg text-store-ink',
        !previewMode && 'min-h-screen'
      )}
    >
      {/* Slim Utility Bar preserved as a fixed-height spacer in previewMode so live coordinates match 1:1 */}
      <div
        data-flowlens-ignore="true"
        className="border-b border-stone-800 bg-stone-900 px-4 py-2 text-xs text-stone-200"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>
              Demo Storefront · Interactions tracked live via{' '}
              <code className="rounded bg-stone-800 px-1.5 py-0.5 text-[11px] text-stone-100">
                tracker.js
              </code>
            </span>
          </div>
          {!previewMode && (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-white underline-offset-4 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to FlowLens Dashboard
            </Link>
          )}
        </div>
      </div>

      {/* Storefront Header */}
      <header className="border-b border-store-border bg-store-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/store"
            data-track-id="nav-brand-logo"
            className="whitespace-nowrap font-serif text-lg tracking-tight text-store-ink sm:text-2xl"
          >
            FORM &amp; FIELD
          </Link>

          <nav aria-label="Storefront navigation" className="flex items-center gap-3 sm:gap-6">
            <NavLink
              to="/store"
              end
              data-track-id="nav-home-link"
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium transition-colors',
                  (previewMode ? previewRoute === '/store' : isActive)
                    ? 'text-store-accent'
                    : 'text-store-muted hover:text-store-ink'
                )
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/store/products"
              data-track-id="nav-products-link"
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium transition-colors',
                  (previewMode ? previewRoute?.startsWith('/store/products') : isActive)
                    ? 'text-store-accent'
                    : 'text-store-muted hover:text-store-ink'
                )
              }
            >
              Objects
            </NavLink>
            <Link
              to="/store/cart"
              data-track-id="nav-cart-link"
              className="inline-flex items-center gap-2 rounded-full border border-store-border bg-white px-3.5 py-1.5 text-sm font-medium text-store-ink transition-colors hover:border-stone-400"
            >
              <ShoppingBag className="h-4 w-4 text-store-accent" />
              <span>Bag</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-store-ink px-1.5 text-[11px] font-semibold text-white tabular-nums">
                {previewMode && totalItems === 0 ? 1 : totalItems}
              </span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {children ?? <Outlet />}
      </main>

      <footer className="mt-16 border-t border-store-border bg-store-sand/60 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-store-muted sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-serif text-base text-store-ink">FORM &amp; FIELD</p>
            <p className="mt-0.5">
              Curated architectural objects for studio and table. Demo storefront for FlowLens.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/store/products" data-track-id="footer-catalog-link" className="hover:text-store-ink">
              All Objects
            </Link>
            <Link to="/store/cart" data-track-id="footer-cart-link" className="hover:text-store-ink">
              Shopping Bag
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
