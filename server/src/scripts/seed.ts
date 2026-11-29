import { randomUUID } from 'node:crypto';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { EventModel, type EventDocument } from '../models/Event.js';
import { logger } from '../utils/logger.js';

const STORE_BASE = process.env.SEED_STORE_ORIGIN || 'http://localhost:5173';

interface SeedClick {
  offsetSec: number;
  x: number;
  y: number;
  element_tag: string;
  track_id?: string;
}

interface SeedStep {
  path: string;
  title: string;
  offsetSec: number;
  clicks: SeedClick[];
}

interface SeedSessionSpec {
  id: string;
  hoursAgo: number;
  device: 'desktop' | 'mobile';
  viewport: { width: number; height: number };
  document: { width: number; height: number };
  steps: SeedStep[];
}

function buildSyntheticEvents(): EventDocument[] {
  const now = Date.now();

  const specs: SeedSessionSpec[] = [
    {
      id: 'seed-sess-001-desktop-browse-buy',
      hoursAgo: 2,
      device: 'desktop',
      viewport: { width: 1280, height: 720 },
      document: { width: 1280, height: 1450 },
      steps: [
        {
          path: '/store',
          title: 'FORM & FIELD — Architectural Goods',
          offsetSec: 0,
          clicks: [
            { offsetSec: 8, x: 245, y: 455, element_tag: 'a', track_id: 'hero-shop-collection' },
          ],
        },
        {
          path: '/store/products',
          title: 'Catalog — FORM & FIELD',
          offsetSec: 12,
          clicks: [
            { offsetSec: 21, x: 268, y: 218, element_tag: 'button', track_id: 'filter-category-ceramics' },
            { offsetSec: 34, x: 315, y: 540, element_tag: 'a', track_id: 'product-card-ridge-ceramic-pour-over' },
          ],
        },
        {
          path: '/store/products/ridge-ceramic-pour-over',
          title: 'Ridge Ceramic Pour-Over — FORM & FIELD',
          offsetSec: 38,
          clicks: [
            { offsetSec: 52, x: 850, y: 465, element_tag: 'button', track_id: 'add-to-cart' },
            { offsetSec: 60, x: 1170, y: 74, element_tag: 'a', track_id: 'nav-cart-link' },
          ],
        },
        {
          path: '/store/cart',
          title: 'Bag — FORM & FIELD',
          offsetSec: 64,
          clicks: [
            { offsetSec: 79, x: 540, y: 318, element_tag: 'button', track_id: 'cart-qty-inc-ridge-ceramic-pour-over' },
          ],
        },
      ],
    },
    {
      id: 'seed-sess-002-desktop-lamp-explorer',
      hoursAgo: 6,
      device: 'desktop',
      viewport: { width: 1280, height: 720 },
      document: { width: 1280, height: 1450 },
      steps: [
        {
          path: '/store',
          title: 'FORM & FIELD — Architectural Goods',
          offsetSec: 0,
          clicks: [
            { offsetSec: 11, x: 640, y: 74, element_tag: 'a', track_id: 'nav-products-link' },
          ],
        },
        {
          path: '/store/products',
          title: 'Catalog — FORM & FIELD',
          offsetSec: 14,
          clicks: [
            { offsetSec: 25, x: 465, y: 218, element_tag: 'button', track_id: 'filter-category-lighting' },
            { offsetSec: 39, x: 320, y: 545, element_tag: 'a', track_id: 'product-card-architectural-task-lamp' },
          ],
        },
        {
          path: '/store/products/architectural-task-lamp',
          title: 'Architectural Task Lamp — FORM & FIELD',
          offsetSec: 43,
          clicks: [
            { offsetSec: 64, x: 855, y: 465, element_tag: 'button', track_id: 'add-to-cart' },
          ],
        },
      ],
    },
    {
      id: 'seed-sess-003-mobile-quick-shop',
      hoursAgo: 18,
      device: 'mobile',
      viewport: { width: 390, height: 844 },
      document: { width: 390, height: 1850 },
      steps: [
        {
          path: '/store',
          title: 'FORM & FIELD — Architectural Goods',
          offsetSec: 0,
          clicks: [
            { offsetSec: 7, x: 145, y: 420, element_tag: 'a', track_id: 'hero-shop-collection' },
          ],
        },
        {
          path: '/store/products',
          title: 'Catalog — FORM & FIELD',
          offsetSec: 11,
          clicks: [
            { offsetSec: 22, x: 195, y: 615, element_tag: 'a', track_id: 'product-card-brushed-brass-desk-tray' },
          ],
        },
        {
          path: '/store/products/brushed-brass-desk-tray',
          title: 'Brushed Brass Desk Tray — FORM & FIELD',
          offsetSec: 26,
          clicks: [
            { offsetSec: 41, x: 195, y: 740, element_tag: 'button', track_id: 'add-to-cart' },
            { offsetSec: 49, x: 342, y: 74, element_tag: 'a', track_id: 'nav-cart-link' },
          ],
        },
        {
          path: '/store/cart',
          title: 'Bag — FORM & FIELD',
          offsetSec: 54,
          clicks: [],
        },
      ],
    },
    {
      id: 'seed-sess-004-desktop-repeat-visitor',
      hoursAgo: 36,
      device: 'desktop',
      viewport: { width: 1280, height: 720 },
      document: { width: 1280, height: 1450 },
      steps: [
        {
          path: '/store',
          title: 'FORM & FIELD — Architectural Goods',
          offsetSec: 0,
          clicks: [
            { offsetSec: 9, x: 245, y: 455, element_tag: 'a', track_id: 'hero-shop-collection' },
          ],
        },
        {
          path: '/store/products',
          title: 'Catalog — FORM & FIELD',
          offsetSec: 13,
          clicks: [
            { offsetSec: 24, x: 370, y: 218, element_tag: 'button', track_id: 'filter-category-desk-carry' },
            { offsetSec: 36, x: 640, y: 545, element_tag: 'a', track_id: 'product-card-leather-field-folio' },
          ],
        },
        {
          path: '/store/products/leather-field-folio',
          title: 'Vegetable-Tanned Leather Folio — FORM & FIELD',
          offsetSec: 41,
          clicks: [
            { offsetSec: 55, x: 850, y: 465, element_tag: 'button', track_id: 'add-to-cart' },
          ],
        },
      ],
    },
    {
      id: 'seed-sess-005-desktop-window-shopper',
      hoursAgo: 74,
      device: 'desktop',
      viewport: { width: 1280, height: 720 },
      document: { width: 1280, height: 1450 },
      steps: [
        {
          path: '/store',
          title: 'FORM & FIELD — Architectural Goods',
          offsetSec: 0,
          clicks: [
            { offsetSec: 15, x: 315, y: 980, element_tag: 'a', track_id: 'featured-product-ridge-ceramic-pour-over' },
          ],
        },
        {
          path: '/store/products/ridge-ceramic-pour-over',
          title: 'Ridge Ceramic Pour-Over — FORM & FIELD',
          offsetSec: 19,
          clicks: [
            { offsetSec: 31, x: 852, y: 468, element_tag: 'button', track_id: 'add-to-cart' },
            { offsetSec: 44, x: 640, y: 74, element_tag: 'a', track_id: 'nav-products-link' },
          ],
        },
        {
          path: '/store/products',
          title: 'Catalog — FORM & FIELD',
          offsetSec: 49,
          clicks: [
            { offsetSec: 63, x: 955, y: 218, element_tag: 'button', track_id: 'filter-category-textiles' },
          ],
        },
      ],
    },
    {
      id: 'seed-sess-006-mobile-browser',
      hoursAgo: 112,
      device: 'mobile',
      viewport: { width: 390, height: 844 },
      document: { width: 390, height: 1850 },
      steps: [
        {
          path: '/store',
          title: 'FORM & FIELD — Architectural Goods',
          offsetSec: 0,
          clicks: [
            { offsetSec: 14, x: 195, y: 940, element_tag: 'a', track_id: 'featured-product-linen-market-tote' },
          ],
        },
        {
          path: '/store/products/linen-market-tote',
          title: 'Linen Market Tote — FORM & FIELD',
          offsetSec: 19,
          clicks: [
            { offsetSec: 36, x: 195, y: 740, element_tag: 'button', track_id: 'add-to-cart' },
          ],
        },
      ],
    },
  ];

  const events: EventDocument[] = [];

  for (const spec of specs) {
    const baseMs = now - spec.hoursAgo * 60 * 60 * 1000;
    for (const step of spec.steps) {
      const pageUrl = `${STORE_BASE}${step.path}`;
      events.push({
        event_id: randomUUID(),
        session_id: spec.id,
        event_type: 'page_view',
        page_url: pageUrl,
        timestamp: new Date(baseMs + step.offsetSec * 1000),
        viewport: spec.viewport,
        document: spec.document,
        metadata: {
          page_title: step.title,
          device: spec.device,
        },
        is_synthetic: true,
      });

      for (const click of step.clicks) {
        events.push({
          event_id: randomUUID(),
          session_id: spec.id,
          event_type: 'click',
          page_url: pageUrl,
          timestamp: new Date(baseMs + click.offsetSec * 1000),
          coordinates: {
            x: click.x,
            y: click.y,
            normalized_x:
              Math.round((click.x / spec.document.width) * 10_000) / 10_000,
            normalized_y:
              Math.round((click.y / spec.document.height) * 10_000) / 10_000,
          },
          viewport: spec.viewport,
          document: spec.document,
          metadata: {
            element_tag: click.element_tag,
            track_id: click.track_id,
            page_title: step.title,
            device: spec.device,
          },
          is_synthetic: true,
        });
      }
    }
  }

  return events;
}

async function run(): Promise<void> {
  const clearOnly = process.argv.includes('--clear');
  await connectDatabase(env.MONGODB_URI);
  await EventModel.createIndexes();

  const deleted = await EventModel.deleteMany({ is_synthetic: true });
  logger.info(
    { deletedCount: deleted.deletedCount },
    'Cleared previous synthetic seed events'
  );

  if (!clearOnly) {
    const syntheticEvents = buildSyntheticEvents();
    await EventModel.insertMany(syntheticEvents);
    logger.info(
      { insertedCount: syntheticEvents.length },
      'Inserted synthetic demo seed events (labeled is_synthetic=true)'
    );
  }

  await disconnectDatabase();
}

run().catch(async (err) => {
  logger.error({ err }, 'Seed script failed');
  await disconnectDatabase();
  process.exit(1);
});

