import React from 'react';

// Mirrors the .vv-ledger grid so replacing the skeleton with real rows causes
// no layout shift or flash.
const LoadingLedger = ({ rows = 5, note = 'Loading vault records…' }) => (
    <div className="vv-skeleton vv-enter" role="status" aria-live="polite" aria-label={note}>
        <span className="vv-visually-hidden">{note}</span>
        <div className="vv-ledger">
            <div className="vv-ledger-head" aria-hidden="true">
                <span>No.</span>
                <span>Poster</span>
                <span>Title</span>
                <span>Scores</span>
                <span>Actions</span>
            </div>
            {Array.from({ length: rows }, (_, i) => (
                <div className="vv-ledger-row" key={i}>
                    <span className="vv-ledger-index">{String(i + 1).padStart(3, '0')}</span>
                    <div className="vv-skeleton-poster" />
                    <div className="vv-skeleton-lines">
                        <div className="vv-skeleton-line vv-skeleton-line--title" />
                        <div className="vv-skeleton-line vv-skeleton-line--short" />
                    </div>
                    <div className="vv-skeleton-lines">
                        <div className="vv-skeleton-line vv-skeleton-line--short" />
                    </div>
                    <div className="vv-ledger-actions">
                        <div className="vv-skeleton-line vv-skeleton-line--action" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

export default LoadingLedger;
