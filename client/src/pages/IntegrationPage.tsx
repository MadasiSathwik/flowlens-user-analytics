import { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { getApiBaseUrl } from '@/services/api';

export function IntegrationPage() {
  const [copiedKey, setCopiedKey] = useState<'snippet' | 'payload' | null>(null);
  const apiBase = getApiBaseUrl();

  const installSnippet = `<script
  src="${apiBase}/tracker.js"
  data-endpoint="${apiBase}/api/events"
  defer>
</script>`;

  const examplePayload = `{
  "event_id": "5b8f9c2e-3a4d-4f1b-8c9a-1f2e3d4c5b6a",
  "session_id": "9f1c7a10-2e4b-4a91-9b33-0a2e9e112c44",
  "event_type": "click",
  "page_url": "https://example.com/products",
  "timestamp": "2026-11-28T16:10:42.318Z",
  "coordinates": {
    "x": 420,
    "y": 680,
    "normalized_x": 0.2917,
    "normalized_y": 0.4857
  },
  "viewport": { "width": 1440, "height": 900 },
  "document": { "width": 1440, "height": 1400 },
  "metadata": {
    "element_tag": "button",
    "track_id": "add-to-cart",
    "page_title": "Products — Example Store",
    "device": "desktop"
  }
}`;

  const handleCopy = async (key: 'snippet' | 'payload', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Tracking SDK Integration Guide
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Embed the zero-dependency vanilla JavaScript tracker on any HTML page or SPA in under a minute.
          </p>
        </div>

        <a
          href="/store"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-flow-accent px-3.5 text-xs font-medium text-white hover:bg-indigo-700"
        >
          Test Live on Demo Store
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Installation Snippet */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>1. Add the script tag</CardTitle>
            <CardDescription>
              Paste inside the &lt;head&gt; or before &lt;/body&gt; on your website. Uses the active API origin ({apiBase}).
            </CardDescription>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleCopy('snippet', installSnippet)}
          >
            {copiedKey === 'snippet' ? (
              <>
                <Check className="h-3.5 w-3.5 text-flow-success" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Snippet
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg border border-gray-200 bg-gray-950 p-4 font-mono text-xs leading-relaxed text-gray-100 dark:border-[#263044]">
            <code>{installSnippet}</code>
          </pre>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-500 dark:text-gray-400">
            <Badge variant="default">Optional: data-include-paths="/app,/store"</Badge>
            <Badge variant="default">Optional: data-exclude-paths="/admin"</Badge>
            <Badge variant="default">Optional: data-session-timeout-minutes="30"</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Tracked Events & Payload */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>2. Tracked Events &amp; SDK Behavior</CardTitle>
              <CardDescription>What tracker.js captures automatically</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
            <div>
              <div className="font-semibold text-gray-900 dark:text-gray-100">
                page_view
              </div>
              <p className="mt-0.5">
                Recorded on initial page load and on SPA route transitions via{' '}
                <code>history.pushState</code>, <code>replaceState</code>,{' '}
                <code>popstate</code>, and <code>hashchange</code>.
              </p>
            </div>

            <div>
              <div className="font-semibold text-gray-900 dark:text-gray-100">
                click
              </div>
              <p className="mt-0.5">
                Captures document-relative <code>(x, y)</code> coordinates, normalized
                ratios <code>[0..1]</code>, viewport/document dimensions, device category,
                element tag, and nearest <code>data-track-id</code> attribute.
              </p>
            </div>

            <div>
              <div className="font-semibold text-gray-900 dark:text-gray-100">
                Session Persistence &amp; Delivery
              </div>
              <p className="mt-0.5">
                Generates a UUID via <code>crypto.randomUUID()</code> (with{' '}
                <code>getRandomValues</code> fallback), persists in{' '}
                <code>localStorage</code> with a 30-minute inactivity window, prevents
                duplicate initialization, and flushes pending events via{' '}
                <code>sendBeacon</code> or <code>fetch(..., &#123; keepalive: true &#125;)</code>.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>3. Example Event Payload</CardTitle>
              <CardDescription>
                JSON payload sent via POST {apiBase}/api/events
              </CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCopy('payload', examplePayload)}
            >
              {copiedKey === 'payload' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-flow-success" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy JSON
                </>
              )}
            </Button>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-lg border border-gray-200 bg-gray-950 p-4 font-mono text-[11px] leading-relaxed text-gray-100 dark:border-[#263044]">
              <code>{examplePayload}</code>
            </pre>
          </CardContent>
        </Card>
      </div>

      {/* Privacy & Troubleshooting */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-flow-success" />
              <CardTitle>Privacy Considerations</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
              <li>
                Never collects form field values, passwords, keystrokes, payment fields, or email addresses.
              </li>
              <li>
                Strips URL hash fragments and sensitive query parameters (<code>token</code>, <code>auth</code>, <code>password</code>, <code>email</code>, <code>utm_*</code>) before transmission and again server-side.
              </li>
              <li>
                Supports <code>data-flowlens-ignore</code> on any container whose clicks should be excluded from tracking.
              </li>
              <li>
                Assigns anonymous client-side session UUIDs with no cross-site fingerprinting.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-flow-accent" />
              <CardTitle>Troubleshooting</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
              <li>
                <strong>No events appearing?</strong> Verify Network requests to{' '}
                <code>/api/events</code> return <code>201 Created</code> (or{' '}
                <code>200</code> if deduplicated) and check <code>GET /api/health</code>.
              </li>
              <li>
                <strong>CORS blocked on external origin?</strong> Ensure{' '}
                <code>TRACKER_ALLOW_ALL_ORIGINS=true</code> or add your site domain to{' '}
                <code>CORS_ORIGINS</code> on the backend.
              </li>
              <li>
                <strong>Mixed viewport heatmaps?</strong> Filter Desktop vs Mobile in the Heatmap view so coordinates match the rendered layout.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

