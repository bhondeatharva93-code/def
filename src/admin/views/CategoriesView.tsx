import React, { useMemo, useState } from 'react';
import {
  BUILTIN_OTHER_CATEGORY,
  BUILTIN_OTHER_SLUG,
  CatalogItem,
  CategoryItem,
  DEFAULT_CATEGORIES,
  buildCategoryId,
  ensureBuiltinOtherCategory,
  extractMissingCategoriesFromProducts,
  getSubcategoriesForParent,
  getTopLevelCategories,
  planBatchSubcategories,
  slugifyCategorySlug,
  validateCategoryItem,
} from '../../data/catalogHelpers';
import {
  deleteCategoryWithMigration,
  deleteSubcategoryWithMigration,
  renameCategory,
  reorderCategoriesBatch,
  saveCategoriesBatch,
  saveCategory,
  toggleCategoryVisibility,
} from '../../data/adminApi';
import { ConfirmState } from '../components/ConfirmAndToast';

interface CategoriesViewProps {
  categories: CategoryItem[];
  products: CatalogItem[];
  builderParts: CatalogItem[];
  loading: boolean;
  error?: string;
  addTrigger: number;
  onRefresh: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

const BUILTIN_ICON_NAMES = [
  'tag',
  'tower',
  'laptop',
  'cpu',
  'board',
  'ram',
  'gpu',
  'ssd',
  'fan',
  'case',
  'psu',
  'monitor',
  'keyboard',
  'mouse',
  'headset',
  'speaker',
  'gamepad',
  'ups',
  'printer',
  'cctv',
  'box',
];

function isEmojiLikeIcon(val: string): boolean {
  const s = String(val || '').trim();
  if (!s) return false;
  return !/^[a-z0-9-]+$/i.test(s);
}

export function CategoriesView({
  categories,
  products,
  builderParts,
  loading,
  error,
  addTrigger,
  onRefresh,
  onAskConfirm,
  onToast,
}: CategoriesViewProps) {
  const hasRemoteCategories = categories.length > 0;
  const effectiveCategories = useMemo(
    () => ensureBuiltinOtherCategory(hasRemoteCategories ? categories : DEFAULT_CATEGORIES),
    [categories, hasRemoteCategories]
  );

  const topCategories = useMemo(
    () => getTopLevelCategories(effectiveCategories, false),
    [effectiveCategories]
  );

  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Add Top-level Category modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('tag');
  const [newVisible, setNewVisible] = useState(true);
  const [addError, setAddError] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);

  // Add Subcategory modal (supports single or comma-separated)
  const [subModalParent, setSubModalParent] = useState<CategoryItem | null>(null);
  const [subNamesInput, setSubNamesInput] = useState('');
  const [subError, setSubError] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  // Rename modal (top-level or subcategory — slug locked)
  const [renameTarget, setRenameTarget] = useState<CategoryItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [savingRename, setSavingRename] = useState(false);

  // Delete Top-level Category + migration modal
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [migrateDest, setMigrateDest] = useState(BUILTIN_OTHER_SLUG);
  const [deletingCat, setDeletingCat] = useState(false);

  // Respond to topbar "+ Add category" trigger
  React.useEffect(() => {
    if (addTrigger > 0) {
      setNewName('');
      setNewIcon('tag');
      setNewVisible(true);
      setAddError('');
      setAddOpen(true);
    }
  }, [addTrigger]);

  const productCountByCat = useMemo(() => {
    const map: Record<string, number> = {};
    products.forEach((p) => {
      if (p?.cat) map[p.cat] = (map[p.cat] || 0) + 1;
    });
    return map;
  }, [products]);

  const partCountByCat = useMemo(() => {
    const map: Record<string, number> = {};
    builderParts.forEach((p) => {
      if (p?.cat) map[p.cat] = (map[p.cat] || 0) + 1;
    });
    return map;
  }, [builderParts]);

  const countForSubcategory = (parentSlug: string, subSlug: string) => {
    let count = 0;
    products.forEach((p) => {
      if (p?.cat === parentSlug && p?.subcategory === subSlug) count += 1;
    });
    builderParts.forEach((p) => {
      if (p?.cat === parentSlug && p?.subcategory === subSlug) count += 1;
    });
    return count;
  };

  /**
   * Ensure starter categories exist in Firestore before performing update/delete ops
   * when the Firestore categories collection has not been initialized yet.
   */
  const ensureRemoteInitialized = async () => {
    if (hasRemoteCategories) return;
    await saveCategoriesBatch(ensureBuiltinOtherCategory(DEFAULT_CATEGORIES), new Map());
  };

  const handleLoadDefaults = async () => {
    setSeeding(true);
    try {
      const existingMap = new Map(categories.map((c) => [c.id, c]));
      const toSave = ensureBuiltinOtherCategory(DEFAULT_CATEGORIES).filter((c) => !existingMap.has(c.id));
      const res = await saveCategoriesBatch(
        toSave.length ? toSave : ensureBuiltinOtherCategory(DEFAULT_CATEGORIES),
        existingMap
      );
      await onRefresh();
      onToast(`Saved ${res.created + res.updated} categories to Firestore.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to initialize categories.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateFromProducts = async () => {
    setSeeding(true);
    try {
      await ensureRemoteInitialized();
      const baseList = hasRemoteCategories
        ? ensureBuiltinOtherCategory(categories)
        : ensureBuiltinOtherCategory(DEFAULT_CATEGORIES);
      const missing = extractMissingCategoriesFromProducts([...products, ...builderParts], baseList);
      const needsOther = !categories.some((c) => c.id === BUILTIN_OTHER_SLUG) && !hasRemoteCategories;
      const toCreate = needsOther ? [...missing, BUILTIN_OTHER_CATEGORY] : missing;

      if (!missing.length) {
        await onRefresh();
        onToast('All product categories already exist.');
        return;
      }

      const res = await saveCategoriesBatch(toCreate, new Map(categories.map((c) => [c.id, c])));
      await onRefresh();
      onToast(`Created ${res.created} missing ${res.created === 1 ? 'category' : 'categories'} from catalog items.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not scan products for categories.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateTopCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const name = newName.trim();
    const slug = slugifyCategorySlug(name);
    const maxNonOtherOrder = topCategories
      .filter((c) => c.id !== BUILTIN_OTHER_SLUG)
      .reduce((max, c) => Math.max(max, c.order), -1);

    const candidate: CategoryItem = {
      id: slug,
      name,
      slug,
      parentId: '',
      order: maxNonOtherOrder + 1,
      visible: newVisible,
      icon: newIcon.trim() || 'tag',
    };

    const errs = validateCategoryItem(candidate, effectiveCategories, true);
    const firstErr = errs.name || errs.slug || errs.icon || errs.order || '';
    if (firstErr) {
      setAddError(firstErr);
      return;
    }

    setSavingAdd(true);
    try {
      await ensureRemoteInitialized();
      await saveCategory(candidate);
      setAddOpen(false);
      await onRefresh();
      onToast(`Added category "${candidate.name}".`);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Could not create category.');
    } finally {
      setSavingAdd(false);
    }
  };

  const handleCreateSubcategories = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subModalParent) return;
    setSubError('');

    const plan = planBatchSubcategories(subModalParent, subNamesInput, effectiveCategories);
    if (plan.toCreate.length === 0) {
      if (plan.skippedDuplicates.length > 0) {
        setSubError(`Already exists under ${subModalParent.name}: ${plan.skippedDuplicates.join(', ')}`);
      } else {
        setSubError('Enter one or more subcategory names (comma-separated).');
      }
      return;
    }

    setSavingSub(true);
    try {
      await ensureRemoteInitialized();
      const res = await saveCategoriesBatch(plan.toCreate);
      setSubModalParent(null);
      setSubNamesInput('');
      await onRefresh();
      const skipNote = plan.skippedDuplicates.length
        ? ` (skipped existing: ${plan.skippedDuplicates.join(', ')})`
        : '';
      onToast(
        `Added ${res.created} ${res.created === 1 ? 'subcategory' : 'subcategories'} under ${subModalParent.name}${skipNote}.`
      );
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Could not create subcategories.');
    } finally {
      setSavingSub(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    setRenameError('');
    const candidate: CategoryItem = {
      ...renameTarget,
      name: renameValue.trim(),
    };
    const errs = validateCategoryItem(candidate, effectiveCategories, false);
    if (errs.name) {
      setRenameError(errs.name);
      return;
    }

    setSavingRename(true);
    try {
      await ensureRemoteInitialized();
      await renameCategory(renameTarget.id, candidate.name);
      setRenameTarget(null);
      await onRefresh();
      onToast(`Renamed to "${candidate.name}" (slug "${renameTarget.slug}" kept).`);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : 'Could not rename category.');
    } finally {
      setSavingRename(false);
    }
  };

  const handleToggleVisible = async (cat: CategoryItem) => {
    if (cat.id === BUILTIN_OTHER_SLUG) return;
    setBusyId(cat.id);
    try {
      await ensureRemoteInitialized();
      await toggleCategoryVisibility(cat.id, !cat.visible);
      await onRefresh();
      onToast(`"${cat.name}" is now ${!cat.visible ? 'visible' : 'hidden'}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update visibility.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveSibling = async (siblings: CategoryItem[], index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;
    const reordered = [...siblings];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    const updated = reordered.map((c, idx) => ({ ...c, order: idx }));

    setBusyId(moved.id);
    try {
      await ensureRemoteInitialized();
      await reorderCategoriesBatch(updated);
      await onRefresh();
      onToast(`Moved "${moved.name}" ${dir < 0 ? 'up' : 'down'}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to reorder categories.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSubcategory = (parent: CategoryItem, sub: CategoryItem) => {
    const affected = countForSubcategory(parent.id, sub.slug);
    onAskConfirm({
      title: `Delete subcategory "${sub.name}"?`,
      message:
        affected > 0
          ? `${affected} product/part item(s) currently tagged "${sub.name}" will remain in "${parent.name}" with their subcategory cleared. This cannot be undone.`
          : `Remove "${sub.name}" (${sub.id}) from "${parent.name}"?`,
      confirmLabel: 'Delete subcategory',
      danger: true,
      onConfirm: async () => {
        await ensureRemoteInitialized();
        const res = await deleteSubcategoryWithMigration(sub, products, builderParts);
        await onRefresh();
        const totalCleared = res.updatedProducts + res.updatedParts;
        onToast(
          totalCleared > 0
            ? `Deleted "${sub.name}" and cleared subcategory on ${totalCleared} item(s).`
            : `Deleted subcategory "${sub.name}".`
        );
      },
    });
  };

  const handleConfirmDeleteTopCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeletingCat(true);
    try {
      await ensureRemoteInitialized();
      const res = await deleteCategoryWithMigration(
        deleteTarget,
        migrateDest || BUILTIN_OTHER_SLUG,
        effectiveCategories,
        products
      );
      const destName =
        topCategories.find((c) => c.id === migrateDest)?.name || migrateDest || 'Other';
      setDeleteTarget(null);
      await onRefresh();
      onToast(
        `Deleted "${deleteTarget.name}" (${res.deletedSubcategories} subcategories removed, ${res.updatedProducts} products moved to "${destName}").`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete category.', 'error');
    } finally {
      setDeletingCat(false);
    }
  };

  const previewNewSlug = newName.trim() ? slugifyCategorySlug(newName) : '';
  const batchPreview = subModalParent
    ? planBatchSubcategories(subModalParent, subNamesInput, effectiveCategories)
    : { toCreate: [], skippedDuplicates: [] };

  const deleteTargetSubCount = deleteTarget
    ? getSubcategoriesForParent(effectiveCategories, deleteTarget.id, false).length
    : 0;
  const deleteTargetProductCount = deleteTarget ? productCountByCat[deleteTarget.id] || 0 : 0;

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div className="cg-panel" style={{ display: 'grid', gap: '0.875rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cg-btn cg-btn--primary"
              onClick={() => {
                setNewName('');
                setNewIcon('tag');
                setNewVisible(true);
                setAddError('');
                setAddOpen(true);
              }}
            >
              + Add category
            </button>
            <button
              type="button"
              className="cg-btn"
              disabled={seeding || loading}
              onClick={() => void handleCreateFromProducts()}
            >
              {seeding ? 'Working...' : 'Create categories from my products'}
            </button>
            {!hasRemoteCategories && (
              <button
                type="button"
                className="cg-btn"
                disabled={seeding || loading}
                onClick={() => void handleLoadDefaults()}
              >
                Save default categories to Firestore
              </button>
            )}
          </div>
          <span className="cg-field-hint tabular">
            {topCategories.length} categories · {effectiveCategories.length - topCategories.length} subcategories
          </span>
        </div>

        <p className="cg-field-hint">
          Organize shop filters in two levels (Category and Subcategory). Slugs stay locked after creation so existing links keep working. The built-in <strong>Other</strong> category cannot be hidden or deleted.
        </p>

        {!hasRemoteCategories && !loading && (
          <div className="cg-alert-warn" role="status">
            <strong>Starter categories active:</strong> Firestore does not have saved category documents yet, so the store is using the built-in 20 starter categories. Any edit below will initialize them automatically, or click "Save default categories to Firestore".
          </div>
        )}
      </div>

      {error && (
        <div
          className="cg-alert-error cg-alert-error--light"
          role="alert"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span>Could not load categories from Firestore: {error}</span>
          <button type="button" className="cg-btn cg-btn--sm" onClick={() => void onRefresh()}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="cg-empty">
          <div className="cg-boot-spinner" aria-hidden="true" />
          <p>Loading categories from Firestore...</p>
        </div>
      ) : (
        <div className="cg-cat-tree" aria-label="Categories hierarchy">
          {topCategories.map((cat, idx) => {
            const subs = getSubcategoriesForParent(effectiveCategories, cat.id, false);
            const isOther = cat.id === BUILTIN_OTHER_SLUG;
            const prodCount = productCountByCat[cat.id] || 0;
            const partCount = partCountByCat[cat.id] || 0;
            const isBusy = busyId === cat.id;

            return (
              <section key={cat.id} className={`cg-cat-node${!cat.visible ? ' is-hidden-card' : ''}`}>
                <div className="cg-cat-node__head">
                  <div className="cg-cat-node__title">
                    <span className="cg-cat-icon-chip" title={`Icon: ${cat.icon || 'tag'}`}>
                      {isEmojiLikeIcon(cat.icon || '') ? cat.icon : `#${cat.icon || 'tag'}`}
                    </span>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong>{cat.name}</strong>
                        {isOther && <span className="cg-badge cg-badge--gold">Built-in</span>}
                        {!cat.visible && <span className="cg-badge cg-badge--muted">Hidden</span>}
                      </div>
                      <div className="cg-item-sub">
                        <code>?cat={cat.slug}</code>
                        <span>· {prodCount} products</span>
                        {partCount > 0 && <span>· {partCount} builder parts</span>}
                        {subs.length > 0 && <span>· {subs.length} subcategories</span>}
                      </div>
                    </div>
                  </div>

                  <div className="cg-row-actions">
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      disabled={idx === 0 || isBusy}
                      aria-label={`Move ${cat.name} up`}
                      onClick={() => void handleMoveSibling(topCategories, idx, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      disabled={idx === topCategories.length - 1 || isBusy}
                      aria-label={`Move ${cat.name} down`}
                      onClick={() => void handleMoveSibling(topCategories, idx, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      disabled={isOther || isBusy}
                      aria-pressed={cat.visible}
                      onClick={() => void handleToggleVisible(cat)}
                      title={isOther ? 'Other is always visible' : undefined}
                    >
                      {cat.visible ? 'Visible' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm"
                      onClick={() => {
                        setRenameTarget(cat);
                        setRenameValue(cat.name);
                        setRenameError('');
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm cg-btn--primary"
                      onClick={() => {
                        setSubModalParent(cat);
                        setSubNamesInput('');
                        setSubError('');
                      }}
                    >
                      + Subcategory
                    </button>
                    <button
                      type="button"
                      className="cg-btn cg-btn--sm cg-btn--danger"
                      disabled={isOther || isBusy}
                      onClick={() => {
                        setDeleteTarget(cat);
                        setMigrateDest(BUILTIN_OTHER_SLUG);
                      }}
                      title={isOther ? 'Built-in Other category cannot be deleted' : undefined}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {subs.length > 0 && (
                  <div className="cg-cat-subs" aria-label={`${cat.name} subcategories`}>
                    {subs.map((sub, subIdx) => {
                      const subItemCount = countForSubcategory(cat.id, sub.slug);
                      const subBusy = busyId === sub.id;
                      return (
                        <div key={sub.id} className={`cg-cat-sub${!sub.visible ? ' is-hidden-card' : ''}`}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <strong>{sub.name}</strong>
                              {!sub.visible && <span className="cg-badge cg-badge--muted">Hidden</span>}
                            </div>
                            <div className="cg-item-sub">
                              <code>sub={sub.slug}</code>
                              <span>· id: <code>{sub.id}</code></span>
                              <span>· {subItemCount} items</span>
                            </div>
                          </div>

                          <div className="cg-row-actions">
                            <button
                              type="button"
                              className="cg-btn cg-btn--sm"
                              disabled={subIdx === 0 || subBusy}
                              aria-label={`Move ${sub.name} up`}
                              onClick={() => void handleMoveSibling(subs, subIdx, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="cg-btn cg-btn--sm"
                              disabled={subIdx === subs.length - 1 || subBusy}
                              aria-label={`Move ${sub.name} down`}
                              onClick={() => void handleMoveSibling(subs, subIdx, 1)}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="cg-btn cg-btn--sm"
                              disabled={subBusy}
                              aria-pressed={sub.visible}
                              onClick={() => void handleToggleVisible(sub)}
                            >
                              {sub.visible ? 'Visible' : 'Hidden'}
                            </button>
                            <button
                              type="button"
                              className="cg-btn cg-btn--sm"
                              onClick={() => {
                                setRenameTarget(sub);
                                setRenameValue(sub.name);
                                setRenameError('');
                              }}
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              className="cg-btn cg-btn--sm cg-btn--danger"
                              disabled={subBusy}
                              onClick={() => handleDeleteSubcategory(cat, sub)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Add Top-Level Category Modal */}
      {addOpen && (
        <div className="cg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cg-addcat-title">
          <form className="cg-modal cg-modal--sm" onSubmit={(e) => void handleCreateTopCategory(e)}>
            <h2 id="cg-addcat-title">Add Category</h2>
            <div className="cg-field">
              <label htmlFor="cg-ncat-name">Category Name *</label>
              <input
                id="cg-ncat-name"
                type="text"
                maxLength={60}
                className="cg-input"
                placeholder="e.g. Networking & Cables"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />
              {previewNewSlug && (
                <span className="cg-field-hint">
                  Locked URL slug: <code>{previewNewSlug}</code>
                </span>
              )}
            </div>

            <div className="cg-field">
              <label htmlFor="cg-ncat-icon">Icon (emoji or built-in icon name)</label>
              <input
                id="cg-ncat-icon"
                type="text"
                maxLength={40}
                list="cg-icon-presets"
                className="cg-input"
                placeholder="e.g. tag, tower, 🎮"
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
              />
              <datalist id="cg-icon-presets">
                {BUILTIN_ICON_NAMES.map((ico) => (
                  <option key={ico} value={ico} />
                ))}
              </datalist>
            </div>

            <label className="cg-check">
              <input
                type="checkbox"
                checked={newVisible}
                onChange={(e) => setNewVisible(e.target.checked)}
              />
              <span>Visible on public storefront</span>
            </label>

            {addError && <div className="cg-alert-error cg-alert-error--light">{addError}</div>}

            <div className="cg-modal__actions">
              <button
                type="button"
                className="cg-btn"
                disabled={savingAdd}
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="cg-btn cg-btn--primary" disabled={savingAdd}>
                {savingAdd ? 'Creating...' : 'Create Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Subcategory Modal (Single or Comma-Separated Batch) */}
      {subModalParent && (
        <div className="cg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cg-addsub-title">
          <form className="cg-modal cg-modal--sm" onSubmit={(e) => void handleCreateSubcategories(e)}>
            <h2 id="cg-addsub-title">Add Subcategory to "{subModalParent.name}"</h2>
            <p className="cg-field-hint">
              Enter one name or multiple comma-separated names (for example: <code>ARGB, RGB, Non-RGB</code>).
            </p>
            <div className="cg-field">
              <label htmlFor="cg-nsub-names">Subcategory Name(s) *</label>
              <input
                id="cg-nsub-names"
                type="text"
                className="cg-input"
                placeholder="ARGB, RGB, Non-RGB"
                value={subNamesInput}
                onChange={(e) => setSubNamesInput(e.target.value)}
                autoFocus
              />
            </div>

            {batchPreview.toCreate.length > 0 && (
              <div className="cg-field-hint">
                <strong>Will create:</strong>{' '}
                {batchPreview.toCreate
                  .map((s) => `${s.name} (${buildCategoryId(s.slug, subModalParent.id)})`)
                  .join(' · ')}
              </div>
            )}
            {batchPreview.skippedDuplicates.length > 0 && (
              <div className="cg-alert-warn">
                Duplicates under {subModalParent.name} will be skipped: {batchPreview.skippedDuplicates.join(', ')}
              </div>
            )}

            {subError && <div className="cg-alert-error cg-alert-error--light">{subError}</div>}

            <div className="cg-modal__actions">
              <button
                type="button"
                className="cg-btn"
                disabled={savingSub}
                onClick={() => setSubModalParent(null)}
              >
                Cancel
              </button>
              <button type="submit" className="cg-btn cg-btn--primary" disabled={savingSub}>
                {savingSub ? 'Saving...' : 'Add Subcategory'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Category / Subcategory Modal */}
      {renameTarget && (
        <div className="cg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cg-ren-title">
          <form className="cg-modal cg-modal--sm" onSubmit={(e) => void handleRenameSubmit(e)}>
            <h2 id="cg-ren-title">
              Rename {renameTarget.parentId ? 'Subcategory' : 'Category'}
            </h2>
            <div className="cg-field">
              <label htmlFor="cg-ren-name">Display Name *</label>
              <input
                id="cg-ren-name"
                type="text"
                maxLength={60}
                className="cg-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                autoFocus
              />
              <span className="cg-field-hint">
                Locked slug: <code>{renameTarget.slug}</code> (only the display label changes)
              </span>
            </div>

            {renameError && <div className="cg-alert-error cg-alert-error--light">{renameError}</div>}

            <div className="cg-modal__actions">
              <button
                type="button"
                className="cg-btn"
                disabled={savingRename}
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="cg-btn cg-btn--primary" disabled={savingRename}>
                {savingRename ? 'Saving...' : 'Save Name'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Top-Level Category Migration Modal */}
      {deleteTarget && (
        <div className="cg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cg-delcat-title">
          <form className="cg-modal cg-modal--sm" onSubmit={(e) => void handleConfirmDeleteTopCategory(e)}>
            <h2 id="cg-delcat-title">Delete "{deleteTarget.name}"?</h2>
            <p className="cg-field-hint">
              {deleteTargetProductCount > 0 || deleteTargetSubCount > 0
                ? `This will move ${deleteTargetProductCount} product(s) to the destination category below and delete ${deleteTargetSubCount} subcategory(ies).`
                : `This permanently removes "${deleteTarget.name}" (${deleteTarget.id}) from Firestore.`}
            </p>

            <div className="cg-field">
              <label htmlFor="cg-del-dest">Move affected products to</label>
              <select
                id="cg-del-dest"
                className="cg-select"
                value={migrateDest}
                onChange={(e) => setMigrateDest(e.target.value)}
              >
                {topCategories
                  .filter((c) => c.id !== deleteTarget.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.slug})
                    </option>
                  ))}
              </select>
            </div>

            <div className="cg-modal__actions">
              <button
                type="button"
                className="cg-btn"
                disabled={deletingCat}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="cg-btn cg-btn--danger" disabled={deletingCat}>
                {deletingCat ? 'Deleting...' : 'Delete & Move Products'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
