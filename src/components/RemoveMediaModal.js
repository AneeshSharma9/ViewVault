import React from 'react';

const RemoveMediaModal = ({ show, onHide, onConfirm, itemName, type }) => {
    if (!show) return null;

    const title = type === 'tv' ? 'Remove Show' : 'Remove Movie';

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">{title}</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy mb-0">
                            Are you sure you want to remove "<strong>{itemName}</strong>" from your vault?
                        </p>
                    </div>
                    <div className="vv-modal-foot">
                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet"
                            onClick={onHide}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="vv-btn vv-btn--danger"
                            onClick={onConfirm}
                        >
                            Remove
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RemoveMediaModal;
