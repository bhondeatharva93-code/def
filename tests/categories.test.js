'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const esbuild = require('esbuild');
const React = require('react');
const ReactDOMServer = require('react-dom/server');

const ROOT = path.resolve(__dirname, '..');

function loadTsModule(relPath) {
  const res = esbuild.buildSync({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    external: ['react', 'react-dom', 'firebase/*'],
  });
  const code = res.outputFiles[0].text;
  const mod = new Module(relPath);
  mod.paths = Module._nodeModulePaths(ROOT);
  mod._compile(code, path.join(ROOT, relPath));
  return mod.exports;
}

const catalogHelpers = loadTsModule('src/data/catalogHelpers.ts');
const csvHelpers = loadTsModule('src/data/csvHelpers.ts');

test('category slugification, id construction, and built-in Other invariant work reliably', () => {
  assert.equal(catalogHelpers.slugifyCategorySlug('Gaming Monitors & TVs'), 'gaming-monitors-tvs');
  assert.equal(catalogHelpers.slugifyCategorySlug('ARGB Fans'), 'argb-fans');
  assert.equal(catalogHelpers.buildCategoryId('argb', 'case'), 'case-argb');
  assert.equal(catalogHelpers.buildCategoryId('case', ''), 'case');

  const withoutOther = [{ id: 'case', name: 'Cabinets', slug: 'case', parentId: '', order: 0, visible: true }];
  const withOther = catalogHelpers.ensureBuiltinOtherCategory(withoutOther);
  const other = withOther.find((c) => c.id === 'other');
  assert.ok(other, 'Built-in other category should always be ensured');
  assert.equal(other.visible, true);

  // Hiding Other should be rejected by validation and forced visible on normalization
  const hideErr = catalogHelpers.validateCategoryItem(
    { id: 'other', name: 'Other', slug: 'other', parentId: '', order: 0, visible: false },
    withOther,
    false
  );
  assert.ok(hideErr.visible);
  const normalizedOther = catalogHelpers.normalizeCategoryItem({ id: 'other', visible: false });
  assert.equal(normalizedOther.visible, true);
});

test('batch subcategory creation plans new items and skips case-insensitive duplicates', () => {
  const parent = { id: 'case', name: 'Cabinets', slug: 'case', parentId: '', order: 0, visible: true };
  const existing = [
    parent,
    { id: 'case-rgb', name: 'RGB', slug: 'rgb', parentId: 'case', order: 0, visible: true },
  ];
  const plan = catalogHelpers.planBatchSubcategories(parent, 'ARGB, rgb, Non-RGB, argb', existing);
  assert.deepEqual(
    plan.toCreate.map((s) => ({ id: s.id, name: s.name, slug: s.slug, parentId: s.parentId, order: s.order })),
    [
      { id: 'case-argb', name: 'ARGB', slug: 'argb', parentId: 'case', order: 1 },
      { id: 'case-non-rgb', name: 'Non-RGB', slug: 'non-rgb', parentId: 'case', order: 2 },
    ]
  );
  assert.deepEqual(plan.skippedDuplicates, ['rgb']);
});

test('two-level category hierarchy filtering, product category resolution, and missing category extraction', () => {
  const categories = catalogHelpers.ensureBuiltinOtherCategory([
    { id: 'case', name: 'Cabinets', slug: 'case', parentId: '', order: 0, visible: true },
    { id: 'hidden-cat', name: 'Hidden', slug: 'hidden-cat', parentId: '', order: 1, visible: false },
    { id: 'case-argb', name: 'ARGB', slug: 'argb', parentId: 'case', order: 0, visible: true },
    { id: 'case-secret', name: 'Secret', slug: 'secret', parentId: 'case', order: 1, visible: false },
  ]);

  assert.deepEqual(
    catalogHelpers.getTopLevelCategories(categories, true).map((c) => c.id),
    ['case', 'other']
  );
  assert.deepEqual(
    catalogHelpers.getSubcategoriesForParent(categories, 'case', true).map((c) => c.slug),
    ['argb']
  );

  // Two-level enforcement
  const threeLevelErr = catalogHelpers.validateCategoryItem(
    { name: 'Deep', slug: 'deep', parentId: 'case-argb', order: 0, visible: true },
    categories,
    true
  );
  assert.ok(threeLevelErr.parentId);

  // Missing category resolution
  assert.equal(catalogHelpers.resolveProductCategorySlug('case', categories), 'case');
  assert.equal(catalogHelpers.resolveProductCategorySlug('nonexistent', categories), 'other');

  const extracted = catalogHelpers.extractMissingCategoriesFromProducts(
    [{ cat: 'cables' }, { cat: 'case' }, { cat: 'cables' }],
    categories
  );
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].id, 'cables');
  assert.equal(extracted[0].name, 'Cables');
});

test('validateCatalogItem and CSV preview accept dynamic category slugs', () => {
  const validSlugs = new Set(['prebuilt', 'cables', 'other']);
  const okErr = catalogHelpers.validateCatalogItem(
    { id: 'cable-1', cat: 'cables', subcategory: 'braided', brand: 'CG', name: 'Sleeved Cable', price: 999, mrp: 1299 },
    'products',
    validSlugs
  );
  assert.deepEqual(okErr, {});

  const csv = 'id,cat,subcategory,brand,name,price,mrp\ncable-2,cables,braided,CG,Extension Kit,1499,1999';
  const preview = csvHelpers.previewCsvImport(csv, 'products', new Set(), validSlugs);
  assert.equal(preview.errors.length, 0);
  assert.equal(preview.createCount, 1);
  assert.equal(preview.validRows[0].item.cat, 'cables');
  assert.equal(preview.validRows[0].item.subcategory, 'braided');
});

test('chunkArray splits large migration batches safely within Firestore limits', () => {
  const items = Array.from({ length: 850 }, (_, i) => i);
  const chunks = catalogHelpers.chunkArray(items, 400);
  assert.deepEqual(
    chunks.map((c) => c.length),
    [400, 400, 50]
  );
});

test('All TSX components keep every React hook before conditional early returns (prevents React #310)', () => {
  function collectTsx(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...collectTsx(full));
      else if (entry.isFile() && entry.name.endsWith('.tsx')) out.push(full);
    }
    return out;
  }

  const tsxFiles = collectTsx(path.join(ROOT, 'src'));
  assert.ok(tsxFiles.length >= 10, 'Expected admin TSX files to exist');

  for (const file of tsxFiles) {
    const src = fs.readFileSync(file, 'utf8');
    // Check function component top-level early returns such as `if (...) return null;` or `if (...) return (`
    const lines = src.split('\n');
    let braceDepth = 0;
    let inExportComponent = false;
    let componentStartDepth = 0;
    let sawComponentEarlyReturn = false;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const fnMatch = line.match(/^\s*(?:export\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\(/);
      if (fnMatch && braceDepth === 0) {
        inExportComponent = true;
        componentStartDepth = 1;
        sawComponentEarlyReturn = false;
      }

      const opens = (line.match(/\{/g) || []).length;
      const closes = (line.match(/\}/g) || []).length;

      if (inExportComponent) {
        // Detect an early `return null;` or `if (...) return ...;` at component body depth (1)
        const trimmed = line.trim();
        if (
          braceDepth === componentStartDepth &&
          /^if\s*\([^)]*\)\s*(?:\{\s*)?return\b/.test(trimmed)
        ) {
          sawComponentEarlyReturn = true;
        }
        if (
          sawComponentEarlyReturn &&
          /\b(?:React\.)?use(State|Effect|Memo|Callback|Ref|Context|Reducer|Id)\s*(?:<[^>]*>)?\s*\(/.test(trimmed)
        ) {
          assert.fail(
            `${path.relative(ROOT, file)}:${i + 1} calls a React hook after a conditional early return`
          );
        }
      }

      braceDepth += opens - closes;
      if (inExportComponent && braceDepth <= 0) {
        inExportComponent = false;
        sawComponentEarlyReturn = false;
        braceDepth = Math.max(0, braceDepth);
      }
    }
  }
});

test('CatalogItemDrawer and ErrorBoundary render cleanly across open/empty/deleted-category states', () => {
  const { CatalogItemDrawer } = loadTsModule('src/admin/components/CatalogItemDrawer.tsx');
  const { ErrorBoundary } = loadTsModule('src/admin/components/ErrorBoundary.tsx');

  const baseProps = {
    mode: 'products',
    initialItem: {
      id: '',
      cat: 'prebuilt',
      brand: '',
      name: '',
      price: 0,
      mrp: 0,
      stock: true,
      visible: true,
      specs: [],
      tags: [],
    },
    isNew: true,
    compatPools: { sockets: ['AM5'], ramTypes: ['DDR5'], forms: ['ATX'], tdps: [], watts: [] },
    onCloseRequest: () => {},
    onSaved: async () => {},
  };

  // Closed render
  assert.equal(
    ReactDOMServer.renderToStaticMarkup(
      React.createElement(CatalogItemDrawer, { ...baseProps, open: false, categories: [] })
    ),
    ''
  );

  // Open render with empty categories list (falls back cleanly to starter categories + Other)
  const htmlEmptyCats = ReactDOMServer.renderToStaticMarkup(
    React.createElement(CatalogItemDrawer, { ...baseProps, open: true, categories: [] })
  );
  assert.match(htmlEmptyCats, /Add Product/);
  assert.match(htmlEmptyCats, /cg-f-cat/);
  assert.match(htmlEmptyCats, /cg-f-subcat/);

  // Edit render with deleted/missing category + missing subcategory
  const htmlMissingSaved = ReactDOMServer.renderToStaticMarkup(
    React.createElement(CatalogItemDrawer, {
      ...baseProps,
      open: true,
      isNew: false,
      categories: [{ id: 'case', name: 'Cabinets', slug: 'case', parentId: '', order: 0, visible: true }],
      initialItem: {
        ...baseProps.initialItem,
        id: 'legacy-1',
        cat: 'removed-cat',
        subcategory: 'removed-sub',
        name: 'Legacy Item',
        brand: 'CG',
      },
    })
  );
  assert.match(htmlMissingSaved, /removed-cat \(existing\)/);
  assert.match(htmlMissingSaved, /removed-sub \(custom\)/);

  // ErrorBoundary error UI contains Reload button and collapsible Details
  const eb = new ErrorBoundary({ children: null });
  eb.state = {
    error: new Error('Sample boom'),
    componentStack: 'at CatalogItemDrawer\n  at AdminApp',
  };
  const ebHtml = ReactDOMServer.renderToStaticMarkup(eb.render());
  assert.match(ebHtml, /Sample boom/);
  assert.match(ebHtml, /<details[\s>][\s\S]*<summary[^>]*>Details<\/summary>/);
  assert.match(ebHtml, /at CatalogItemDrawer/);
  assert.match(ebHtml, />Reload<\/button>/);
});
