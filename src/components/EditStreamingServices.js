import React, { useState, useEffect } from "react";

const EditStreamingServices = ({ show, onHide, availableProviders, selectedProviders, onSave }) => {
    const [editingProviders, setEditingProviders] = useState([]);

    useEffect(() => {
        if (show) {
            setEditingProviders([...selectedProviders]);
        }
    }, [show, selectedProviders]);

    const handleToggle = (providerName) => {
        setEditingProviders(prev =>
            prev.includes(providerName)
                ? prev.filter(p => p !== providerName)
                : [...prev, providerName]
        );
    };

    const handleSave = () => {
        onSave(editingProviders);
        onHide();
    };

    if (!show) return null;

    const providers = availableProviders || [];

    return (
        <div className="modal fade show d-block vv-modal-backdrop" tabIndex="-1" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal vv-modal--wide" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">Edit Streaming Services</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            Select the streaming services you have access to. This helps us show you where your content is available.
                        </p>
                        {providers.length === 0 ? (
                            <div className="vv-status-box">No streaming services available to configure.</div>
                        ) : (
                            <div className="vv-pills">
                                {providers.map((provider) => {
                                    const isSelected = editingProviders.includes(provider.provider_name);
                                    return (
                                        <button
                                            key={provider.provider_id}
                                            type="button"
                                            className={`vv-pill d-inline-flex align-items-center gap-2 ${isSelected ? 'vv-pill--active' : ''}`}
                                            aria-pressed={isSelected}
                                            title={provider.provider_name}
                                            onClick={() => handleToggle(provider.provider_name)}
                                        >
                                            {provider.logo_path && (
                                                <img
                                                    src={`https://image.tmdb.org/t/p/w92${provider.logo_path}`}
                                                    className="vv-provider-logo"
                                                    alt=""
                                                />
                                            )}
                                            <span className="text-truncate">{provider.provider_name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                    <div className="vv-modal-foot justify-content-between align-items-center flex-wrap">
                        <span className="vv-code-note">{editingProviders.length} services selected</span>
                        <div className="d-flex gap-2">
                            <button
                                type="button"
                                className="vv-btn vv-btn--quiet"
                                onClick={onHide}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="vv-btn vv-btn--primary"
                                onClick={handleSave}
                            >
                                Save & Close
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditStreamingServices;
