export type BuilderSlotId =
  | 'cpu'
  | 'motherboard'
  | 'ram'
  | 'gpu'
  | 'ssd'
  | 'cooler'
  | 'psu'
  | 'case';

export interface PrebuiltParts {
  cpu?: string;
  gpu?: string;
  ram?: string;
  ssd?: string;
  psu?: string;
  case?: string;
  motherboard?: string;
  cooler?: string;
}

export interface CatalogItem {
  id: string;
  cat: string;
  subcategory?: string;
  brand: string;
  name: string;
  price: number;
  mrp: number;
  stock: boolean;
  visible: boolean;
  featured?: boolean;
  sortOrder?: number;
  specs: string[];
  tags: string[];
  use?: string;
  parts?: PrebuiltParts;
  description?: string;
  img?: string;
  images?: string[];
  socket?: string;
  ramType?: string;
  type?: string;
  form?: string;
  watt?: number;
  tdp?: number;
  igpu?: boolean;
  sockets?: string[];
  supports?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
  _hay?: string;
}

export interface CategoryMeta {
  id: string;
  label: string;
  group: 'systems' | 'parts' | 'gear' | 'office';
  icon: string;
  kw: string;
}

export interface UseMeta {
  id: 'gaming' | 'editing' | 'trading' | 'office';
  label: string;
  hue: string;
  text: string;
  icon: string;
  blurb: string;
}

export const GROUPS = [
  { id: 'systems', label: 'PCs and laptops' },
  { id: 'parts', label: 'Components' },
  { id: 'gear', label: 'Peripherals' },
  { id: 'office', label: 'Office and security' },
] as const;

export const CATEGORIES: CategoryMeta[] = [
  { id: 'prebuilt', label: 'Prebuilt PCs', group: 'systems', icon: 'tower', kw: 'pc computer desktop' },
  { id: 'laptop', label: 'Laptops', group: 'systems', icon: 'laptop', kw: 'notebook' },
  { id: 'cpu', label: 'Processors', group: 'parts', icon: 'cpu', kw: 'cpu ryzen core intel amd' },
  { id: 'motherboard', label: 'Motherboards', group: 'parts', icon: 'board', kw: 'mobo board' },
  { id: 'ram', label: 'Memory (RAM)', group: 'parts', icon: 'ram', kw: 'ram ddr4 ddr5 memory' },
  { id: 'gpu', label: 'Graphics cards', group: 'parts', icon: 'gpu', kw: 'gpu video geforce radeon rtx nvidia' },
  { id: 'ssd', label: 'SSD and storage', group: 'parts', icon: 'ssd', kw: 'ssd nvme hdd hard disk drive' },
  { id: 'cooler', label: 'CPU coolers', group: 'parts', icon: 'fan', kw: 'cooler fan aio liquid heatsink' },
  { id: 'case', label: 'Cabinets', group: 'parts', icon: 'case', kw: 'case cabinet chassis' },
  { id: 'psu', label: 'Power supplies', group: 'parts', icon: 'psu', kw: 'psu smps power supply' },
  { id: 'monitor', label: 'Monitors', group: 'gear', icon: 'monitor', kw: 'display screen' },
  { id: 'keyboard', label: 'Keyboards', group: 'gear', icon: 'keyboard', kw: 'keyboard mechanical' },
  { id: 'mouse', label: 'Mice', group: 'gear', icon: 'mouse', kw: 'mouse' },
  { id: 'headset', label: 'Headsets', group: 'gear', icon: 'headset', kw: 'headphone headphones' },
  { id: 'speaker', label: 'Speakers', group: 'gear', icon: 'speaker', kw: 'speaker soundbar audio' },
  { id: 'gamepad', label: 'Controllers', group: 'gear', icon: 'gamepad', kw: 'gamepad joystick' },
  { id: 'ups', label: 'UPS', group: 'office', icon: 'ups', kw: 'ups battery backup inverter' },
  { id: 'printer', label: 'Printers', group: 'office', icon: 'printer', kw: 'printer inkjet laser' },
  { id: 'cctv', label: 'CCTV cameras', group: 'office', icon: 'cctv', kw: 'camera security surveillance' },
];

export const USES: UseMeta[] = [
  { id: 'gaming', label: 'Gaming', hue: '#8b3dff', text: '#ffffff', icon: 'gamepad', blurb: 'High frame rates in Valorant, GTA V and Cyberpunk.' },
  { id: 'editing', label: 'Video Editing', hue: '#ff7a1a', text: '#1a0f00', icon: 'film', blurb: 'Smooth timelines in Premiere Pro, DaVinci Resolve and After Effects.' },
  { id: 'trading', label: 'Trading', hue: '#16a765', text: '#02180d', icon: 'chart', blurb: 'Many monitors, fast charts and no lag when the market moves.' },
  { id: 'office', label: 'Office & Education', hue: '#2760f0', text: '#ffffff', icon: 'briefcase', blurb: 'Tally, billing, online classes, coding and family use.' },
];

export const BUILDER_SLOTS: { id: BuilderSlotId; label: string }[] = [
  { id: 'cpu', label: 'CPU' },
  { id: 'motherboard', label: 'Motherboard' },
  { id: 'ram', label: 'RAM' },
  { id: 'gpu', label: 'GPU' },
  { id: 'ssd', label: 'SSD' },
  { id: 'cooler', label: 'Cooler' },
  { id: 'psu', label: 'PSU' },
  { id: 'case', label: 'Case' },
];

export const BUILDER_SLOT_IDS: BuilderSlotId[] = BUILDER_SLOTS.map((s) => s.id);

export const AVAILABLE_TAGS = ['best', 'hot', 'new', 'rgb'] as const;

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  parentId: string;
  order: number;
  visible: boolean;
  icon?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const BUILTIN_OTHER_SLUG = 'other';

export const BUILTIN_OTHER_CATEGORY: CategoryItem = {
  id: BUILTIN_OTHER_SLUG,
  name: 'Other',
  slug: BUILTIN_OTHER_SLUG,
  parentId: '',
  order: CATEGORIES.length,
  visible: true,
  icon: 'box',
};

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  ...CATEGORIES.map((c, idx) => ({
    id: c.id,
    name: c.label,
    slug: c.id,
    parentId: '',
    order: idx,
    visible: true,
    icon: c.icon,
  })),
  BUILTIN_OTHER_CATEGORY,
];

export const CAT_BY_ID: Record<string, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
);

export const USE_BY_ID: Record<string, UseMeta> = Object.fromEntries(
  USES.map((u) => [u.id, u])
);

export function isBuilderSlotCategory(cat: string): cat is BuilderSlotId {
  return (BUILDER_SLOT_IDS as string[]).includes(cat);
}

export function calcDiscountPct(price: number, mrp: number): number {
  return mrp > price && mrp > 0 ? Math.round((1 - price / mrp) * 100) : 0;
}

export function calcEmi(amount: number, months = 12, annualPct = 0): number {
  if (!months || months <= 0) return amount;
  if (!annualPct) return amount / months;
  const r = annualPct / 12 / 100;
  const f = Math.pow(1 + r, months);
  return (amount * r * f) / (f - 1);
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function buildCatalogSearchText(p: CatalogItem): string {
  const cat = CAT_BY_ID[p.cat];
  const use = p.use && USE_BY_ID[p.use] ? USE_BY_ID[p.use].label : '';
  const parts = p.parts
    ? Object.keys(p.parts)
        .map((k) => (p.parts as Record<string, string>)[k])
        .filter(Boolean)
        .join(' ')
    : '';
  return [
    p.name,
    p.brand,
    cat ? cat.label : p.cat,
    cat ? cat.kw : '',
    p.subcategory || '',
    use,
    (p.specs || []).join(' '),
    parts,
    p.description || '',
  ]
    .join(' ')
    .toLowerCase();
}

export function normalizeCatalogItem(raw: Partial<CatalogItem>): CatalogItem {
  const images = Array.isArray(raw.images)
    ? raw.images.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 12)
    : [];
  const primaryImg = String(raw.img || '').trim() || images[0] || '';
  const price = Number(raw.price) || 0;
  const mrp = Number(raw.mrp) || price;

  const item: CatalogItem = {
    id: String(raw.id || '').trim(),
    cat: String(raw.cat || 'prebuilt').trim(),
    brand: String(raw.brand || '').trim(),
    name: String(raw.name || '').trim(),
    price,
    mrp,
    stock: raw.stock !== false,
    visible: raw.visible !== false,
    featured: Boolean(raw.featured),
    sortOrder: typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder) ? raw.sortOrder : 0,
    specs: Array.isArray(raw.specs)
      ? raw.specs.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 30)
      : [],
    tags: Array.isArray(raw.tags)
      ? raw.tags.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 12)
      : [],
  };

  if (raw.subcategory) item.subcategory = String(raw.subcategory).trim();
  if (raw.use) item.use = String(raw.use).trim();
  if (raw.description) item.description = String(raw.description).trim();
  if (primaryImg) item.img = primaryImg;
  if (images.length) item.images = images;
  if (raw.parts && typeof raw.parts === 'object') {
    const cleanParts: PrebuiltParts = {};
    for (const k of ['cpu', 'gpu', 'ram', 'ssd', 'psu', 'case', 'motherboard', 'cooler'] as const) {
      const val = (raw.parts as Record<string, unknown>)[k];
      if (typeof val === 'string' && val.trim()) {
        cleanParts[k] = val.trim().slice(0, 200);
      }
    }
    if (Object.keys(cleanParts).length) item.parts = cleanParts;
  }

  if (raw.socket) item.socket = String(raw.socket).trim();
  if (raw.ramType) item.ramType = String(raw.ramType).trim();
  if (raw.type) item.type = String(raw.type).trim();
  if (raw.form) item.form = String(raw.form).trim();
  if (typeof raw.watt === 'number' && Number.isFinite(raw.watt)) item.watt = raw.watt;
  if (typeof raw.tdp === 'number' && Number.isFinite(raw.tdp)) item.tdp = raw.tdp;
  if (typeof raw.igpu === 'boolean') item.igpu = raw.igpu;
  if (Array.isArray(raw.sockets)) {
    item.sockets = raw.sockets.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 20);
  }
  if (Array.isArray(raw.supports)) {
    item.supports = raw.supports.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 20);
  }
  if (raw.createdAt !== undefined) item.createdAt = raw.createdAt;
  if (raw.updatedAt !== undefined) item.updatedAt = raw.updatedAt;

  item._hay = buildCatalogSearchText(item);
  return item;
}

/**
 * Merge remote Firestore collections for storefront reads, keeping only visible items
 * and falling back to bundled sample data if Firestore has zero items total.
 */
export function mergeCatalogForStorefront(
  remoteProducts: CatalogItem[],
  remoteBuilderParts: CatalogItem[],
  fallbackItems: CatalogItem[]
): {
  products: CatalogItem[];
  builderParts: CatalogItem[];
  usedFallback: boolean;
} {
  const totalRemoteCount = remoteProducts.length + remoteBuilderParts.length;
  if (totalRemoteCount === 0) {
    const normalizedFallback = fallbackItems.map((item) => normalizeCatalogItem(item));
    return {
      products: normalizedFallback.filter((i) => i.visible !== false),
      builderParts: normalizedFallback.filter((i) => i.visible !== false && isBuilderSlotCategory(i.cat)),
      usedFallback: true,
    };
  }

  const visibleProducts = remoteProducts
    .map((i) => normalizeCatalogItem(i))
    .filter((i) => i.visible !== false);
  const visibleParts = remoteBuilderParts
    .map((i) => normalizeCatalogItem(i))
    .filter((i) => i.visible !== false);

  const byId = new Map<string, CatalogItem>();
  visibleProducts.forEach((p) => byId.set(p.id, p));
  visibleParts.forEach((part) => {
    if (!byId.has(part.id)) byId.set(part.id, part);
  });

  const sortCatalog = (a: CatalogItem, b: CatalogItem) => {
    const sa = typeof a.sortOrder === 'number' ? a.sortOrder : 0;
    const sb = typeof b.sortOrder === 'number' ? b.sortOrder : 0;
    if (sa !== sb) return sa - sb;
    return 0;
  };

  const mergedProducts = Array.from(byId.values()).sort(sortCatalog);
  const mergedBuilder = (visibleParts.length ? visibleParts : mergedProducts.filter((i) => isBuilderSlotCategory(i.cat))).sort(
    sortCatalog
  );

  return {
    products: mergedProducts,
    builderParts: mergedBuilder,
    usedFallback: false,
  };
}

export interface CompatOptionPools {
  sockets: string[];
  ramTypes: string[];
  forms: string[];
  tdps: number[];
  watts: number[];
}

export function extractExistingCompatOptions(parts: CatalogItem[]): CompatOptionPools {
  const sockets = new Set<string>(['AM4', 'AM5', 'LGA1700', 'LGA1851']);
  const ramTypes = new Set<string>(['DDR4', 'DDR5']);
  const forms = new Set<string>(['ATX', 'mATX', 'ITX']);
  const tdps = new Set<number>();
  const watts = new Set<number>();

  parts.forEach((p) => {
    if (p.socket) sockets.add(p.socket);
    if (Array.isArray(p.sockets)) p.sockets.forEach((s) => s && sockets.add(s));
    if (p.ramType) ramTypes.add(p.ramType);
    if (p.type) ramTypes.add(p.type);
    if (p.form) forms.add(p.form);
    if (Array.isArray(p.supports)) p.supports.forEach((f) => f && forms.add(f));
    if (typeof p.tdp === 'number' && p.tdp > 0) tdps.add(p.tdp);
    if (typeof p.watt === 'number' && p.watt > 0) watts.add(p.watt);
  });

  return {
    sockets: Array.from(sockets).sort(),
    ramTypes: Array.from(ramTypes).sort(),
    forms: Array.from(forms).sort(),
    tdps: Array.from(tdps).sort((a, b) => a - b),
    watts: Array.from(watts).sort((a, b) => a - b),
  };
}

export function slugifyCategorySlug(name: string): string {
  const clean = String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return clean || 'category';
}

export function buildCategoryId(slug: string, parentId = ''): string {
  const cleanSlug = slugifyCategorySlug(slug);
  const cleanParent = String(parentId || '').trim().toLowerCase();
  return cleanParent ? `${cleanParent}-${cleanSlug}` : cleanSlug;
}

export function normalizeCategoryItem(raw: Partial<CategoryItem>, index = 0): CategoryItem {
  const rawSlug = String(raw.slug || '').trim().toLowerCase();
  const rawParent = String(raw.parentId || '').trim().toLowerCase();
  const isBuiltinOther = String(raw.id || '').trim().toLowerCase() === BUILTIN_OTHER_SLUG || (rawSlug === BUILTIN_OTHER_SLUG && !rawParent);

  if (isBuiltinOther) {
    return {
      id: BUILTIN_OTHER_SLUG,
      name: String(raw.name || '').trim().slice(0, 60) || 'Other',
      slug: BUILTIN_OTHER_SLUG,
      parentId: '',
      order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? Math.round(raw.order) : CATEGORIES.length,
      visible: true,
      icon: String(raw.icon || 'box').trim().slice(0, 40) || 'box',
      ...(raw.createdAt !== undefined ? { createdAt: raw.createdAt } : {}),
      ...(raw.updatedAt !== undefined ? { updatedAt: raw.updatedAt } : {}),
    };
  }

  const name = String(raw.name || '').trim().slice(0, 60);
  const slug = /^[a-z0-9-]{1,60}$/.test(rawSlug) ? rawSlug : slugifyCategorySlug(name || String(raw.id || ''));
  const parentId = /^[a-z0-9-]{1,60}$/.test(rawParent) ? rawParent : '';
  const id = parentId ? `${parentId}-${slug}` : slug;

  return {
    id,
    name: name || slug,
    slug,
    parentId,
    order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? Math.round(raw.order) : index,
    visible: raw.visible !== false,
    icon: String(raw.icon || (parentId ? '' : CAT_BY_ID[slug]?.icon || 'tag')).trim().slice(0, 40),
    ...(raw.createdAt !== undefined ? { createdAt: raw.createdAt } : {}),
    ...(raw.updatedAt !== undefined ? { updatedAt: raw.updatedAt } : {}),
  };
}

export function validateCategoryItem(
  item: Partial<CategoryItem>,
  existingCategories: CategoryItem[] = [],
  isNew = true
): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = String(item.name || '').trim();
  if (!name) {
    errors.name = 'Category name is required.';
  } else if (name.length > 60) {
    errors.name = 'Name must be 60 characters or less.';
  }

  const slug = String(item.slug || '').trim();
  if (!slug || !/^[a-z0-9-]{1,60}$/.test(slug)) {
    errors.slug = 'Slug may only contain lowercase letters, numbers, and hyphens (1-60 chars).';
  }

  const parentId = String(item.parentId || '').trim();
  if (parentId && !/^[a-z0-9-]{1,60}$/.test(parentId)) {
    errors.parentId = 'Invalid parent category.';
  } else if (parentId && existingCategories.length > 0) {
    const parent = existingCategories.find((c) => c.id === parentId);
    if (!parent) {
      errors.parentId = 'Selected parent category does not exist.';
    } else if (parent.parentId) {
      errors.parentId = 'Categories support two levels only (top-level and subcategory).';
    }
  }

  const resolvedId = parentId ? `${parentId}-${slug}` : slug;
  if (resolvedId === BUILTIN_OTHER_SLUG && item.visible === false) {
    errors.visible = 'Built-in "Other" category cannot be hidden.';
  }

  if (item.icon && String(item.icon).trim().length > 40) {
    errors.icon = 'Icon must be 40 characters or less.';
  }

  const ord = Number(item.order ?? 0);
  if (!Number.isFinite(ord) || ord < -1000 || ord > 100000) {
    errors.order = 'Order must be a valid number.';
  }

  if (isNew && resolvedId && existingCategories.some((c) => c.id === resolvedId)) {
    errors.slug = `A category or subcategory with slug "${slug}" already exists here.`;
  }

  if (
    name &&
    existingCategories.some(
      (c) =>
        c.id !== resolvedId &&
        c.parentId === parentId &&
        c.name.trim().toLowerCase() === name.toLowerCase()
    )
  ) {
    errors.name = `Another item named "${name}" already exists at this level.`;
  }

  return errors;
}

export function prepareCategoryPayload(raw: Partial<CategoryItem>): Record<string, unknown> {
  const n = normalizeCategoryItem(raw, 0);
  const out: Record<string, unknown> = {
    id: n.id,
    name: n.name.slice(0, 60),
    slug: n.slug.slice(0, 60),
    parentId: n.parentId.slice(0, 60),
    order: Math.max(-1000, Math.min(100000, Math.round(n.order))),
    visible: n.id === BUILTIN_OTHER_SLUG ? true : Boolean(n.visible),
  };
  if (n.icon) {
    out.icon = n.icon.slice(0, 40);
  }
  return out;
}

export function parseCommaSeparatedNames(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(raw || '').split(',')) {
    const trimmed = part.trim().slice(0, 60);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export function planBatchSubcategories(
  parentCategory: CategoryItem,
  rawNamesInput: string,
  existingCategories: CategoryItem[]
): {
  toCreate: CategoryItem[];
  skippedDuplicates: string[];
} {
  const names = parseCommaSeparatedNames(rawNamesInput);
  const existingSiblings = existingCategories.filter((c) => c.parentId === parentCategory.id);
  const usedIds = new Set(existingCategories.map((c) => c.id));
  const usedNames = new Set(existingSiblings.map((c) => c.name.trim().toLowerCase()));
  let nextOrder =
    existingSiblings.reduce((max, s) => Math.max(max, s.order), -1) + 1;

  const toCreate: CategoryItem[] = [];
  const skippedDuplicates: string[] = [];

  for (const name of names) {
    const ownSlug = slugifyCategorySlug(name);
    const fullId = buildCategoryId(ownSlug, parentCategory.id);
    const lowerName = name.toLowerCase();
    if (usedNames.has(lowerName) || usedIds.has(fullId)) {
      skippedDuplicates.push(name);
      continue;
    }
    usedNames.add(lowerName);
    usedIds.add(fullId);
    toCreate.push({
      id: fullId,
      name,
      slug: ownSlug,
      parentId: parentCategory.id,
      order: nextOrder++,
      visible: true,
      icon: '',
    });
  }

  return { toCreate, skippedDuplicates };
}

export function ensureBuiltinOtherCategory(list: CategoryItem[]): CategoryItem[] {
  const normalized = list.map((c, idx) => normalizeCategoryItem(c, idx));
  const hasOther = normalized.some((c) => c.id === BUILTIN_OTHER_SLUG);
  if (!hasOther) {
    const maxTopOrder = normalized
      .filter((c) => !c.parentId)
      .reduce((max, c) => Math.max(max, c.order), -1);
    normalized.push({
      ...BUILTIN_OTHER_CATEGORY,
      order: maxTopOrder + 1,
    });
  }
  return normalized.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function mergeCategoriesForStorefront(
  remoteCategories: CategoryItem[],
  fallbackCategories: CategoryItem[] = DEFAULT_CATEGORIES
): { categories: CategoryItem[]; usedFallback: boolean } {
  if (!Array.isArray(remoteCategories) || remoteCategories.length === 0) {
    return {
      categories: ensureBuiltinOtherCategory(fallbackCategories),
      usedFallback: true,
    };
  }
  return {
    categories: ensureBuiltinOtherCategory(remoteCategories),
    usedFallback: false,
  };
}

export function getTopLevelCategories(
  all: CategoryItem[],
  visibleOnly = false
): CategoryItem[] {
  return all
    .filter((c) => !c.parentId && (!visibleOnly || c.visible !== false || c.id === BUILTIN_OTHER_SLUG))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function getSubcategoriesForParent(
  all: CategoryItem[],
  parentId: string,
  visibleOnly = false
): CategoryItem[] {
  const pid = String(parentId || '').trim().toLowerCase();
  if (!pid) return [];
  return all
    .filter((c) => c.parentId === pid && (!visibleOnly || c.visible !== false))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function resolveProductCategorySlug(
  catSlug: string,
  allCategories: CategoryItem[]
): string {
  const clean = String(catSlug || '').trim();
  if (!clean) return BUILTIN_OTHER_SLUG;
  const topExists = allCategories.some((c) => !c.parentId && c.id === clean);
  return topExists ? clean : BUILTIN_OTHER_SLUG;
}

export function titleCaseFromSlug(slug: string): string {
  return String(slug || '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 60) || 'Category';
}

export function extractMissingCategoriesFromProducts(
  products: CatalogItem[],
  existingCategories: CategoryItem[]
): CategoryItem[] {
  const normalizedExisting = ensureBuiltinOtherCategory(existingCategories);
  const existingIds = new Set(normalizedExisting.filter((c) => !c.parentId).map((c) => c.id));
  let nextOrder =
    normalizedExisting
      .filter((c) => !c.parentId && c.id !== BUILTIN_OTHER_SLUG)
      .reduce((max, c) => Math.max(max, c.order), -1) + 1;

  const created: CategoryItem[] = [];
  for (const item of products) {
    const rawCat = String(item?.cat || '').trim().toLowerCase();
    if (!rawCat) continue;
    const slug = slugifyCategorySlug(rawCat);
    if (existingIds.has(slug)) continue;
    existingIds.add(slug);
    const knownMeta = CAT_BY_ID[slug];
    created.push({
      id: slug,
      name: (knownMeta ? knownMeta.label : titleCaseFromSlug(slug)).slice(0, 60),
      slug,
      parentId: '',
      order: nextOrder++,
      visible: true,
      icon: knownMeta ? knownMeta.icon : 'tag',
    });
  }
  return created;
}

export function chunkArray<T>(items: T[], size = 400): T[][] {
  const limit = Math.max(1, Math.min(500, size));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += limit) {
    chunks.push(items.slice(i, i + limit));
  }
  return chunks;
}

export function slugifyId(text: string, prefix = 'item'): string {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${clean || 'entry'}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function validateCatalogItem(
  item: Partial<CatalogItem>,
  mode: 'products' | 'builderParts',
  validCategorySlugs?: Set<string>
): Record<string, string> {
  const errors: Record<string, string> = {};
  const id = String(item.id || '').trim();
  if (!id) {
    errors.id = 'ID is required.';
  } else if (id.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    errors.id = 'ID may only contain letters, numbers, "-" and "_" (max 128 chars).';
  }

  const name = String(item.name || '').trim();
  if (!name) errors.name = 'Name is required.';
  else if (name.length > 240) errors.name = 'Name must be 240 characters or less.';

  const brand = String(item.brand || '').trim();
  if (!brand) errors.brand = 'Brand is required.';
  else if (brand.length > 120) errors.brand = 'Brand must be 120 characters or less.';

  const cat = String(item.cat || '').trim();
  const isKnownCat = validCategorySlugs
    ? validCategorySlugs.has(cat) || cat === BUILTIN_OTHER_SLUG
    : Boolean(CAT_BY_ID[cat] || cat === BUILTIN_OTHER_SLUG);
  if (!cat) {
    errors.cat = 'Category is required.';
  } else if (cat.length > 60) {
    errors.cat = 'Category slug must be 60 characters or less.';
  } else if (mode === 'builderParts' && !isBuilderSlotCategory(cat)) {
    errors.cat = 'Builder part category must be one of cpu, motherboard, ram, gpu, ssd, cooler, psu, case.';
  } else if (!isKnownCat) {
    errors.cat = `Unknown category "${cat}".`;
  }

  if (item.subcategory && String(item.subcategory).trim().length > 60) {
    errors.subcategory = 'Subcategory must be 60 characters or less.';
  }

  const price = Number(item.price);
  if (!Number.isFinite(price) || price < 0 || price > 10000000) {
    errors.price = 'Price must be between 0 and 1,00,00,000.';
  }

  const mrp = Number(item.mrp);
  if (!Number.isFinite(mrp) || mrp < 0 || mrp > 10000000) {
    errors.mrp = 'Old price (MRP) must be between 0 and 1,00,00,000.';
  }

  if (item.description && String(item.description).length >= 2000) {
    errors.description = 'Description must be under 2,000 characters.';
  }
  if (item.img && String(item.img).length >= 2000) {
    errors.img = 'Image URL must be under 2,000 characters.';
  }

  if (mode === 'builderParts' || isBuilderSlotCategory(cat)) {
    if (cat === 'cpu') {
      if (!String(item.socket || '').trim()) errors.socket = 'CPU socket is required.';
      if (typeof item.tdp !== 'number' || !Number.isFinite(item.tdp) || item.tdp < 0) {
        errors.tdp = 'Valid TDP (watts) is required.';
      }
    } else if (cat === 'motherboard') {
      if (!String(item.socket || '').trim()) errors.socket = 'Motherboard socket is required.';
      if (!String(item.ramType || '').trim()) errors.ramType = 'Memory type (DDR4/DDR5) is required.';
      if (!String(item.form || '').trim()) errors.form = 'Board size (ATX/mATX/ITX) is required.';
    } else if (cat === 'ram') {
      if (!String(item.type || '').trim()) errors.type = 'Memory type (DDR4/DDR5) is required.';
    } else if (cat === 'gpu') {
      if (typeof item.tdp !== 'number' || !Number.isFinite(item.tdp) || item.tdp < 0) {
        errors.tdp = 'GPU power draw (TDP) is required.';
      }
    } else if (cat === 'psu') {
      if (typeof item.watt !== 'number' || !Number.isFinite(item.watt) || item.watt <= 0) {
        errors.watt = 'PSU wattage is required.';
      }
    } else if (cat === 'cooler') {
      if (!Array.isArray(item.sockets) || !item.sockets.length) {
        errors.sockets = 'Select at least one supported socket.';
      }
    } else if (cat === 'case') {
      if (!Array.isArray(item.supports) || !item.supports.length) {
        errors.supports = 'Select at least one supported board size.';
      }
    }
  }

  return errors;
}

/**
 * Strip non-Firestore fields (_hay, undefined) and strictly enforce field whitelist + size bounds.
 */
export function prepareFirestorePayload(
  raw: Partial<CatalogItem>,
  mode: 'products' | 'builderParts'
): Record<string, unknown> {
  const n = normalizeCatalogItem(raw);
  const out: Record<string, unknown> = {
    id: n.id,
    cat: n.cat.slice(0, 60),
    brand: n.brand.slice(0, 120),
    name: n.name.slice(0, 240),
    price: Math.min(10000000, Math.max(0, Math.round(n.price))),
    mrp: Math.min(10000000, Math.max(0, Math.round(n.mrp))),
    stock: Boolean(n.stock),
    visible: Boolean(n.visible),
    featured: Boolean(n.featured),
    sortOrder: typeof n.sortOrder === 'number' && Number.isFinite(n.sortOrder) ? n.sortOrder : 0,
    specs: n.specs.map((s) => s.slice(0, 500)).slice(0, 30),
    tags: n.tags.map((s) => s.slice(0, 40)).slice(0, 12),
  };

  if (n.subcategory) out.subcategory = n.subcategory.slice(0, 60);
  if (n.description) out.description = n.description.slice(0, 1999);
  if (n.img) out.img = n.img.slice(0, 1999);
  if (n.images && n.images.length) out.images = n.images.map((u) => u.slice(0, 1999)).slice(0, 12);

  if (mode === 'products') {
    if (n.use) out.use = n.use.slice(0, 40);
    if (n.parts && Object.keys(n.parts).length) out.parts = n.parts;
  }

  if (n.socket) out.socket = n.socket.slice(0, 40);
  if (n.ramType) out.ramType = n.ramType.slice(0, 40);
  if (n.type) out.type = n.type.slice(0, 40);
  if (n.form) out.form = n.form.slice(0, 40);
  if (typeof n.watt === 'number') out.watt = Math.min(5000, Math.max(0, n.watt));
  if (typeof n.tdp === 'number') out.tdp = Math.min(2000, Math.max(0, n.tdp));
  if (typeof n.igpu === 'boolean') out.igpu = n.igpu;
  if (n.sockets && n.sockets.length) out.sockets = n.sockets.slice(0, 20);
  if (n.supports && n.supports.length) out.supports = n.supports.slice(0, 20);

  return out;
}
