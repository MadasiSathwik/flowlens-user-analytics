import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Flame,
  Grid3X3,
  Layers,
  Monitor,
  MousePointerClick,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { DateRangeSelect } from '@/components/DateRangeSelect';
import { EmptyState, ErrorState } from '@/components/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  HeatmapCanvas,
  type HeatmapDisplayMode,
} from '@/features/heatmap/HeatmapCanvas';
import { StorefrontUnderlay } from '@/features/heatmap/StorefrontUnderlay';
import { fetchHeatmap, fetchTrackedPages } from '@/services/api';
import type { DateRangePreset, DeviceFilter, SourceFilter } from '@/types/analytics';
import { cn } from '@/utils/cn';
import { getDemoStoreRoute } from '@/utils/format';

const VALID_RANGES: DateRangePreset[] = ['today', '7d', '30d', 'all'];
const VALID_SOURCES: SourceFilter[] = ['all', 'live', 'seed'];
const VALID_DEVICES: DeviceFilter[] = ['all', 'desktop', 'tablet', 'mobile'];

export function HeatmapsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawRange = searchParams.get('range') as DateRangePreset | null;
  const range: DateRangePreset =
    rawRange && VALID_RANGES.includes(rawRange) ? rawRange : 'all';

  const rawSource = searchParams.get('source') as SourceFilter | null;
  const source: SourceFilter =
    rawSource && VALID_SOURCES.includes(rawSource) ? rawSource : 'all';

  const rawDevice = searchParams.get('device') as DeviceFilter | null;
  const device: DeviceFilter =
    rawDevice && VALID_DEVICES.includes(rawDevice) ? rawDevice : 'all';

  const [mode, setMode] = useState<HeatmapDisplayMode>('density');
  const [opacity, setOpacity] = useState<number>(78);
  const [forceGridMode, setForceGridMode] = useState(false);

  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(640);
  const [underlayDims, setUnderlayDims] = useState({ width: 1280, height: 900 });

  useEffect(() => {
    if (!containerEl) return;
    const updateWidth = () => {
      if (containerEl.clientWidth > 0) {
        setContainerWidth(containerEl.clientWidth);
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(containerEl);
    return () => observer.disconnect();
  }, [containerEl]);

  const pagesQuery = useQuery({
    queryKey: ['pages', range, source],
    queryFn: () => fetchTrackedPages({ range, source }),
  });

  const pages = useMemo(() => pagesQuery.data?.pages ?? [], [pagesQuery.data]);
  const urlParam = searchParams.get('url');

  const selectedUrl = useMemo(() => {
    if (urlParam && pages.some((p) => p.page_url === urlParam)) {
      return urlParam;
    }
    const withClicks = pages.find((p) => p.clicks > 0);
    return withClicks?.page_url ?? pages[0]?.page_url ?? '';
  }, [urlParam, pages]);

  const patchParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    setSearchParams(next, { replace: true });
  };

  const heatmapQuery = useQuery({
    queryKey: ['heatmap', selectedUrl, range, device, source],
    queryFn: () =>
      fetchHeatmap({
        pageUrl: selectedUrl,
        range,
        device,
        source,
      }),
    enabled: Boolean(selectedUrl),
  });

  const heatmap = heatmapQuery.data;
  const demoStoreRoute = selectedUrl ? getDemoStoreRoute(selectedUrl) : null;

  const activeCategoryCount = heatmap
    ? [
        heatmap.device_breakdown.desktop > 0,
        heatmap.device_breakdown.tablet > 0,
        heatmap.device_breakdown.mobile > 0,
      ].filter(Boolean).length
    : 0;

  const hasMixedLayouts =
    device === 'all' && activeCategoryCount > 1 && Boolean(demoStoreRoute);

  const showStorefrontUnderlay =
    Boolean(demoStoreRoute) && !forceGridMode && !hasMixedLayouts;

  const canvasLogicalWidth = showStorefrontUnderlay
    ? underlayDims.width
    : Math.max(640, heatmap?.reference_dimensions.document_width ?? 1280);

  const canvasLogicalHeight = showStorefrontUnderlay
    ? underlayDims.height
    : Math.max(460, heatmap?.reference_dimensions.document_height ?? 860);

  const scale =
    canvasLogicalWidth > 0 ? Math.min(1, containerWidth / canvasLogicalWidth) : 1;
  const scaledHeight = Math.round(canvasLogicalHeight * scale);

  const handleMeasured = useCallback((dims: { width: number; height: number }) => {
    setUnderlayDims((prev) =>
      prev.width === dims.width && prev.height === dims.height ? prev : dims
    );
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Interactive Click Heatmaps
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Visualize genuine click density and coordinate hotspots using normalized document dimensions.
          </p>
        </div>

        <DateRangeSelect
          value={range}
          onChange={(next) => patchParams({ range: next })}
          source={source}
          onSourceChange={(next) => patchParams({ source: next })}
          showSourceToggle
        />
      </div>

      {/* Controls Bar */}
      <Card className="p-4">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <label
              htmlFor="heatmap-page-select"
              className="block text-[11px] font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
            >
              Tracked Page URL
            </label>
            <select
              id="heatmap-page-select"
              value={selectedUrl}
              onChange={(e) => patchParams({ url: e.target.value })}
              disabled={pages.length === 0}
              className="mt-1.5 h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-900 focus:border-flow-accent focus:outline-none dark:border-[#263044] dark:bg-[#182032] dark:text-gray-100"
            >
              {pages.length === 0 ? (
                <option value="">No tracked pages yet</option>
              ) : (
                pages.map((p) => (
                  <option key={p.page_url} value={p.page_url}>
                    {p.path_label} — {p.clicks} clicks ({p.page_views} views)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="lg:col-span-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Viewport Filter
            </div>
            <div
              role="group"
              aria-label="Viewport device filter"
              className="mt-1.5 grid w-full grid-cols-2 gap-1 rounded-lg border border-gray-200 bg-gray-50/70 p-0.5 dark:border-[#263044] dark:bg-[#182032] sm:inline-flex"
            >
              {(
                [
                  { id: 'all', label: 'All', icon: Layers },
                  { id: 'desktop', label: 'Desktop', icon: Monitor },
                  { id: 'tablet', label: 'Tablet', icon: Tablet },
                  { id: 'mobile', label: 'Mobile', icon: Smartphone },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = device === item.id;
                const count =
                  item.id === 'all'
                    ? (heatmap?.device_breakdown.desktop ?? 0) +
                      (heatmap?.device_breakdown.tablet ?? 0) +
                      (heatmap?.device_breakdown.mobile ?? 0)
                    : heatmap?.device_breakdown[item.id] ?? 0;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => patchParams({ device: item.id })}
                    title={`${item.label} viewport (${count} clicks)`}
                    className={cn(
                      'flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'bg-white text-gray-900 shadow-subtle dark:bg-[#243047] dark:text-white'
                        : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {heatmap && (
                      <span className="text-[10px] text-gray-400 tabular-nums">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-3 lg:justify-end">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Display Mode
              </div>
              <div className="mt-1.5 inline-flex rounded-lg border border-gray-200 bg-gray-50/70 p-0.5 dark:border-[#263044] dark:bg-[#182032]">
                <button
                  type="button"
                  onClick={() => setMode('density')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
                    mode === 'density'
                      ? 'bg-flow-accent text-white'
                      : 'text-gray-600 dark:text-gray-300'
                  )}
                >
                  <Flame className="h-3.5 w-3.5" />
                  Density
                </button>
                <button
                  type="button"
                  onClick={() => setMode('dots')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
                    mode === 'dots'
                      ? 'bg-flow-accent text-white'
                      : 'text-gray-600 dark:text-gray-300'
                  )}
                >
                  <MousePointerClick className="h-3.5 w-3.5" />
                  Raw Dots
                </button>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => void heatmapQuery.refetch()}
              disabled={heatmapQuery.isFetching || !selectedUrl}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${heatmapQuery.isFetching ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        </div>

        {/* Opacity Slider, Layout Toggle & Intensity Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-3 text-xs dark:border-[#1F293D]">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
              <span>Overlay Opacity</span>
              <input
                type="range"
                min={15}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="h-1.5 w-28 accent-flow-accent"
              />
              <span className="w-8 font-medium tabular-nums">{opacity}%</span>
            </label>

            {demoStoreRoute && (
              <button
                type="button"
                onClick={() => setForceGridMode((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-[#263044] dark:text-gray-300 dark:hover:bg-[#182032]"
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                {forceGridMode ? 'Use Storefront Overlay' : 'Coordinate Grid Mode'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
            <span>Intensity:</span>
            <span>Low</span>
            <div
              className="h-2.5 w-32 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, rgba(79,70,229,0.5) 0%, #06B6D4 30%, #10B981 55%, #F59E0B 80%, #DC2626 100%)',
              }}
            />
            <span>High</span>
          </div>
        </div>
      </Card>

      {pagesQuery.isError || heatmapQuery.isError ? (
        <ErrorState
          message={
            (heatmapQuery.error instanceof Error && heatmapQuery.error.message) ||
            (pagesQuery.error instanceof Error && pagesQuery.error.message) ||
            'Could not load heatmap data.'
          }
          onRetry={() => {
            void pagesQuery.refetch();
            void heatmapQuery.refetch();
          }}
        />
      ) : pagesQuery.isLoading || (selectedUrl && heatmapQuery.isLoading) ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-8">
            <Skeleton className="h-[480px] w-full" />
          </Card>
          <Card className="p-5 lg:col-span-4">
            <Skeleton className="h-[480px] w-full" />
          </Card>
        </div>
      ) : !selectedUrl || !heatmap || heatmap.total_clicks === 0 ? (
        <EmptyState
          icon={<Flame className="h-5 w-5" />}
          title="No click data for this selection"
          description={
            selectedUrl
              ? `No recorded clicks match ${selectedUrl} (${device} viewport, ${range} range). Try switching viewport to "All" or interacting with the demo storefront.`
              : 'No tracked pages with clicks exist yet. Open the FORM & FIELD demo storefront and click around to plot real heatmap coordinates.'
          }
          action={
            <>
              {device !== 'all' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => patchParams({ device: 'all' })}
                >
                  Show all viewports
                </Button>
              )}
              <a
                href="/store"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-flow-accent px-4 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Open Demo Storefront
              </a>
            </>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Heatmap Stage */}
          <div className="min-w-0 space-y-3 lg:col-span-8">
            {hasMixedLayouts && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
                <span>
                  Mixed responsive viewports detected (
                  <strong>{heatmap.device_breakdown.desktop}</strong> desktop,{' '}
                  <strong>{heatmap.device_breakdown.mobile}</strong> mobile). Showing normalized Coordinate Grid so layouts are not blended.
                </span>
                <div className="flex items-center gap-2">
                  {heatmap.device_breakdown.desktop > 0 && (
                    <button
                      type="button"
                      onClick={() => patchParams({ device: 'desktop' })}
                      className="rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 shadow-subtle hover:bg-indigo-50 dark:bg-[#1E2940] dark:text-indigo-200 dark:hover:bg-[#263552]"
                    >
                      Desktop Overlay
                    </button>
                  )}
                  {heatmap.device_breakdown.mobile > 0 && (
                    <button
                      type="button"
                      onClick={() => patchParams({ device: 'mobile' })}
                      className="rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 shadow-subtle hover:bg-indigo-50 dark:bg-[#1E2940] dark:text-indigo-200 dark:hover:bg-[#263552]"
                    >
                      Mobile Overlay
                    </button>
                  )}
                </div>
              </div>
            )}

            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50/70 px-4 py-2.5 text-xs dark:border-[#263044] dark:bg-[#182032]">
                <div className="flex items-center gap-2 truncate">
                  <Badge variant={showStorefrontUnderlay ? 'accent' : 'default'}>
                    {showStorefrontUnderlay
                      ? `Storefront Layout (${device === 'all' ? 'Matched' : device})`
                      : 'Coordinate Grid'}
                  </Badge>
                  <span className="truncate font-mono text-[11px] text-gray-600 dark:text-gray-300">
                    {heatmap.page_url}
                  </span>
                </div>
                <div className="text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                  Ref: {canvasLogicalWidth}×{canvasLogicalHeight}px
                </div>
              </div>

              <div ref={setContainerEl} className="w-full overflow-hidden bg-gray-100 dark:bg-[#0E1420]">
                <div
                  style={{
                    width: `${Math.round(canvasLogicalWidth * scale)}px`,
                    height: `${scaledHeight}px`,
                  }}
                  className="relative mx-auto overflow-hidden"
                >
                  <div
                    style={{
                      width: `${canvasLogicalWidth}px`,
                      height: `${canvasLogicalHeight}px`,
                      transform: `scale(${scale})`,
                      transformOrigin: 'top left',
                    }}
                    className="relative"
                  >
                    {showStorefrontUnderlay && demoStoreRoute ? (
                      <StorefrontUnderlay
                        storeRoute={demoStoreRoute}
                        referenceWidth={heatmap.reference_dimensions.document_width}
                        referenceHeight={heatmap.reference_dimensions.document_height}
                        onDimensionsMeasured={handleMeasured}
                      />
                    ) : (
                      /* Coordinate Grid Backdrop for external sites or mixed viewports */
                      <div className="relative h-full w-full bg-white dark:bg-[#111827]">
                        <div
                          className="h-full w-full"
                          style={{
                            backgroundImage:
                              'linear-gradient(to right, rgba(107,114,128,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(107,114,128,0.14) 1px, transparent 1px)',
                            backgroundSize: '10% 10%',
                          }}
                        />
                        <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-between px-3 text-[11px] font-mono text-gray-400">
                          <span>0%</span>
                          <span>25%</span>
                          <span>50%</span>
                          <span>75%</span>
                          <span>100% X</span>
                        </div>
                        <div className="pointer-events-none absolute inset-y-0 left-2 flex flex-col justify-between py-6 text-[11px] font-mono text-gray-400">
                          <span>0%</span>
                          <span>25%</span>
                          <span>50%</span>
                          <span>75%</span>
                          <span>100% Y</span>
                        </div>
                      </div>
                    )}

                    {/* Exact Overlay Canvas */}
                    <div className="absolute inset-0">
                      <HeatmapCanvas
                        points={heatmap.points}
                        width={canvasLogicalWidth}
                        height={canvasLogicalHeight}
                        mode={mode}
                        opacity={opacity}
                        onSelectSession={(sid) =>
                          navigate(`/sessions/${encodeURIComponent(sid)}`)
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Insights Sidebar */}
          <div className="min-w-0 space-y-4 lg:col-span-4">
            <Card className="p-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    Total Clicks
                  </div>
                  <div
                    data-testid="heatmap-total-clicks"
                    className="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100"
                  >
                    {heatmap.total_clicks.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    Unique Sessions
                  </div>
                  <div className="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100">
                    {heatmap.unique_sessions.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="mt-3 border-t border-gray-100 pt-3 text-[11px] text-gray-500 dark:border-[#1F293D] dark:text-gray-400">
                Hover any click marker to inspect coordinates, element tag, and session ID. Click a marker to open its session timeline.
              </div>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Most Clicked Elements</CardTitle>
                  <CardDescription>
                    Ranked by track_id and element tag
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5">
                  {heatmap.top_elements.map((el, i) => (
                    <div key={`${el.track_id ?? el.element_tag}-${i}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                          {el.track_id ? (
                            <code className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              {el.track_id}
                            </code>
                          ) : (
                            <span>&lt;{el.element_tag}&gt;</span>
                          )}
                        </span>
                        <span className="shrink-0 font-medium text-gray-600 tabular-nums dark:text-gray-300">
                          {el.count} ({el.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-[#1F293D]">
                        <div
                          className="h-full rounded-full bg-flow-accent"
                          style={{ width: `${Math.min(100, el.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Most Clicked Regions</CardTitle>
                  <CardDescription>
                    10×10 normalized coordinate density zones
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-gray-100 dark:divide-[#1F293D]">
                  {heatmap.top_regions.map((region) => (
                    <div
                      key={`${region.grid_x}-${region.grid_y}`}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-gray-900 dark:text-gray-100">
                          {region.label}
                        </span>
                        <span className="ml-2 font-mono text-[10px] text-gray-400">
                          ({region.grid_x * 10}–{(region.grid_x + 1) * 10}% X,{' '}
                          {region.grid_y * 10}–{(region.grid_y + 1) * 10}% Y)
                        </span>
                      </div>
                      <Badge variant="default" className="tabular-nums">
                        {region.count} · {region.percentage}%
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="text-center text-xs text-gray-500">
              <Link to="/sessions" className="text-flow-accent hover:underline">
                Browse sessions for these clicks →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

