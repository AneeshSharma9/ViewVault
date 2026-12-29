import React, { useState, useEffect } from 'react';

const AniListSyncModal = ({
    show,
    onHide,
    onSync,
    isSyncing = false,
    syncStatus = "",
    syncResult = null,
    listName = "",
    username = "",
    onSaveUsername = null
}) => {
    const [input, setInput] = useState(username || "");

    useEffect(() => {
        if (show) setInput(username || "");
    }, [show, username]);

    if (!show) return null;

    const trimmed = (input || '').trim();

    const isSyncError = syncStatus.startsWith("AniList sync failed") || syncStatus.startsWith("Error");
    const syncStatusClass = isSyncError
        ? "vv-status-box vv-status-box--error"
        : (syncStatus.startsWith("Done") || syncStatus.startsWith("AniList sync complete"))
            ? "vv-status-box vv-status-box--accent"
            : "vv-status-box";

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal vv-modal--wide" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">Sync with AniList</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} disabled={isSyncing} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            Sync a public AniList list into <strong>{listName || 'your vault'}</strong>.
                        </p>
                        <p className="vv-code-note mb-3">
                            Entries marked <em>Completed</em> become watched; Planning / Watching / Paused entries become watchlist entries. Duplicates are skipped.
                        </p>
                        <label htmlFor="anilist-username" className="vv-field-label">AniList username</label>
                        <input
                            id="anilist-username"
                            type="text"
                            className="vv-input w-100"
                            placeholder="AniList username"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={isSyncing}
                        />
                        {syncStatus && (
                            <div className={syncStatusClass} role="status" aria-live="polite">
                                {syncStatus}
                            </div>
                        )}
                        {syncResult && (syncResult.added > 0 || syncResult.skipped > 0 || syncResult.failed > 0) && (
                            <div className="mt-3">
                                <div className="mb-3">
                                    <div className="vv-field-label">Added to vault ({syncResult.added}):</div>
                                    <div className="vv-status-box mt-0">
                                        {(syncResult.addedTitles || []).map((t, i) => (
                                            <div key={i}>{t}</div>
                                        ))}
                                    </div>
                                </div>
                                {syncResult.skipped > 0 && (
                                    <div className="mb-3">
                                        <div className="vv-field-label">Skipped, already in vault ({syncResult.skipped}):</div>
                                        <div className="vv-status-box mt-0">
                                            {(syncResult.skippedTitles || []).map((t, i) => (
                                                <div key={i}>{t}</div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {syncResult.failed > 0 && (
                                    <div>
                                        <div className="vv-field-label">Failed to match ({syncResult.failed}):</div>
                                        <div className="vv-status-box vv-status-box--error mt-0">
                                            {(syncResult.failedTitles || []).map((t, i) => (
                                                <div key={i}>{t}</div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="vv-modal-foot">
                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet"
                            onClick={onHide}
                            disabled={isSyncing}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="vv-btn vv-btn--primary"
                            onClick={() => {
                                const u = (input || '').trim();
                                if (!u) return;
                                onSaveUsername?.(u);
                                onSync(u);
                            }}
                            disabled={isSyncing || !trimmed}
                        >
                            {isSyncing ? (
                                <><span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>Syncing...</>
                            ) : "Sync List"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AniListSyncModal;
