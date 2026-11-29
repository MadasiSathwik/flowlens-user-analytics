import { useEffect, useRef, useState } from 'react';
import { StoreCartPage } from '@/features/storefront/StoreCartPage';
import { StoreHomePage } from '@/features/storefront/StoreHomePage';
import { StoreProductDetailPage } from '@/features/storefront/StoreProductDetailPage';
import { StoreProductsPage } from '@/features/storefront/StoreProductsPage';
import { StorefrontLayout } from '@/layouts/StorefrontLayout';

function renderPreviewPage(storeRoute: string) {
  if (storeRoute === '/store') {
    return <StoreHomePage previewMode />;
  }
  if (storeRoute === '/store/products') {
    return <StoreProductsPage previewMode />;
  }
  if (storeRoute.startsWith('/store/products/')) {
    const slug = storeRoute.slice('/store/products/'.length);
    return <StoreProductDetailPage previewSlug={slug} />;
  }
  if (storeRoute === '/store/cart') {
    return <StoreCartPage previewMode />;
  }
  return <StoreHomePage previewMode />;
}

export function StorefrontUnderlay({
  storeRoute,
  referenceWidth,
  referenceHeight,
  onDimensionsMeasured,
}: {
  storeRoute: string;
  referenceWidth: number;
  referenceHeight: number;
  onDimensionsMeasured: (dims: { width: number; height: number }) => void;
}) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState(referenceHeight);

  const clampedWidth = Math.max(320, Math.min(1600, Math.round(referenceWidth)));

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const measure = () => {
      const h = Math.max(referenceHeight, el.scrollHeight || referenceHeight);
      setMeasuredHeight(h);
      onDimensionsMeasured({ width: clampedWidth, height: h });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [clampedWidth, referenceHeight, storeRoute, onDimensionsMeasured]);

  return (
    <div
      ref={innerRef}
      style={{ width: `${clampedWidth}px`, minHeight: `${measuredHeight}px` }}
      aria-hidden="true"
      className="pointer-events-none select-none bg-store-bg"
    >
      <StorefrontLayout previewMode previewRoute={storeRoute}>
        {renderPreviewPage(storeRoute)}
      </StorefrontLayout>
    </div>
  );
}
