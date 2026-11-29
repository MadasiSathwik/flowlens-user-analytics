import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Copy,
  Check,
  Eye,
  Flame,
  Monitor,
  MousePointerClick,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useState } from 'react';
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
import { ApiError, fetchSessionEvents } from '@/services/api';
import {
  formatDuration,
  formatLocalDateTime,
  formatLocalTimeOnly,
  formatUrlPath,
} from '@/utils/format';

export function SessionDetailPage() {
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const [copied, setCopied] = useState(false);
  const [showAllJourney, setShowAllJourney] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['session-detail', sessionId],
    queryFn: () => fetchSessionEvents(sessionId),
    enabled: Boolean(sessionId),
    retry: (failureCount, err) => {
      if (err instanceof ApiError && err.status === 404) return false;
      return failureCount < 2;
    },
  });

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (detailQuery.isError) {
    const isNotFound =
      detailQuery.error instanceof ApiError && detailQuery.error.status === 404;

    if (isNotFound) {
      return (
        <EmptyState
          icon={<Clock className="h-5 w-5" />}
          title="Session not found"
          description={`No tracked events exist for session "${sessionId}". It may have been cleared or never recorded.`}
          action={
            <Link
              to="/sessions"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-flow-accent px-4 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sessions
            </Link>
          }
        />
      );
    }

    return (
      <ErrorState
        message={
          detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'Unable to load session timeline.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const data = detailQuery.data;
  if (!data) return null;

  const { session, events } = data;
  const DeviceIcon =
    session.device === 'mobile'
      ? Smartphone
      : session.device === 'tablet'
        ? Tablet
        : Monitor;

  const clickToViewRatio =
    session.page_views > 0
      ? (session.clicks / session.page_views).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to="/sessions"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Sessions
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-lg font-semibold text-gray-900 dark:text-gray-100">
              {session.session_id}
            </h1>
            <Button variant="ghost" size="sm" onClick={() => void handleCopyId()}>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-flow-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Copied' : 'Copy ID'}
            </Button>
            {session.device && (
              <Badge variant="default" className="capitalize">
                <DeviceIcon className="h-3 w-3" />
                {session.device}
              </Badge>
            )}
            {session.is_synthetic && <Badge variant="warning">Seeded Demo</Badge>}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Started {formatLocalDateTime(session.first_activity)} · Last activity{' '}
            {formatLocalDateTime(session.last_activity)}
          </p>
        </div>
      </div>

      {/* Session Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-gray-500 dark:text-gray-400">Total Events</div>
          <div className="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100">
            {session.total_events}
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            {session.page_views} views · {session.clicks} clicks
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-gray-500 dark:text-gray-400">Session Duration</div>
          <div className="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100">
            {formatDuration(session.duration_ms)}
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            First to last event span
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-gray-500 dark:text-gray-400">Click / View Ratio</div>
          <div className="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100">
            {clickToViewRatio}
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            Clicks per page view
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-gray-500 dark:text-gray-400">Pages Visited</div>
          <div className="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100">
            {session.journey.length}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-gray-400">
            Entry: {formatUrlPath(session.entry_page)}
          </div>
        </Card>
      </div>

      {/* Journey Summary Ribbon */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>User Journey</CardTitle>
            <CardDescription>
              Sequential page path reconstructed chronologically from page_view events
            </CardDescription>
          </div>
          {session.journey.length > 10 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAllJourney((prev) => !prev)}
            >
              {showAllJourney
                ? 'Compact view'
                : `Show all ${session.journey.length} steps`}
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            {(showAllJourney ? session.journey : session.journey.slice(0, 10)).map(
              (hop, index) => (
                <div key={`${hop.page_url}-${index}`} className="flex items-center gap-2">
                  {index > 0 && <ArrowRight className="h-3.5 w-3.5 text-gray-400" />}
                  <Link
                    to={`/heatmaps?url=${encodeURIComponent(hop.page_url)}`}
                    title={`${hop.page_url} (click to open heatmap)`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-900 transition-colors hover:border-flow-accent hover:text-flow-accent dark:border-[#263044] dark:bg-[#182032] dark:text-gray-100"
                  >
                    <span className="text-[10px] text-gray-400 tabular-nums">
                      {index + 1}.
                    </span>
                    <span>{hop.label}</span>
                  </Link>
                </div>
              )
            )}
            {!showAllJourney && session.journey.length > 10 && (
              <span className="text-xs text-gray-500 dark:text-gray-400">
                +{session.journey.length - 10} more hops
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Chronological Event Timeline */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Chronological Event Timeline</CardTitle>
            <CardDescription>
              Ordered oldest to newest with elapsed time between consecutive interactions
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ol className="relative ml-3 space-y-4 border-l border-gray-200 pl-6 dark:border-[#263044]">
            {events.map((event, idx) => {
              const isClick = event.event_type === 'click';
              return (
                <li key={event.event_id} className="relative">
                  <span
                    className={`absolute -left-[35px] top-1 flex h-6 w-6 items-center justify-center rounded-full border text-white ${
                      isClick
                        ? 'border-emerald-200 bg-flow-success dark:border-emerald-900'
                        : 'border-indigo-200 bg-flow-accent dark:border-indigo-900'
                    }`}
                  >
                    {isClick ? (
                      <MousePointerClick className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </span>

                  <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-3.5 dark:border-[#263044] dark:bg-[#182032]/70">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={isClick ? 'success' : 'accent'}>
                          {isClick ? 'Click' : 'Page View'}
                        </Badge>
                        <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
                          {formatUrlPath(event.page_url)}
                        </span>
                        {idx > 0 && (
                          <span className="rounded bg-gray-200/70 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 tabular-nums dark:bg-[#263044] dark:text-gray-300">
                            +{formatDuration(event.elapsed_from_previous_ms ?? 0)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                        <span title={formatLocalDateTime(event.timestamp)}>
                          {formatLocalTimeOnly(event.timestamp)}
                        </span>
                        <Link
                          to={`/heatmaps?url=${encodeURIComponent(event.page_url)}`}
                          className="inline-flex items-center gap-1 text-flow-accent hover:underline"
                        >
                          <Flame className="h-3 w-3" />
                          Heatmap
                        </Link>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500 dark:text-gray-400">
                      {event.metadata?.page_title && (
                        <span>Title: {event.metadata.page_title}</span>
                      )}
                      {isClick && event.metadata?.element_tag && (
                        <span>
                          Element:{' '}
                          <code className="rounded bg-white px-1 py-0.5 text-gray-800 ring-1 ring-gray-200 dark:bg-[#121826] dark:text-gray-200 dark:ring-[#263044]">
                            &lt;{event.metadata.element_tag}&gt;
                          </code>
                        </span>
                      )}
                      {isClick && event.metadata?.track_id && (
                        <span>
                          Track ID:{' '}
                          <code className="rounded bg-indigo-50 px-1 py-0.5 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {event.metadata.track_id}
                          </code>
                        </span>
                      )}
                      {isClick && event.coordinates && (
                        <span className="tabular-nums">
                          Coords: ({event.coordinates.x}, {event.coordinates.y}) · norm (
                          {(event.coordinates.normalized_x * 100).toFixed(1)}%,{' '}
                          {(event.coordinates.normalized_y * 100).toFixed(1)}%)
                        </span>
                      )}
                      {event.viewport && (
                        <span className="tabular-nums">
                          Viewport: {event.viewport.width}×{event.viewport.height}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

