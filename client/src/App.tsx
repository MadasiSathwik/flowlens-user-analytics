import { Suspense, lazy } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { StoreProvider } from '@/features/storefront/StoreContext';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout';
import { OverviewPage } from '@/pages/OverviewPage';
import { SessionDetailPage } from '@/pages/SessionDetailPage';
import { SessionsPage } from '@/pages/SessionsPage';

const HeatmapsPage = lazy(() =>
  import('@/pages/HeatmapsPage').then((m) => ({ default: m.HeatmapsPage }))
);
const IntegrationPage = lazy(() =>
  import('@/pages/IntegrationPage').then((m) => ({ default: m.IntegrationPage }))
);
const StoreHomePage = lazy(() =>
  import('@/features/storefront/StoreHomePage').then((m) => ({
    default: m.StoreHomePage,
  }))
);
const StoreProductsPage = lazy(() =>
  import('@/features/storefront/StoreProductsPage').then((m) => ({
    default: m.StoreProductsPage,
  }))
);
const StoreProductDetailPage = lazy(() =>
  import('@/features/storefront/StoreProductDetailPage').then((m) => ({
    default: m.StoreProductDetailPage,
  }))
);
const StoreCartPage = lazy(() =>
  import('@/features/storefront/StoreCartPage').then((m) => ({
    default: m.StoreCartPage,
  }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center text-xs text-gray-500 dark:text-gray-400">
      Loading view…
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <StoreProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Analytics Dashboard (Not tracked by default) */}
                <Route element={<DashboardLayout />}>
                  <Route path="/" element={<OverviewPage />} />
                  <Route path="/sessions" element={<SessionsPage />} />
                  <Route path="/sessions/:sessionId" element={<SessionDetailPage />} />
                  <Route path="/heatmaps" element={<HeatmapsPage />} />
                  <Route path="/integration" element={<IntegrationPage />} />
                </Route>

                {/* FORM & FIELD Demo E-Commerce Storefront (Tracked via tracker.js) */}
                <Route path="/store" element={<StorefrontLayout />}>
                  <Route index element={<StoreHomePage />} />
                  <Route path="products" element={<StoreProductsPage />} />
                  <Route path="products/:slug" element={<StoreProductDetailPage />} />
                  <Route path="cart" element={<StoreCartPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </StoreProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
