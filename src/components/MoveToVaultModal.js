import React from 'react';

const MoveToVaultModal = ({ show, onHide, onConfirm, itemName, type, destinations, moving }) => {
    if (!show) return null;

    const title = type === 'tv' ? 'Move Show' : 'Move Movie';

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">{title}</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            Move "<strong>{itemName}</strong>" to:
                        </p>
                        {destinations.length === 0 ? (
                            <p className="vv-modal-copy mb-0">No other vaults available. Create a new {type === 'tv' ? 'TV show' : 'movie'} vault first!</p>
                        ) : (
                            <div className="d-flex flex-column gap-2">
                                {destinations.map((dest, index) => (
                                    <button
                                        key={dest.id || 'default'}
                                        type="button"
                                        className="vv-btn vv-btn--quiet w-100 justify-content-start text-start"
                                        disabled={moving}
                                        onClick={() => onConfirm(dest.id)}
                                    >
                                        <span className="vv-mono vv-muted">{String(index + 1).padStart(2, '0')}</span>
                                        <span className="text-truncate">{dest.name}</span>
                                        {moving && <span className="spinner-border spinner-border-sm ms-auto" role="status" aria-hidden="true"></span>}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="vv-modal-foot">
                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet"
                            onClick={onHide}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MoveToVaultModal;
