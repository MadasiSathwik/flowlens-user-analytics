import type { DateRangePreset, SourceFilter } from '@/types/analytics';
import { cn } from '@/utils/cn';

const DATE_OPTIONS: Array<{ value: DateRangePreset; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' },
];

const SOURCE_OPTIONS: Array<{ value: SourceFilter; label: string }> = [
  { value: 'all', label: 'All events' },
  { value: 'live', label: 'Live only' },
  { value: 'seed', label: 'Seeded demo' },
];

export function DateRangeSelect({
  value,
  onChange,
  source,
  onSourceChange,
  showSourceToggle = false,
}: {
  value: DateRangePreset;
  onChange: (value: DateRangePreset) => void;
  source?: SourceFilter;
  onSourceChange?: (value: SourceFilter) => void;
  showSourceToggle?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Date range filter"
        className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 shadow-subtle dark:border-[#263044] dark:bg-[#121826]"
      >
        {DATE_OPTIONS.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                active
                  ? 'bg-flow-accent text-white dark:bg-indigo-500'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {showSourceToggle && source && onSourceChange && (
        <div
          role="group"
          aria-label="Event source filter"
          className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 shadow-subtle dark:border-[#263044] dark:bg-[#121826]"
        >
          {SOURCE_OPTIONS.map((option) => {
            const active = source === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onSourceChange(option.value)}
                aria-pressed={active}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

