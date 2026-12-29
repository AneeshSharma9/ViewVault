import React from 'react';

const ImportModal = ({
    show,
    onHide,
    importText,
    setImportText,
    onImport,
    isImporting,
    importStatus,
    listName,
    type // 'movies' or 'tv'
}) => {
    if (!show) return null;

    const placeholderText = type === 'tv'
        ? "Breaking Bad (2008) [x] {10}\nSuccession (2018) []"
        : "The Matrix (1999) [x] {10}\nInception (2010)";

    const isImportError = /error|failed|invalid/i.test(importStatus);
    const importStatusClass = isImportError
        ? "vv-status-box vv-status-box--error"
        : importStatus.startsWith("Done")
            ? "vv-status-box vv-status-box--accent"
            : "vv-status-box";

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal vv-modal--wide" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">Import into {listName || 'Vault'}</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} disabled={isImporting} />
                    </div>
                    <div className="vv-modal-body">
                        <label htmlFor="import-vault-text" className="vv-code-note d-block mb-1">
                            Format: <code>Title (Year) [x] {'{Rating}'}</code>
                        </label>
                        <p className="vv-code-note mb-3">
                            Tip: <code>[x]</code> marks as watched. <code>{'{10}'}</code> adds a rating.
                        </p>
                        <textarea
                            id="import-vault-text"
                            className="vv-input vv-mono w-100"
                            rows="10"
                            value={importText}
                            onChange={(e) => setImportText(e.target.value)}
                            placeholder={placeholderText}
                            disabled={isImporting}
                        />
                        {importStatus && (
                            <div className={importStatusClass} role="status" aria-live="polite">
                                {importStatus}
                            </div>
                        )}
                    </div>
                    <div className="vv-modal-foot">
                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet"
                            onClick={onHide}
                            disabled={isImporting}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="vv-btn vv-btn--primary"
                            onClick={onImport}
                            disabled={isImporting || !importText.trim()}
                        >
                            {isImporting ? (
                                <><span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>Importing...</>
                            ) : "Import Now"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ImportModal;
