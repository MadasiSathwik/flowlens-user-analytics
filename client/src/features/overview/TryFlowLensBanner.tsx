import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, X } from 'lucide-react';

const DISMISS_KEY = 'flowlens_try_guide_dismissed_v1';

const STEPS = [
  'Open the demo storefront',
  'Browse products and interact with the bag',
  'Return to FlowLens',
  'Open the newly tracked session',
  'Explore the click heatmap',
];

export function TryFlowLensBanner() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  const handleRestore = () => {
    setDismissed(false);
    try {
      window.localStorage.removeItem(DISMISS_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  if (dismissed) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleRestore}
          className="text-xs font-medium text-gray-500 underline-offset-4 hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-gray-100"
        >
          Show Try FlowLens walkthrough
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Try FlowLens walkthrough"
      className="rounded-xl border border-indigo-200/80 bg-white p-4 shadow-subtle dark:border-indigo-900/60 dark:bg-[#121826]"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-flow-accent" />
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Try FlowLens in 30 seconds
            </h2>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Generate genuine user behavior events on the FORM &amp; FIELD demo storefront and inspect them live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <a
            href="/store"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-flow-accent px-3 text-xs font-medium text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            Open Demo Store
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <Link
            to="/sessions"
            className="inline-flex h-8 items-center rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-200 dark:hover:bg-[#1E2940]"
          >
            Sessions
          </Link>
          <Link
            to="/heatmaps"
            className="inline-flex h-8 items-center rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-[#263044] dark:bg-[#182032] dark:text-gray-200 dark:hover:bg-[#1E2940]"
          >
            Heatmaps
          </Link>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss Try FlowLens guide"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-[#1B2336] dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ol className="mt-3 grid gap-2 border-t border-gray-100 pt-3 text-xs text-gray-600 dark:border-[#1F293D] dark:text-gray-300 sm:grid-cols-2 lg:grid-cols-5">
        {STEPS.map((label, idx) => (
          <li key={label} className="flex items-start gap-2">
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-indigo-50 text-[10px] font-semibold text-flow-accent tabular-nums dark:bg-indigo-950/70 dark:text-indigo-300">
              {idx + 1}
            </span>
            <span className="leading-snug">{label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

