import React, { useState } from 'react';

const downloadCsv = (filename, csv) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

const ExportModal = ({ show, onHide, exportText, listName, letterboxdWatchedCsv, letterboxdWatchlistCsv }) => {
    const [copied, setCopied] = useState(false);

    if (!show) return null;

    const handleCopy = () => {
        navigator.clipboard.writeText(exportText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const hasLetterboxd = !!(letterboxdWatchedCsv || letterboxdWatchlistCsv);
    const fileBase = (listName || 'vault').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vault';

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal vv-modal--wide" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">Export {listName || 'Vault'}</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            You can copy this text to backup your vault or import it into another account.
                        </p>
                        <label htmlFor="export-vault-text" className="vv-field-label">Vault backup data</label>
                        <textarea
                            id="export-vault-text"
                            className="vv-input vv-mono w-100"
                            rows="10"
                            readOnly
                            value={exportText}
                        />
                        <button
                            type="button"
                            className={`vv-btn w-100 mt-3 ${copied ? 'vv-btn--primary' : 'vv-btn--quiet'}`}
                            onClick={handleCopy}
                            aria-live="polite"
                        >
                            {copied ? 'Copied to Clipboard' : 'Copy to Clipboard'}
                        </button>

                        {hasLetterboxd && (
                            <div className="mt-4 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                                <div className="vv-field-label">Letterboxd import (CSV)</div>
                                <p className="vv-code-note mb-3">
                                    Download a CSV in Letterboxd&apos;s import format. Import watched titles at{' '}
                                    <code>letterboxd.com/import</code> and unwatched titles from your Letterboxd watchlist import.
                                </p>
                                <div className="d-flex gap-2 flex-wrap">
                                    {letterboxdWatchedCsv && (
                                        <button
                                            type="button"
                                            className="vv-btn vv-btn--quiet"
                                            onClick={() => downloadCsv(`${fileBase}-letterboxd-watched.csv`, letterboxdWatchedCsv)}
                                        >
                                            Download Watched CSV
                                        </button>
                                    )}
                                    {letterboxdWatchlistCsv && (
                                        <button
                                            type="button"
                                            className="vv-btn vv-btn--quiet"
                                            onClick={() => downloadCsv(`${fileBase}-letterboxd-watchlist.csv`, letterboxdWatchlistCsv)}
                                        >
                                            Download Watchlist CSV
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="vv-modal-foot">
                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet"
                            onClick={onHide}
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ExportModal;
