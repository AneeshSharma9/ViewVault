import React, { useState } from 'react';

const ExportModal = ({ show, onHide, exportText, listName }) => {
    const [copied, setCopied] = useState(false);

    if (!show) return null;

    const handleCopy = () => {
        navigator.clipboard.writeText(exportText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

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
