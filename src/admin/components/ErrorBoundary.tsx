import React from 'react';

interface State {
  error: Error | null;
  componentStack: string;
}

function formatErrorMessage(err: Error | unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      operationType?: string;
      path?: string | null;
    };
    if (parsed && parsed.error) {
      const target = parsed.path ? ` (${parsed.operationType || 'read'} ${parsed.path})` : '';
      return `${parsed.error}${target}`;
    }
  } catch {
    // Plain error message
  }
  return raw || 'An unexpected error occurred in the admin panel.';
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null, componentStack: '' };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const componentStack = info?.componentStack ? String(info.componentStack).trim() : '';
    console.error('[admin-error-boundary]', error, componentStack);
    if (componentStack) {
      this.setState({ componentStack });
    }
  }

  render() {
    if (this.state.error) {
      const detailsText = [this.state.componentStack, this.state.error.stack]
        .filter(Boolean)
        .join('\n\n')
        .trim();
      return (
        <div className="cg-login-page">
          <div className="cg-login-card" role="alert">
            <h1>Something went wrong</h1>
            <div className="cg-alert-error">{formatErrorMessage(this.state.error)}</div>
            {detailsText && (
              <details
                style={{
                  fontSize: '0.8rem',
                  color: '#d4d4d8',
                  background: 'rgba(0, 0, 0, 0.28)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '0.5rem',
                  padding: '0.625rem 0.75rem',
                }}
              >
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Details</summary>
                <pre
                  style={{
                    margin: '0.5rem 0 0',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    fontSize: '0.75rem',
                    lineHeight: 1.45,
                    maxHeight: '14rem',
                    overflowY: 'auto',
                  }}
                >
                  {detailsText}
                </pre>
              </details>
            )}
            <button
              type="button"
              className="cg-google-btn"
              onClick={() => {
                this.setState({ error: null, componentStack: '' });
                window.location.reload();
              }}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
