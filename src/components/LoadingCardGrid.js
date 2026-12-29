import React from 'react';

// Mirrors .vv-grid / .vv-card so swapping skeletons for real results causes no
// layout jump or flash on search and recommendation pages.
const LoadingCardGrid = ({ cards = 4, note = 'Loading titles…' }) => (
    <div className="vv-skeleton vv-enter" role="status" aria-live="polite" aria-label={note}>
        <span className="vv-visually-hidden">{note}</span>
        <div className="vv-grid">
            {Array.from({ length: cards }, (_, i) => (
                <div className="vv-card vv-card--skeleton vv-stagger" key={i}>
                    <div className="vv-card-poster-area">
                        <div className="vv-skeleton-poster vv-skeleton-poster--fill" />
                    </div>
                    <div className="vv-card-body">
                        <div className="vv-skeleton-line vv-skeleton-line--title" />
                        <div className="vv-skeleton-line vv-skeleton-line--short" />
                        <div className="vv-skeleton-line" />
                        <div className="vv-skeleton-line vv-skeleton-line--action" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

export default LoadingCardGrid;
