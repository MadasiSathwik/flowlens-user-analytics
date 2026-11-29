export type ProductCategory = 'Ceramics' | 'Desk & Carry' | 'Lighting' | 'Textiles';

export interface StoreProduct {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  price: number;
  image: string;
  dimensions: string;
  material: string;
  shortDescription: string;
  description: string;
  featured: boolean;
}

export const STORE_CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Ceramics',
  'Desk & Carry',
  'Lighting',
  'Textiles',
];

export const STORE_PRODUCTS: StoreProduct[] = [
  {
    id: 'ff-01',
    slug: 'ridge-ceramic-pour-over',
    name: 'Ridge Ceramic Pour-Over',
    category: 'Ceramics',
    price: 58,
    image: '/images/products/ceramic-pour-over.jpg',
    dimensions: '11.5 × 11.5 × 21 cm',
    material: 'Wheel-thrown matte stoneware',
    shortDescription: 'Vertical thermal flutes for steady extraction.',
    description:
      'Wheel-thrown in small batches from warm sand stoneware with an unglazed exterior grip and glazed interior. Designed for balanced brew temperature and clean pouring.',
    featured: true,
  },
  {
    id: 'ff-02',
    slug: 'brushed-brass-desk-tray',
    name: 'Brushed Brass Desk Tray',
    category: 'Desk & Carry',
    price: 44,
    image: '/images/products/brass-desk-tray.jpg',
    dimensions: '22 × 9.5 × 1.4 cm',
    material: 'Solid unlacquered brushed brass',
    shortDescription: 'Milled catchall tray for daily desk tools.',
    description:
      'CNC-milled from a solid brass plate with softly chamfered edges and a subtle satin grain that develops an honest patina over years of daily desk use.',
    featured: true,
  },
  {
    id: 'ff-03',
    slug: 'architectural-task-lamp',
    name: 'Architectural Task Lamp',
    category: 'Lighting',
    price: 145,
    image: '/images/products/task-lamp.jpg',
    dimensions: '16 × 24 × 38 cm',
    material: 'Powder-coated spun aluminum',
    shortDescription: 'Focused warm-2700K directional studio beam.',
    description:
      'Weighted cylinder base paired with an articulated spun-aluminum shade. Casts glare-free directional light across workbenches and reading tables.',
    featured: true,
  },
  {
    id: 'ff-04',
    slug: 'linen-market-tote',
    name: 'Linen Market Tote',
    category: 'Textiles',
    price: 65,
    image: '/images/products/linen-tote.jpg',
    dimensions: '42 × 38 × 14 cm',
    material: '420gsm Belgian flax linen',
    shortDescription: 'Wide-strap unstructured carryall with inner pocket.',
    description:
      'Woven from heavy unbleached Belgian flax with reinforced herringbone webbing handles and a gusseted base built for books, groceries, or studio gear.',
    featured: true,
  },
  {
    id: 'ff-05',
    slug: 'matte-stoneware-mug-set',
    name: 'Matte Stoneware Mug Set',
    category: 'Ceramics',
    price: 48,
    image: '/images/products/stoneware-mugs.jpg',
    dimensions: '8.5 × 8.5 × 9 cm (Set of 2)',
    material: 'Charcoal reduction-fired clay',
    shortDescription: 'Stackable twin mugs with raw foot ring.',
    description:
      'Reduction-fired charcoal stoneware mugs shaped to stack neatly on open shelving. Satin glaze interior cleans effortlessly while retaining heat.',
    featured: false,
  },
  {
    id: 'ff-06',
    slug: 'leather-field-folio',
    name: 'Vegetable-Tanned Leather Folio',
    category: 'Desk & Carry',
    price: 92,
    image: '/images/products/leather-folio.jpg',
    dimensions: '23 × 17 × 2 cm',
    material: 'Full-grain Italian saddle leather',
    shortDescription: 'A5 field notebook cover with solid brass snap.',
    description:
      'Cut from full-grain vegetable-tanned saddle leather with hand-burnished edges, a gusseted card sleeve, and an integrated pen loop.',
    featured: false,
  },
  {
    id: 'ff-07',
    slug: 'woven-merino-throw',
    name: 'Woven Merino Throw',
    category: 'Textiles',
    price: 128,
    image: '/images/products/merino-throw.jpg',
    dimensions: '140 × 195 cm',
    material: '100% Australian extrafine merino',
    shortDescription: 'Heavyweight olive and ecru herringbone weave.',
    description:
      'Loomed on vintage shuttle looms in a dense architectural herringbone pattern with knotted selvedge fringe for living rooms and quiet studios.',
    featured: false,
  },
  {
    id: 'ff-08',
    slug: 'smoked-glass-carafe',
    name: 'Smoked Glass Carafe',
    category: 'Lighting',
    price: 54,
    image: '/images/products/glass-carafe.jpg',
    dimensions: '9.5 × 9.5 × 24 cm',
    material: 'Mouth-blown borosilicate glass & cork',
    shortDescription: 'Bedside and dining vessel with natural cork.',
    description:
      'Mouth-blown smoked amber-grey borosilicate carafe finished with a tapered Portuguese cork stopper for bedside water or table service.',
    featured: false,
  },
];

export function getProductBySlug(slug: string): StoreProduct | undefined {
  return STORE_PRODUCTS.find((product) => product.slug === slug);
}

