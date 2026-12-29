import React from 'react';

const DeleteVaultModal = ({ show, onHide, onConfirm, listName }) => {
    if (!show) return null;

    const itemName = listName || 'vault';

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">Delete Vault</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            Are you sure you want to permanently delete <strong>{itemName}</strong>?
                        </p>
                        <p className="vv-modal-copy mb-0">
                            This will remove the vault and all its contents. This action cannot be undone.
                        </p>
                    </div>
                    <div className="vv-modal-foot">
                        <button type="button" className="vv-btn vv-btn--quiet" onClick={onHide}>
                            Cancel
                        </button>
                        <button type="button" className="vv-btn vv-btn--danger" onClick={onConfirm}>
                            Delete Vault
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DeleteVaultModal;
