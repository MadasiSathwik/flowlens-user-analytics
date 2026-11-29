import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  Clock,
  Eye,
  Flame,
  Info,
  MousePointerClick,
  Pause,
  Play,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DateRangeSelect } from '@/components/DateRangeSelect';
import { EmptyState, ErrorState, StatCardSkeleton } from '@/components/StateViews';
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
import { InfoTooltip } from '@/components/ui/Tooltip';
import { TryFlowLensBanner } from '@/features/overview/TryFlowLensBanner';
import { fetchOverviewAnalytics, fetchTrackedPages } from '@/services/api';
import type { DateRangePreset, SourceFilter } from '@/types/analytics';
import {
  formatBucketLabel,
  formatDuration,
  formatLocalDateTime,
  formatLocalTimeOnly,
  formatRelativeTime,
  formatUrlPath,
  shortenSessionId,
} from '@/utils/format';

const VALID_RANGES: DateRangePreset[] = ['today', '7d', '30d', 'all'];
const VALID_SOURCES: SourceFilter[] = ['all', 'live', 'seed'];

interface TooltipEntry {
  name?: string;
  value?: number;
  color?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-md dark:border-[#263044] dark:bg-[#182032] dark:text-gray-100">
      {label && <div className="mb-1 font-medium text-gray-900 dark:text-gray-100">{label}</div>}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || '#4F46E5' }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums">{entry.value ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OverviewPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [livePolling, setLivePolling] = useState(true);

  const rawRange = searchParams.get('range') as DateRangePreset | null;
  const range: DateRangePreset =
    rawRange && VALID_RANGES.includes(rawRange) ? rawRange : 'all';

  const rawSource = searchParams.get('source') as SourceFilter | null;
  const source: SourceFilter =
    rawSource && VALID_SOURCES.includes(rawSource) ? rawSource : 'all';

  const updateFilter = (nextRange: DateRangePreset, nextSource: SourceFilter) => {
    const next = new URLSearchParams(searchParams);
    next.set('range', nextRange);
    next.set('source', nextSource);
    setSearchParams(next, { replace: true });
  };

  const overviewQuery = useQuery({
    queryKey: ['overview', range, source],
    queryFn: () => fetchOverviewAnalytics({ range, source }),
    refetchInterval: livePolling ? 5000 : false,
  });

  const pagesQuery = useQuery({
    queryKey: ['pages', range, source],
    queryFn: () => fetchTrackedPages({ range, source }),
    refetchInterval: livePolling ? 10000 : false,
  });

  const data = overviewQuery.data;
  const hasSeedData = (data?.source_counts.seed ?? 0) > 0;
  const hasEvents = (data?.metrics.total_events ?? 0) > 0;

  const timelineData = (data?.timeline ?? []).map((item) => ({
    ...item,
    label: formatBucketLabel(item.bucket),
  }));

  const pageComparisonData = (pagesQuery.data?.pages ?? [])
    .slice(0, 6)
    .map((p) => ({
      name: p.path_label.length > 18 ? `${p.path_label.slice(0, 17)}…` : p.path_label,
      page_views: p.page_views,
      clicks: p.clicks,
    }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Analytics Overview
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Real-time session activity, page traffic, and click engagement calculated from stored MongoDB events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DateRangeSelect
            value={range}
            onChange={(next) => updateFilter(next, source)}
            source={source}
            onSourceChange={(next) => updateFilter(range, next)}
            showSourceToggle={hasSeedData || source !== 'all'}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLivePolling((prev) => !prev)}
            aria-label={livePolling ? 'Pause live polling' : 'Resume live polling'}
          >
            {livePolling ? (
              <>
                <Pause className="h-3.5 w-3.5 text-flow-success" />
                Live 5s
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-gray-400" />
                Paused
              </>
            )}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void overviewQuery.refetch();
              void pagesQuery.refetch();
            }}
            disabled={overviewQuery.isFetching}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${overviewQuery.isFetching ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Reviewer Onboarding Banner */}
      <TryFlowLensBanner />

      {/* Explicit Synthetic Seed Notice when seeded events are included */}
      {hasSeedData && source !== 'live' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            Includes <strong>{data?.source_counts.seed}</strong> labeled synthetic demo events alongside{' '}
            <strong>{data?.source_counts.live}</strong> live tracked events.
          </span>
          <button
            type="button"
            onClick={() => updateFilter(range, 'live')}
            className="font-semibold underline underline-offset-4 hover:opacity-80"
          >
            Show live events only
          </button>
        </div>
      )}

      {overviewQuery.isError ? (
        <ErrorState
          message={
            overviewQuery.error instanceof Error
              ? overviewQuery.error.message
              : 'Could not reach analytics API.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : overviewQuery.isLoading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-7">
              <Skeleton className="h-64 w-full" />
            </Card>
            <Card className="p-5 lg:col-span-5">
              <Skeleton className="h-64 w-full" />
            </Card>
          </div>
        </div>
      ) : !data || !hasEvents ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No tracked events yet"
          description="No page_view or click events match this date range. Open the FORM & FIELD demo storefront to interact with products and generate genuine tracked sessions."
          action={
            <>
              <a
                href="/store"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-flow-accent px-4 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Open Demo Storefront
              </a>
              <Link
                to="/integration"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-200"
              >
                View Integration Guide
              </Link>
            </>
          }
        />
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Total Sessions
                  </span>
                  <div className="rounded-lg bg-indigo-50 p-1.5 text-flow-accent dark:bg-indigo-950/60 dark:text-indigo-300">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 tabular-nums dark:text-gray-100">
                  {data.metrics.total_sessions.toLocaleString()}
                </div>
                <div className="mt-1 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                  <Clock className="h-3 w-3" />
                  Avg duration {formatDuration(data.metrics.avg_session_duration_ms)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Total Page Views
                  </span>
                  <div className="rounded-lg bg-indigo-50 p-1.5 text-flow-accent dark:bg-indigo-950/60 dark:text-indigo-300">
                    <Eye className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 tabular-nums dark:text-gray-100">
                  {data.metrics.total_page_views.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                  {data.top_visited_pages.length} active routes tracked
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Total Clicks
                  </span>
                  <div className="rounded-lg bg-emerald-50 p-1.5 text-flow-success dark:bg-emerald-950/60 dark:text-emerald-300">
                    <MousePointerClick className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 tabular-nums dark:text-gray-100">
                  {data.metrics.total_clicks.toLocaleString()}
                </div>
                <div className="mt-1 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                  <span>
                    {data.metrics.click_to_page_view_ratio.toFixed(2)} clicks / page view
                  </span>
                  <InfoTooltip content="Calculated as total click events divided by total page_view events in the selected period.">
                    <button
                      type="button"
                      aria-label="Click to page view ratio definition"
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <Info className="h-3 w-3" />
                    </button>
                  </InfoTooltip>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Avg Events / Session
                  </span>
                  <div className="rounded-lg bg-gray-100 p-1.5 text-gray-700 dark:bg-[#1B2336] dark:text-gray-300">
                    <Activity className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 tabular-nums dark:text-gray-100">
                  {data.metrics.avg_events_per_session.toFixed(2)}
                </div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                  {data.metrics.total_events.toLocaleString()} total stored events
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <div>
                  <CardTitle>User Activity Over Time</CardTitle>
                  <CardDescription>
                    Page views and click interactions grouped by {range === 'today' ? 'hour' : 'day'}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={timelineData}
                      margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="pvFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="clickFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        className="stroke-gray-200 dark:stroke-[#263044]"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<ChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="page_views"
                        name="Page Views"
                        stroke="#4F46E5"
                        strokeWidth={2}
                        fill="url(#pvFill)"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="clicks"
                        name="Clicks"
                        stroke="#059669"
                        strokeWidth={2}
                        fill="url(#clickFill)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <div>
                  <CardTitle>Page Views vs Clicks</CardTitle>
                  <CardDescription>
                    Interaction density across top tracked pages
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={pageComparisonData}
                      margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        className="stroke-gray-200 dark:stroke-[#263044]"
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={118}
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="page_views"
                        name="Page Views"
                        fill="#4F46E5"
                        radius={[0, 4, 4, 0]}
                        barSize={10}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="clicks"
                        name="Clicks"
                        fill="#059669"
                        radius={[0, 4, 4, 0]}
                        barSize={10}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Top Pages Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Most Visited Pages</CardTitle>
                  <CardDescription>Ranked by page_view count</CardDescription>
                </div>
                <Link
                  to="/heatmaps"
                  className="text-xs font-medium text-flow-accent hover:underline"
                >
                  Open Heatmaps
                </Link>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-gray-100 dark:divide-[#1F293D]">
                  {data.top_visited_pages.map((page) => (
                    <div
                      key={page.page_url}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-gray-900 dark:text-gray-100">
                          {page.path_label}
                        </div>
                        <div className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                          {page.page_url}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-semibold text-gray-900 tabular-nums dark:text-gray-100">
                          {page.page_views} views
                        </span>
                        <Link
                          to={`/heatmaps?url=${encodeURIComponent(page.page_url)}`}
                          title="Inspect click heatmap"
                          className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-flow-accent dark:hover:bg-[#1B2336]"
                        >
                          <Flame className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Most Clicked Pages</CardTitle>
                  <CardDescription>Ranked by recorded click events</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {data.top_clicked_pages.length === 0 ? (
                  <p className="py-6 text-center text-xs text-gray-500 dark:text-gray-400">
                    No click events recorded yet in this date range.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-[#1F293D]">
                    {data.top_clicked_pages.map((page) => (
                      <div
                        key={page.page_url}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-gray-900 dark:text-gray-100">
                            {page.path_label}
                          </div>
                          <div className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                            {page.unique_sessions} unique sessions
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-semibold text-flow-success tabular-nums">
                            {page.clicks} clicks
                          </span>
                          <Link
                            to={`/heatmaps?url=${encodeURIComponent(page.page_url)}`}
                            className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50 dark:border-[#263044] dark:text-gray-300 dark:hover:bg-[#1B2336]"
                          >
                            Heatmap
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Sessions & Live Activity Feed */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <div>
                  <CardTitle>Recent Visitor Sessions</CardTitle>
                  <CardDescription>
                    Click any session to inspect its chronological journey
                  </CardDescription>
                </div>
                <Link
                  to="/sessions"
                  className="text-xs font-medium text-flow-accent hover:underline"
                >
                  View all →
                </Link>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-y border-gray-200 bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-500 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-400">
                        <th className="px-5 py-2.5 font-medium">Session</th>
                        <th className="px-3 py-2.5 font-medium">Entry</th>
                        <th className="px-3 py-2.5 text-right font-medium">Events</th>
                        <th className="px-3 py-2.5 text-right font-medium">Duration</th>
                        <th className="px-5 py-2.5 text-right font-medium">Last Active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-[#1F293D]">
                      {data.recent_sessions.map((session) => (
                        <tr
                          key={session.session_id}
                          className="hover:bg-gray-50/80 dark:hover:bg-[#182032]/70"
                        >
                          <td className="px-5 py-2.5">
                            <Link
                              to={`/sessions/${encodeURIComponent(session.session_id)}`}
                              className="font-mono font-medium text-flow-accent hover:underline"
                            >
                              {shortenSessionId(session.session_id)}
                            </Link>
                            {session.is_synthetic && (
                              <Badge variant="warning" className="ml-2 text-[10px]">
                                Seed
                              </Badge>
                            )}
                          </td>
                          <td className="max-w-[160px] truncate px-3 py-2.5 text-gray-600 dark:text-gray-300">
                            {formatUrlPath(session.entry_page)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                            {session.total_events}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-gray-600 dark:text-gray-300">
                            {formatDuration(session.duration_ms)}
                          </td>
                          <td
                            className="px-5 py-2.5 text-right text-gray-500 dark:text-gray-400"
                            title={formatLocalDateTime(session.last_activity)}
                          >
                            {formatRelativeTime(session.last_activity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    Recent Activity Feed
                    {livePolling && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-flow-success" />
                        Live
                      </span>
                    )}
                  </CardTitle>
                  <CardDescription>Latest ingested events in local time</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
                  {data.recent_events.map((evt) => (
                    <div
                      key={evt.event_id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-3 py-2 text-xs dark:border-[#1F293D] dark:bg-[#182032]/70"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className={`mt-0.5 rounded-md p-1 ${
                            evt.event_type === 'click'
                              ? 'bg-emerald-50 text-flow-success dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-indigo-50 text-flow-accent dark:bg-indigo-950/60 dark:text-indigo-300'
                          }`}
                        >
                          {evt.event_type === 'click' ? (
                            <MousePointerClick className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-gray-900 dark:text-gray-100">
                            <span>
                              {evt.event_type === 'click' ? 'Click' : 'Page View'}
                            </span>
                            {evt.metadata?.track_id ? (
                              <code className="truncate rounded bg-gray-200/70 px-1 text-[10px] text-gray-700 dark:bg-[#263044] dark:text-gray-200">
                                {evt.metadata.track_id}
                              </code>
                            ) : evt.metadata?.element_tag ? (
                              <span className="text-[11px] text-gray-500">
                                &lt;{evt.metadata.element_tag}&gt;
                              </span>
                            ) : null}
                          </div>
                          <div className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                            {formatUrlPath(evt.page_url)} ·{' '}
                            <Link
                              to={`/sessions/${encodeURIComponent(evt.session_id)}`}
                              className="font-mono text-flow-accent hover:underline"
                            >
                              {shortenSessionId(evt.session_id)}
                            </Link>
                          </div>
                        </div>
                      </div>
                      <span
                        className="shrink-0 text-[11px] text-gray-400 tabular-nums"
                        title={formatLocalDateTime(evt.timestamp)}
                      >
                        {formatLocalTimeOnly(evt.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
