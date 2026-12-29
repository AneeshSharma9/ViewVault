import React from 'react';

const LoadingLedger = ({ rows = 5, note = 'Loading vault records…' }) => (
    <div className="vv-skeleton" role="status" aria-live="polite">
        <div className="vv-loading-note">{note}</div>
        {Array.from({ length: rows }, (_, i) => (
            <div className="vv-skeleton-row" key={i}>
                <span className="vv-ledger-index">{String(i + 1).padStart(3, '0')}</span>
                <div className="vv-skeleton-poster" />
                <div className="vv-skeleton-lines">
                    <div className="vv-skeleton-line vv-skeleton-line--title" />
                    <div className="vv-skeleton-line vv-skeleton-line--short" />
                </div>
            </div>
        ))}
    </div>
);

export default LoadingLedger;
