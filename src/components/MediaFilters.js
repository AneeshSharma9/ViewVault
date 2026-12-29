import React, { useState } from 'react';
import AniListSyncModal from './AniListSyncModal';
import { SCORE_SORT_OPTIONS } from '../utils/ratings';

const MediaFilters = ({
    sortBy,
    onSortChange,
    sortOptions = [],
    streamingFilter = [],
    selectedProviders = [],
    onSelectAllStreaming,
    onStreamingFilterToggle,
    streamingFilterButtonText,
    onImport,
    onExport,
    onEditProviders,
    onEditSites,
    onRefresh,
    isRefreshing,
    refreshStatus,
    onClear,
    onDeleteVault,
    isCustomVault = false,
    anyItems,
    addLabel,
    addLink,
    searchQuery = '',
    onSearchChange,
    onGetRecommendations,
    recommendDisabled = false,
    onAniListSyncList,
    isAniListSyncing = false,
    anilistSyncStatus = "",
    anilistSyncResult = null,
    listName = "",
    anilistUsername = "",
    anilistSaveUsername = null,
    ratingsLoading = false
}) => {
    const [showAniListModal, setShowAniListModal] = useState(false);

    return (
        <>
            <div className="vv-toolbar">
                <input
                    type="text"
                    className="vv-input vv-toolbar-search"
                    placeholder="Filter by title…"
                    aria-label="Filter by title"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                />

                <div className="dropdown">
                    <button className="vv-btn dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                        Sort: {sortBy}
                    </button>
                    <ul className="dropdown-menu">
                        {sortOptions.map(option => (
                            <li key={option}>
                                <button className="dropdown-item" onClick={() => onSortChange(option)}>{option}</button>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="dropdown" data-bs-auto-close="outside">
                    <button className="vv-btn dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                        Service: {streamingFilterButtonText}
                    </button>
                    <ul className="dropdown-menu">
                        <li>
                            <label className="dropdown-label" onClick={(e) => e.stopPropagation()}>
                                <input
                                    type="checkbox"
                                    className="form-check-input"
                                    checked={streamingFilter.length === 0 || (selectedProviders.length > 0 && streamingFilter.length === selectedProviders.length)}
                                    onChange={onSelectAllStreaming}
                                    onClick={(e) => e.stopPropagation()}
                                />
                                All Services
                            </label>
                        </li>
                        {selectedProviders.length > 0 && <li><hr className="dropdown-divider" /></li>}
                        {selectedProviders.length > 0 ? (
                            selectedProviders.map((provider) => (
                                <li key={provider}>
                                    <label className="dropdown-label" onClick={(e) => e.stopPropagation()}>
                                        <input
                                            type="checkbox"
                                            className="form-check-input"
                                            checked={streamingFilter.length === 0 ? false : streamingFilter.includes(provider)}
                                            onChange={() => onStreamingFilterToggle(provider)}
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                        {provider}
                                    </label>
                                </li>
                            ))
                        ) : (
                            <li><span className="dropdown-item-text">No services enabled</span></li>
                        )}
                    </ul>
                </div>

                <div className="dropdown">
                    <button className="vv-btn dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                        Vault Tools
                    </button>
                    <ul className="dropdown-menu dropdown-menu-end">
                        {onGetRecommendations && (
                            <li>
                                <button className="dropdown-item" onClick={onGetRecommendations} disabled={recommendDisabled} title={recommendDisabled ? "Add something to your vault first" : "Recommend titles similar to your vault"}>
                                    Get Recommendations
                                </button>
                            </li>
                        )}
                        {onAniListSyncList && (
                            <li>
                                <button className="dropdown-item" onClick={() => setShowAniListModal(true)} disabled={isAniListSyncing}>
                                    {isAniListSyncing ? "Syncing with AniList…" : "Sync with AniList"}
                                </button>
                            </li>
                        )}
                        <li><hr className="dropdown-divider" /></li>
                        <li><button className="dropdown-item" onClick={onImport}>Import Vault</button></li>
                        <li><button className="dropdown-item" onClick={onExport}>Export Vault</button></li>
                        <li><hr className="dropdown-divider" /></li>
                        <li><button className="dropdown-item" onClick={onEditProviders}>Edit Streaming Services</button></li>
                        <li><button className="dropdown-item" onClick={onEditSites}>Edit Watch Sites</button></li>
                        <li><hr className="dropdown-divider" /></li>
                        <li>
                            <button className="dropdown-item" onClick={onRefresh} disabled={isRefreshing || !anyItems}>
                                {isRefreshing ? "Refreshing…" : "Refresh Vault"}
                            </button>
                        </li>
                        <li><button className="dropdown-item" onClick={onClear} disabled={!anyItems}>Clear Vault</button></li>
                        {isCustomVault && onDeleteVault && (
                            <>
                                <li><hr className="dropdown-divider" /></li>
                                <li><button className="dropdown-item" onClick={onDeleteVault}>Delete Vault</button></li>
                            </>
                        )}
                    </ul>
                </div>

                {addLabel && addLink && (
                    <a href={addLink} className="vv-btn vv-btn--primary">{addLabel}</a>
                )}
            </div>

            <p className="vv-score-legend" aria-label="Score color key">
                <span>Score color:</span>
                <span className="vv-score vv-score--high"><strong>70%+</strong> high</span>
                <span className="vv-score vv-score--mid"><strong>50–69%</strong> mid</span>
                <span className="vv-score vv-score--low"><strong>&lt;50%</strong> low</span>
            </p>

            {SCORE_SORT_OPTIONS.includes(sortBy) && (
                <p className="vv-status-line" role="status" aria-live="polite">
                    {ratingsLoading
                        ? 'Loading TMDB, IMDb and Rotten Tomatoes scores for sorting…'
                        : 'Highest score first. Titles without a score for this source are listed last; Avg of All 3 averages the available sources.'}
                </p>
            )}

            {isRefreshing && (
                <div className="vv-toast vv-toast--status" role="status" aria-live="polite">
                    <span>{refreshStatus || "Refreshing vault…"}</span>
                </div>
            )}

            <AniListSyncModal
                show={showAniListModal}
                onHide={() => setShowAniListModal(false)}
                onSync={onAniListSyncList}
                isSyncing={isAniListSyncing}
                syncStatus={anilistSyncStatus}
                syncResult={anilistSyncResult}
                listName={listName}
                username={anilistUsername}
                onSaveUsername={anilistSaveUsername}
            />
        </>
    );
};

export default MediaFilters;
