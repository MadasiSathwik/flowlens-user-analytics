import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ChevronRight,
  Code2,
  ExternalLink,
  Flame,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingBag,
  Sun,
  X,
} from 'lucide-react';
import { fetchHealth } from '@/services/api';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

function FlowLensMark() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className="h-7 w-7 shrink-0"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#4F46E5" />
      <path
        d="M8 10.5C8 9.67157 8.67157 9 9.5 9H22.5C23.3284 9 24 9.67157 24 10.5C24 11.3284 23.3284 12 22.5 12H9.5C8.67157 12 8 11.3284 8 10.5Z"
        fill="white"
      />
      <path
        d="M11 16.5C11 15.6716 11.6716 15 12.5 15H19.5C20.3284 15 21 15.6716 21 16.5C21 17.3284 20.3284 18 19.5 18H12.5C11.6716 18 11 17.3284 11 16.5Z"
        fill="white"
        fillOpacity="0.88"
      />
      <circle cx="16" cy="22.5" r="2.2" fill="white" />
    </svg>
  );
}

interface BreadcrumbItem {
  label: string;
  to?: string;
}

function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  if (pathname === '/') {
    return [{ label: 'Overview' }];
  }
  if (pathname === '/sessions') {
    return [{ label: 'Sessions' }];
  }
  if (pathname.startsWith('/sessions/')) {
    const id = decodeURIComponent(pathname.slice('/sessions/'.length));
    const short = id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
    return [
      { label: 'Sessions', to: '/sessions' },
      { label: short },
    ];
  }
  if (pathname === '/heatmaps') {
    return [{ label: 'Heatmaps' }];
  }
  if (pathname === '/integration') {
    return [{ label: 'Integration Guide' }];
  }
  return [{ label: 'Overview' }];
}

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/sessions', label: 'Sessions', icon: Activity, end: false },
  { to: '/heatmaps', label: 'Heatmaps', icon: Flame, end: false },
  { to: '/integration', label: 'Integration Guide', icon: Code2, end: false },
];

export function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    refetchInterval: 30_000,
    retry: 1,
  });

  const breadcrumbs = getBreadcrumbs(location.pathname);

  useEffect(() => {
    const items = getBreadcrumbs(location.pathname);
    const currentLabel = items[items.length - 1]?.label ?? 'Overview';
    document.title = `${currentLabel} — FlowLens`;
  }, [location.pathname]);

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div
          className={cn(
            'flex h-14 items-center border-b border-gray-200 px-3 dark:border-[#263044]',
            collapsed && !isMobile ? 'justify-center' : 'justify-between'
          )}
        >
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <FlowLensMark />
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-tight text-gray-900 dark:text-gray-100">
                  FlowLens
                </div>
                <div className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                  Behavior Analytics
                </div>
              </div>
            )}
          </Link>

          {!isMobile && !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-[#1B2336] dark:hover:text-gray-100"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#1B2336]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="space-y-1 p-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                title={collapsed && !isMobile ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                    collapsed && !isMobile && 'justify-center px-2',
                    isActive
                      ? 'bg-indigo-50 text-flow-accent dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-[#1B2336] dark:hover:text-gray-100'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {(!collapsed || isMobile) && <span>{item.label}</span>}
              </NavLink>
            );
          })}

          <div className="my-2 border-t border-gray-200 dark:border-[#263044]" />

          <a
            href="/store"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            title={collapsed && !isMobile ? 'Demo Store (opens in new tab)' : undefined}
            className={cn(
              'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-[#1B2336] dark:hover:text-gray-100',
              collapsed && !isMobile && 'justify-center px-2'
            )}
          >
            <span className="flex items-center gap-2.5">
              <ShoppingBag className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              {(!collapsed || isMobile) && <span>Demo Store</span>}
            </span>
            {(!collapsed || isMobile) && (
              <ExternalLink className="h-3.5 w-3.5 text-gray-400" />
            )}
          </a>
        </nav>
      </div>

      <div className="space-y-2 border-t border-gray-200 p-2.5 dark:border-[#263044]">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-[#1B2336]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        ) : null}

        <div
          className={cn(
            'flex items-center rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 py-2 text-xs dark:border-[#263044] dark:bg-[#182032]',
            collapsed && !isMobile ? 'justify-center px-1.5' : 'justify-between'
          )}
        >
          <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                healthQuery.data?.status === 'ok'
                  ? 'bg-flow-success'
                  : healthQuery.isLoading
                    ? 'bg-amber-400'
                    : 'bg-flow-error'
              )}
            />
            {(!collapsed || isMobile) && (
              <span>
                {healthQuery.data?.status === 'ok'
                  ? 'MongoDB connected'
                  : healthQuery.isLoading
                    ? 'Checking API…'
                    : 'API unreachable'}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-flow-bg text-flow-text dark:bg-[#0B0F17] dark:text-gray-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-gray-200 bg-white transition-[width] duration-150 dark:border-[#263044] dark:bg-[#121826] lg:block',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-gray-200 bg-white dark:border-[#263044] dark:bg-[#121826]">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur-sm dark:border-[#263044] dark:bg-[#121826]/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 dark:border-[#263044] dark:text-gray-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-gray-400 sm:inline">FlowLens</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-gray-400 sm:inline" />
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb.label} className="flex min-w-0 items-center gap-1.5">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-gray-400" />}
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="truncate text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="truncate font-semibold text-gray-900 dark:text-gray-100">
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/store"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 shadow-subtle hover:bg-gray-50 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-200 dark:hover:bg-[#1E2940] sm:inline-flex"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
              Open Demo Store
              <ExternalLink className="h-3 w-3 text-gray-400" />
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-300 dark:hover:bg-[#1E2940]"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

