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

    const statusStyle = syncStatus.startsWith("Done")
        ? { bg: 'rgba(40, 167, 69, 0.1)', color: 'var(--success, #198754)', text: 'var(--success, #198754)' }
        : syncStatus.startsWith("AniList sync failed")
            ? { bg: 'rgba(220, 53, 69, 0.1)', color: 'var(--danger, #dc3545)', text: 'var(--danger, #dc3545)' }
            : { bg: 'rgba(0, 123, 255, 0.1)', color: 'var(--info, #0dcaf0)', text: 'var(--info, #0dcaf0)' };

    return (
        <div className="modal fade show d-block" style={{ backgroundColor: "rgba(0,0,0,0.6)", zIndex: 1060 }} onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '1.5rem', overflow: 'hidden' }}>
                    <div className="modal-header border-0 pb-0 pt-4 px-4">
                        <h5 className="modal-title fw-bold mb-0" style={{ fontSize: '1.5rem' }}>Sync with AniList</h5>
                        <button type="button" className="btn-close" onClick={onHide} aria-label="Close" disabled={isSyncing}></button>
                    </div>
                    <div className="modal-body py-4 px-4">
                        <p className="mb-2" style={{ fontSize: '0.9rem', color: 'var(--text)', opacity: 0.7 }}>
                            Sync a public AniList list into <strong>{listName || 'your vault'}</strong>.
                        </p>
                        <p className="mb-3" style={{ fontSize: '0.75rem', color: 'var(--text)', opacity: 0.6 }}>
                            Entries marked <em>Completed</em> become watched; Planning / Watching / Paused entries become watchlist entries. Duplicates are skipped.
                        </p>
                        <input
                            type="text"
                            className="form-control border-0 p-3 mb-3"
                            placeholder="AniList username"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={isSyncing}
                            style={{
                                borderRadius: '1rem',
                                backgroundColor: 'var(--background)',
                                color: 'var(--text)'
                            }}
                        />
                        {syncStatus && (
                            <div className="mt-3 p-3 rounded small" style={{
                                borderRadius: '0.8rem',
                                backgroundColor: statusStyle.bg,
                                color: statusStyle.color
                            }}>
                                {syncStatus}
                            </div>
                        )}
                        {syncResult && (syncResult.added > 0 || syncResult.skipped > 0 || syncResult.failed > 0) && (
                            <div className="mt-3">
                                <div className="fw-bold mb-2" style={{ fontSize: '0.9rem' }}>
                                    Added to vault ({syncResult.added}):
                                </div>
                                <div className="mb-2" style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.85rem' }}>
                                    {syncResult.addedTitles.map((t, i) => (
                                        <div key={i}>✅ {t}</div>
                                    ))}
                                </div>
                                {syncResult.skipped > 0 && (
                                    <>
                                        <div className="fw-bold mb-2" style={{ fontSize: '0.9rem' }}>
                                            Skipped, already in vault ({syncResult.skipped}):
                                        </div>
                                        <div style={{ maxHeight: '120px', overflowY: 'auto', fontSize: '0.85rem' }}>
                                            {syncResult.skippedTitles.map((t, i) => (
                                                <div key={i}>⏭️ {t}</div>
                                            ))}
                                        </div>
                                    </>
                                )}
                                {syncResult.failed > 0 && (
                                    <>
                                        <div className="fw-bold mb-2 mt-2" style={{ fontSize: '0.9rem' }}>
                                            Failed to match ({syncResult.failed}):
                                        </div>
                                        <div style={{ maxHeight: '120px', overflowY: 'auto', fontSize: '0.85rem' }}>
                                            {syncResult.failedTitles.map((t, i) => (
                                                <div key={i}>❌ {t}</div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="modal-footer border-0 pt-0 pb-4 px-4 d-flex gap-2">
                        <button
                            className="btn rounded-pill px-4 fw-medium flex-grow-1"
                            onClick={onHide}
                            disabled={isSyncing}
                            style={{
                                backgroundColor: 'var(--background)',
                                border: '1px solid rgba(var(--text-rgb), 0.2)',
                                color: 'var(--text)',
                                opacity: isSyncing ? 0.5 : 1
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            className="btn rounded-pill px-4 fw-bold flex-grow-1"
                            onClick={() => {
                                const u = (input || '').trim();
                                if (!u) return;
                                onSaveUsername?.(u);
                                onSync(u);
                            }}
                            disabled={isSyncing || !trimmed}
                            style={{
                                backgroundColor: 'var(--secondary)',
                                borderColor: 'var(--secondary)',
                                color: 'white',
                                opacity: (isSyncing || !trimmed) ? 0.5 : 1
                            }}
                        >
                            {isSyncing ? (
                                <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Syncing...</>
                            ) : "Sync List"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AniListSyncModal;
