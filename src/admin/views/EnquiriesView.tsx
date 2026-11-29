import React, { useEffect, useMemo, useState } from 'react';
import { deleteEnquiry, updateEnquiry } from '../../data/adminApi';
import { EnquiryItem, EnquiryStatus } from '../../data/siteDefaults';
import {
  ENQUIRY_STATUSES,
  buildWhatsAppReplyUrl,
  exportEnquiriesCsv,
  toTimestampMs,
} from '../../data/siteHelpers';
import { ConfirmState } from '../components/ConfirmAndToast';

interface EnquiriesViewProps {
  enquiries: EnquiryItem[];
  loading: boolean;
  error?: string;
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
  onRefresh: () => Promise<void>;
  onAskConfirm: (state: ConfirmState) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

const STATUS_BADGE: Record<EnquiryStatus, string> = {
  new: 'cg-badge--gold',
  contacted: 'cg-badge--warn',
  quoted: 'cg-badge--ok',
  closed: 'cg-badge--muted',
};

function formatDateTime(val: unknown): string {
  const ms = toTimestampMs(val);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(val: unknown): string {
  const ms = toTimestampMs(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function EnquiriesView({
  enquiries,
  loading,
  error,
  initialSelectedId,
  onClearInitialSelected,
  onRefresh,
  onAskConfirm,
  onToast,
}: EnquiriesViewProps) {
  const safeList = Array.isArray(enquiries) ? enquiries : [];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<EnquiryStatus>('new');
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedItem = useMemo(
    () => safeList.find((e) => e.id === selectedId) || null,
    [safeList, selectedId]
  );

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      onClearInitialSelected?.();
    }
  }, [initialSelectedId, onClearInitialSelected]);

  useEffect(() => {
    if (selectedItem) {
      setDraftStatus(selectedItem.status);
      setDraftNote(selectedItem.note || '');
    }
  }, [selectedItem]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : 0;

    return safeList.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      const ms = toTimestampMs(item.createdAt);
      if (fromMs && (!ms || ms < fromMs)) return false;
      if (toMs && (!ms || ms > toMs)) return false;
      if (q) {
        const hay = [
          item.name,
          item.mobile,
          item.email || '',
          item.cityState || '',
          item.pinCode || '',
          item.pcConfig || '',
          item.budget || '',
          item.message || '',
          item.note || '',
          item.source || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [safeList, search, statusFilter, dateFrom, dateTo]);

  const handleExportCsv = () => {
    const csv = exportEnquiriesCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `computer-galaxy-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Exported ${filtered.length} enquiry record(s) to CSV.`);
  };

  const handleSaveEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setSaving(true);
    try {
      await updateEnquiry(selectedItem.id, { status: draftStatus, note: draftNote });
      await onRefresh();
      onToast(`Updated enquiry from "${selectedItem.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update enquiry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEnquiry = (item: EnquiryItem) => {
    onAskConfirm({
      title: `Delete enquiry from ${item.name}?`,
      message: 'This permanently removes this customer enquiry from Firestore.',
      confirmLabel: 'Delete enquiry',
      danger: true,
      onConfirm: async () => {
        await deleteEnquiry(item.id);
        if (selectedId === item.id) setSelectedId(null);
        await onRefresh();
        onToast(`Deleted enquiry from "${item.name}".`);
      },
    });
  };

  const mailtoHref = (item: EnquiryItem) => {
    const subject = `Re: Your PC Enquiry - Computer Galaxy`;
    const body = `Hello ${item.name},\n\nThank you for contacting Computer Galaxy regarding your enquiry.\n\nBest regards,\nComputer Galaxy`;
    return `mailto:${encodeURIComponent(item.email || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="cg-alert-error cg-alert-error--light" role="alert">
          {error}
        </div>
      )}

      <div className="cg-panel" style={{ display: 'grid', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem' }}>Customer Enquiries ({filtered.length})</h2>
            <p className="cg-field-hint">
              Submitted via the Contact Us page. Open any row to update status, add internal notes, or reply.
            </p>
          </div>
          <button
            type="button"
            className="cg-btn cg-btn--sm"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV ({filtered.length})
          </button>
        </div>

        <div className="cg-toolbar">
          <input
            type="search"
            className="cg-input"
            aria-label="Search enquiries"
            placeholder="Search name, mobile, city, PC specs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="cg-select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | EnquiryStatus)}
          >
            <option value="all">All statuses</option>
            {ENQUIRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="cg-input"
            aria-label="From date"
            title="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <input
            type="date"
            className="cg-input"
            aria-label="To date"
            title="To date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <button
            type="button"
            className="cg-btn cg-btn--sm"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setDateFrom('');
              setDateTo('');
            }}
          >
            Reset filters
          </button>
        </div>
      </div>

      {loading ? (
        <div className="cg-panel">
          <p className="cg-field-hint">Loading enquiries...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="cg-empty">
          <h3>No matching enquiries</h3>
          <p>
            {safeList.length === 0
              ? 'Enquiries submitted through the Contact Us page will appear here automatically.'
              : 'No enquiries match your active search or date/status filters.'}
          </p>
        </div>
      ) : (
        <>
          <div className="cg-table-wrap">
            <table className="cg-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Mobile</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="tabular">{formatDateTime(item.createdAt)}</td>
                    <td>
                      <strong className="cg-item-name">{item.name}</strong>
                      {(item.cityState || item.budget) && (
                        <span className="cg-item-sub">
                          {[item.cityState, item.budget ? `Budget ₹${item.budget}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="tabular">{item.mobile}</td>
                    <td>{item.source || 'contact form'}</td>
                    <td>
                      <span className={`cg-badge ${STATUS_BADGE[item.status]}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="cg-row-actions">
                        <button
                          type="button"
                          className="cg-btn cg-btn--sm cg-btn--primary"
                          onClick={() => setSelectedId(item.id)}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          className="cg-btn cg-btn--sm cg-btn--danger"
                          onClick={() => handleDeleteEnquiry(item)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="cg-mobile-cards">
            {filtered.map((item) => (
              <div key={item.id} className="cg-mobile-card">
                <div className="cg-mobile-card__top">
                  <div>
                    <strong className="cg-item-name">{item.name}</strong>
                    <span className="cg-item-sub">
                      {item.mobile} · {formatDateOnly(item.createdAt)}
                    </span>
                  </div>
                  <span className={`cg-badge ${STATUS_BADGE[item.status]}`}>{item.status}</span>
                </div>
                <div className="cg-item-sub">Source: {item.source || 'contact form'}</div>
                <div className="cg-row-actions">
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm cg-btn--primary"
                    onClick={() => setSelectedId(item.id)}
                  >
                    Open details
                  </button>
                  <button
                    type="button"
                    className="cg-btn cg-btn--sm cg-btn--danger"
                    onClick={() => handleDeleteEnquiry(item)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {selectedItem && (
        <div
          className="cg-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cg-enq-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setSelectedId(null);
          }}
        >
          <form className="cg-drawer" onSubmit={(e) => void handleSaveEnquiry(e)}>
            <div className="cg-drawer__head">
              <div>
                <h2 id="cg-enq-drawer-title">Enquiry: {selectedItem.name}</h2>
                <span className="cg-field-hint">{formatDateTime(selectedItem.createdAt)}</span>
              </div>
              <button
                type="button"
                className="cg-btn cg-btn--sm"
                disabled={saving}
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
            </div>

            <div className="cg-drawer__body">
              <div style={{ display: 'grid', gap: '1rem' }}>
                <div className="cg-panel" style={{ display: 'grid', gap: '0.75rem' }}>
                  <h3 style={{ fontSize: '1rem' }}>Submitted Details</h3>
                  <dl className="cg-detail-list">
                    <div>
                      <dt>Full Name</dt>
                      <dd>{selectedItem.name}</dd>
                    </div>
                    <div>
                      <dt>Mobile Number</dt>
                      <dd className="tabular">{selectedItem.mobile}</dd>
                    </div>
                    <div>
                      <dt>Email Address</dt>
                      <dd>{selectedItem.email || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt>City &amp; State</dt>
                      <dd>{selectedItem.cityState || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt>PIN Code</dt>
                      <dd className="tabular">{selectedItem.pinCode || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt>Budget</dt>
                      <dd>{selectedItem.budget ? `₹${selectedItem.budget}` : 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt>Source</dt>
                      <dd>{selectedItem.source || 'contact form'}</dd>
                    </div>
                    <div className="cg-field--full">
                      <dt>Required PC Configuration</dt>
                      <dd>{selectedItem.pcConfig || 'Not provided'}</dd>
                    </div>
                    <div className="cg-field--full">
                      <dt>Message</dt>
                      <dd style={{ whiteSpace: 'pre-wrap' }}>
                        {selectedItem.message || 'Not provided'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="cg-panel cg-form-grid">
                  <div className="cg-field cg-field--full">
                    <label htmlFor="cg-enq-status">Enquiry Status</label>
                    <select
                      id="cg-enq-status"
                      className="cg-select"
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as EnquiryStatus)}
                    >
                      {ENQUIRY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cg-field cg-field--full">
                    <label htmlFor="cg-enq-note">Internal Note (admin only)</label>
                    <textarea
                      id="cg-enq-note"
                      className="cg-textarea"
                      placeholder="Follow-up details, quotation sent, call summary..."
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <aside className="cg-preview-box">
                <strong>Quick Reply Actions</strong>
                <a
                  className="cg-btn cg-btn--primary"
                  href={buildWhatsAppReplyUrl(selectedItem.mobile, selectedItem.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Reply on WhatsApp
                </a>
                <a className="cg-btn" href={`tel:+91${selectedItem.mobile.replace(/\D/g, '').slice(-10)}`}>
                  Call {selectedItem.mobile}
                </a>
                {selectedItem.email ? (
                  <a className="cg-btn" href={mailtoHref(selectedItem)}>
                    Reply by Email
                  </a>
                ) : (
                  <button type="button" className="cg-btn" disabled>
                    No Email Provided
                  </button>
                )}
                <button
                  type="button"
                  className="cg-btn cg-btn--danger"
                  onClick={() => handleDeleteEnquiry(selectedItem)}
                >
                  Delete Enquiry
                </button>
              </aside>
            </div>

            <div className="cg-drawer__foot">
              <span className="cg-field-hint">
                WhatsApp reply opens: "Hello {selectedItem.name}, this is Computer Galaxy about your enquiry."
              </span>
              <div style={{ display: 'flex', gap: '0.625rem' }}>
                <button
                  type="button"
                  className="cg-btn"
                  disabled={saving}
                  onClick={() => setSelectedId(null)}
                >
                  Close
                </button>
                <button type="submit" className="cg-btn cg-btn--primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Status & Note'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
