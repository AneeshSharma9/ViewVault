import React, { useState, useEffect } from "react";

const EditWatchSites = ({ show, onHide, watchSites, onSave }) => {
    const [editingSites, setEditingSites] = useState([]);

    useEffect(() => {
        if (show) {
            setEditingSites(JSON.parse(JSON.stringify(watchSites)));
        }
    }, [show, watchSites]);

    const handleSiteChange = (index, field, value) => {
        const updated = [...editingSites];
        updated[index][field] = value;
        setEditingSites(updated);
    };

    const handleAddSite = () => {
        setEditingSites([...editingSites, { name: "", url: "", format: "%20" }]);
    };

    const handleRemoveSite = (index) => {
        setEditingSites(editingSites.filter((_, i) => i !== index));
    };

    const handleSave = () => {
        onSave(editingSites);
        onHide();
    };

    if (!show) return null;

    return (
        <div className="modal fade show d-block vv-modal-backdrop" tabIndex="-1" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal vv-modal--wide" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">Edit Watch Sites</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            Configure external sites to search for your content. The title will be appended to the URL using the specified format.
                        </p>

                        {editingSites.length === 0 && (
                            <div className="vv-status-box">No watch sites configured. Add a site below to enable external searches.</div>
                        )}

                        {editingSites.map((site, index) => (
                            <div key={index} className="vv-profile mb-3">
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <span className="vv-field-label mb-0">Site {index + 1}</span>
                                    <button
                                        type="button"
                                        className="vv-btn vv-btn--quiet"
                                        onClick={() => handleRemoveSite(index)}
                                    >
                                        Remove
                                    </button>
                                </div>
                                <div className="row g-3">
                                    <div className="col-md-4">
                                        <label className="vv-field-label" htmlFor={`watch-site-name-${index}`}>Name</label>
                                        <input
                                            id={`watch-site-name-${index}`}
                                            type="text"
                                            className="vv-input w-100"
                                            value={site.name}
                                            onChange={(e) => handleSiteChange(index, 'name', e.target.value)}
                                            placeholder="e.g. Lookmovie"
                                        />
                                    </div>
                                    <div className="col-md-8">
                                        <label className="vv-field-label" htmlFor={`watch-site-url-${index}`}>Search URL</label>
                                        <input
                                            id={`watch-site-url-${index}`}
                                            type="text"
                                            className="vv-input w-100"
                                            value={site.url}
                                            onChange={(e) => handleSiteChange(index, 'url', e.target.value)}
                                            placeholder="https://example.com/search?q="
                                        />
                                    </div>
                                    <div className="col-md-5">
                                        <label className="vv-field-label" htmlFor={`watch-site-format-${index}`}>Space Format</label>
                                        <select
                                            id={`watch-site-format-${index}`}
                                            className="vv-input form-select w-100"
                                            value={site.format}
                                            onChange={(e) => handleSiteChange(index, 'format', e.target.value)}
                                        >
                                            <option value="%20">%20 (URL Encoded)</option>
                                            <option value="-">- (Dash)</option>
                                            <option value="_">_ (Underscore)</option>
                                            <option value="+">+ (Plus)</option>
                                            <option value=" ">Space (Keep literal)</option>
                                        </select>
                                    </div>
                                    <div className="col-md-7 d-flex align-items-end">
                                        <div className="vv-code-note pb-2">
                                            Preview: <code>{site.url || '.../'}Title{site.format || ''}Sample</code>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}

                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet w-100 mt-2"
                            onClick={handleAddSite}
                        >
                            + Add New Watch Site
                        </button>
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
                            className="vv-btn vv-btn--primary"
                            onClick={handleSave}
                        >
                            Save & Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditWatchSites;
