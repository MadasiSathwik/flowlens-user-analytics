import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { DateRangeSelect } from '@/components/DateRangeSelect';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { fetchSessions, getSessionsExportUrl } from '@/services/api';
import type { DateRangePreset, SourceFilter } from '@/types/analytics';
import {
  formatDuration,
  formatLocalDateTime,
  formatRelativeTime,
  formatUrlPath,
  shortenSessionId,
} from '@/utils/format';

type SortField =
  | 'last_activity'
  | 'first_activity'
  | 'total_events'
  | 'page_views'
  | 'clicks'
  | 'duration_ms';

const VALID_RANGES: DateRangePreset[] = ['today', '7d', '30d', 'all'];
const VALID_SOURCES: SourceFilter[] = ['all', 'live', 'seed'];
const VALID_SORTS: SortField[] = [
  'last_activity',
  'first_activity',
  'total_events',
  'page_views',
  'clicks',
  'duration_ms',
];

export function SessionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawRange = searchParams.get('range') as DateRangePreset | null;
  const range: DateRangePreset =
    rawRange && VALID_RANGES.includes(rawRange) ? rawRange : 'all';

  const rawSource = searchParams.get('source') as SourceFilter | null;
  const source: SourceFilter =
    rawSource && VALID_SOURCES.includes(rawSource) ? rawSource : 'all';

  const rawSort = searchParams.get('sortBy') as SortField | null;
  const sortBy: SortField =
    rawSort && VALID_SORTS.includes(rawSort) ? rawSort : 'last_activity';

  const sortOrder: 'asc' | 'desc' =
    searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';

  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const urlSearch = searchParams.get('search') ?? '';
  const [searchInput, setSearchInput] = useState(urlSearch);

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

  const sessionsQuery = useQuery({
    queryKey: ['sessions', page, urlSearch, sortBy, sortOrder, range, source],
    queryFn: () =>
      fetchSessions({
        page,
        limit: 15,
        search: urlSearch,
        sortBy,
        sortOrder,
        range,
        source,
      }),
  });

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      patchParams({
        sortOrder: sortOrder === 'desc' ? 'asc' : 'desc',
        page: '1',
      });
    } else {
      patchParams({ sortBy: field, sortOrder: 'desc', page: '1' });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    patchParams({ search: searchInput.trim() || null, page: '1' });
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3 w-3 text-gray-400" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-flow-accent" />
    ) : (
      <ArrowDown className="h-3 w-3 text-flow-accent" />
    );
  };

  const sessions = sessionsQuery.data?.sessions ?? [];
  const pagination = sessionsQuery.data?.pagination;

  const exportUrl = getSessionsExportUrl({
    search: urlSearch,
    sortBy,
    sortOrder,
    range,
    source,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Session Explorer
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Inspect visitor journeys, page-view sequences, click counts, and session durations.
          </p>
        </div>

        <DateRangeSelect
          value={range}
          onChange={(next) => patchParams({ range: next, page: '1' })}
          source={source}
          onSourceChange={(next) => patchParams({ source: next, page: '1' })}
          showSourceToggle
        />
      </div>

      {/* Search & Action Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (e.target.value === '' && urlSearch !== '') {
                  patchParams({ search: null, page: '1' });
                }
              }}
              placeholder="Search session ID or page URL…"
              aria-label="Search sessions"
              className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-8 pr-3 text-xs text-gray-900 placeholder:text-gray-400 focus:border-flow-accent focus:outline-none dark:border-[#263044] dark:bg-[#121826] dark:text-gray-100"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
        </form>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void sessionsQuery.refetch()}
            disabled={sessionsQuery.isFetching}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${sessionsQuery.isFetching ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>

          <a
            href={exportUrl}
            download="flowlens-sessions.csv"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-800 shadow-subtle hover:bg-gray-50 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-200 dark:hover:bg-[#1E2940]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {sessionsQuery.isError ? (
        <ErrorState
          message={
            sessionsQuery.error instanceof Error
              ? sessionsQuery.error.message
              : 'Failed to load sessions.'
          }
          onRetry={() => void sessionsQuery.refetch()}
        />
      ) : sessionsQuery.isLoading ? (
        <TableSkeleton rows={8} />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No matching sessions found"
          description={
            urlSearch
              ? `No tracked sessions matched "${urlSearch}". Try clearing your search filter.`
              : 'No visitor sessions exist in this range yet. Browse the FORM & FIELD demo storefront to create a live tracked session.'
          }
          action={
            urlSearch ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchInput('');
                  patchParams({ search: null, page: '1' });
                }}
              >
                Clear search
              </Button>
            ) : (
              <a
                href="/store"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-flow-accent px-4 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Open Demo Storefront
              </a>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-500 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-400">
                  <th className="px-4 py-3 font-medium">Session ID</th>
                  <th className="px-3 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('total_events')}
                      className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-gray-100"
                    >
                      Events {renderSortIcon('total_events')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('page_views')}
                      className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-gray-100"
                    >
                      Views {renderSortIcon('page_views')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('clicks')}
                      className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-gray-100"
                    >
                      Clicks {renderSortIcon('clicks')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('duration_ms')}
                      className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-gray-100"
                    >
                      Duration {renderSortIcon('duration_ms')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium">Entry Page</th>
                  <th className="px-3 py-3 font-medium">Journey Preview</th>
                  <th className="px-4 py-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('last_activity')}
                      className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-gray-100"
                    >
                      Last Activity {renderSortIcon('last_activity')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#1F293D]">
                {sessions.map((session) => (
                  <tr
                    key={session.session_id}
                    onClick={() =>
                      navigate(`/sessions/${encodeURIComponent(session.session_id)}`)
                    }
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/sessions/${encodeURIComponent(session.session_id)}`);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-indigo-50/40 focus-visible:bg-indigo-50/50 focus-visible:outline-none dark:hover:bg-[#182032]"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/sessions/${encodeURIComponent(session.session_id)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono font-medium text-flow-accent hover:underline"
                          title={session.session_id}
                        >
                          {shortenSessionId(session.session_id)}
                        </Link>
                        {session.device && (
                          <Badge variant="default" className="text-[10px] capitalize">
                            {session.device}
                          </Badge>
                        )}
                        {session.is_synthetic && (
                          <Badge variant="warning" className="text-[10px]">
                            Seed
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-gray-900 tabular-nums dark:text-gray-100">
                      {session.total_events}
                    </td>
                    <td className="px-3 py-3 text-gray-700 tabular-nums dark:text-gray-300">
                      {session.page_views}
                    </td>
                    <td className="px-3 py-3 text-gray-700 tabular-nums dark:text-gray-300">
                      {session.clicks}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600 tabular-nums dark:text-gray-300">
                      {formatDuration(session.duration_ms)}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-gray-700 dark:text-gray-300">
                      {formatUrlPath(session.entry_page)}
                    </td>
                    <td className="max-w-[260px] truncate px-3 py-3 text-gray-500 dark:text-gray-400">
                      {session.journey_preview.map((h) => h.label).join(' → ')}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-right text-gray-500 dark:text-gray-400"
                      title={formatLocalDateTime(session.last_activity)}
                    >
                      {formatRelativeTime(session.last_activity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-xs text-gray-500 dark:border-[#263044] dark:text-gray-400">
              <div className="tabular-nums">
                Showing page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.totalPages}</strong> ({pagination.total} sessions)
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => patchParams({ page: String(pagination.page - 1) })}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => patchParams({ page: String(pagination.page + 1) })}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

