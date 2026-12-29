import { useState, useMemo } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import Footer from "./Footer";
import MediaCard from "../components/MediaCard";
import RatingModal from "../components/RatingModal";
import ExportModal from "../components/ExportModal";
import ImportModal from "../components/ImportModal";
import ClearVaultModal from "../components/ClearVaultModal";
import DeleteVaultModal from "../components/DeleteVaultModal";
import RemoveMediaModal from "../components/RemoveMediaModal";
import MoveToVaultModal from "../components/MoveToVaultModal";
import MediaFilters from "../components/MediaFilters";
import EditWatchSites from "../components/EditWatchSites";
import EditStreamingServices from "../components/EditStreamingServices";
import ScrollControls from "../components/ScrollControls";
import LoadingLedger from "../components/LoadingLedger";
import useUserVaults from "../hooks/useUserVaults";
import useVault from "../hooks/useVault";
import useMediaRatings from "../hooks/useMediaRatings";
import axios from "axios";
import { db } from "../utils/firebase";
import { ref, push, update, remove } from "firebase/database";
import { syncAnilistToVault, ANILIST_USER } from "../utils/anilist";
import { sortByScore } from "../utils/ratings";
import useAniListUser from "../hooks/useAniListUser";

const Tvshows = () => {
    const [searchParams] = useSearchParams();
    const listId = searchParams.get('list');
    const navigate = useNavigate();

    const {
        items: shows,
        filteredItems: filteredShows,
        loading,
        error,
        uid,
        listName,
        watchSites,
        availableProviders,
        selectedProviders,
        streamingFilter,
        setStreamingFilter,
        sortBy,
        handleSortBy,
        isRefreshing,
        setIsRefreshing,
        refreshStatus,
        setRefreshStatus,
        handleToggleWatched: baseToggleWatched,
        handleDelete,
        handleMove,
        handleClear,
        handleSaveProviders,
        handleSaveSites,
        refreshData
    } = useVault('tv', listId);

    // Cross-source ratings (TMDB / IMDb / Rotten Tomatoes) for the vault cards
    // and score-based sorting. Resolved from all items so sorting stays stable
    // when the streaming or search filters change.
    const { ratings, loading: ratingsLoading } = useMediaRatings(shows);
    const scoredShows = useMemo(
        () => sortByScore(filteredShows, ratings, sortBy),
        [filteredShows, ratings, sortBy]
    );

    // Per-user AniList username setting
    const { username: anilistUsername, saveUsername: saveAniListUsername } = useAniListUser();

    // Local UI State
    const [showExportModal, setShowExportModal] = useState(false);
    const [exportText, setExportText] = useState("");
    const [showImportModal, setShowImportModal] = useState(false);
    const [importText, setImportText] = useState("");
    const [importStatus, setImportStatus] = useState("");
    const [isImporting, setIsImporting] = useState(false);
    const [showClearModal, setShowClearModal] = useState(false);
    const [showSitesModal, setShowSitesModal] = useState(false);
    const [showStreamingModal, setShowStreamingModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showToDelete, setShowToDelete] = useState(null);
    const [showRatingModal, setShowRatingModal] = useState(false);
    const [showToRate, setShowToRate] = useState(null);
    const [showDeleteVaultModal, setShowDeleteVaultModal] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Move between vaults
    const { customVaults } = useUserVaults();
    const [showMoveModal, setShowMoveModal] = useState(false);
    const [itemToMove, setItemToMove] = useState(null);
    const [isMoving, setIsMoving] = useState(false);
    const [moveMessage, setMoveMessage] = useState("");

    // AniList sync state
    const [isAniListSyncing, setIsAniListSyncing] = useState(false);
    const [anilistSyncStatus, setAnilistSyncStatus] = useState("");
    const [anilistSyncResult, setAnilistSyncResult] = useState(null);

    // Vaults a show can move to: default TV vault (unless we're in it) + custom TV vaults
    const moveDestinations = [
        ...(listId ? [{ id: null, name: "TV Shows", icon: "📺" }] : []),
        ...customVaults
            .filter(v => v.type === 'tvshows' && v.id !== listId)
            .map(v => ({ id: v.id, name: v.name, icon: '📁' }))
    ];

    const handleMoveClick = (show) => {
        setItemToMove(show);
        setShowMoveModal(true);
    };

    const handleConfirmMove = async (destId) => {
        if (!itemToMove) return;
        setIsMoving(true);
        const result = await handleMove(itemToMove, destId);
        setIsMoving(false);
        setShowMoveModal(false);
        const destName = destId
            ? (customVaults.find(v => v.id === destId)?.name || "another vault")
            : "TV Shows";
        if (result.ok) {
            setMoveMessage(`Moved "${itemToMove.name}" to ${destName}!`);
        } else if (result.reason === 'exists') {
            setMoveMessage(`"${itemToMove.name}" is already in ${destName}.`);
        } else {
            setMoveMessage("Failed to move show. Please try again.");
        }
        setItemToMove(null);
        setTimeout(() => setMoveMessage(""), 4000);
    };

    const handleAniListSync = async (username = ANILIST_USER) => {
        if (!uid || isAniListSyncing) return;
        setIsAniListSyncing(true);
        setAnilistSyncStatus("Syncing with AniList...");
        try {
            const result = await syncAnilistToVault({
                uid,
                listId,
                type: 'tv',
                username,
                tmdbApiKey: process.env.REACT_APP_API_KEY,
                existingTmdbIds: new Set((shows || []).map(s => s.tvshowid).filter(id => id != null).map(String)),
                existingItems: (shows || []).filter(s => s.tvshowid != null).map(s => ({ id: s.id, tmdbId: s.tvshowid })),
            });
            setAnilistSyncResult(result);
            setAnilistSyncStatus(
                `AniList sync complete: added ${result.added}, skipped ${result.skipped} (already in vault)${result.failed ? `, failed to match ${result.failed}` : ''}.`
            );
            if (result.added > 0) refreshData(true);
        } catch (error) {
            setAnilistSyncStatus(`AniList sync failed: ${error?.message || 'unknown error'}`);
        }
        setIsAniListSyncing(false);
    };

    // Filter shows by search query
    const searchFilteredShows = searchQuery.trim()
        ? scoredShows.filter(show =>
            show.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
        : scoredShows;

    const getProviderLogo = (providerName) => {
        const provider = availableProviders.find(p => p.provider_name === providerName);
        return provider?.logo_path ? `https://image.tmdb.org/t/p/w45${provider.logo_path}` : null;
    };

    const handleToggleWatched = (show, watched) => {
        if (!watched) {
            setShowToRate(show);
            setShowRatingModal(true);
        } else {
            baseToggleWatched(show, true);
        }
    };

    const handleSaveRating = async (ratingVal) => {
        if (!showToRate) return;
        await baseToggleWatched(showToRate, false, ratingVal);
        setShowRatingModal(false);
        setShowToRate(null);
    };

    const handleDeleteClick = (show) => {
        setShowToDelete(show);
        setShowDeleteModal(true);
    };

    const handleConfirmDelete = async () => {
        if (showToDelete) {
            await handleDelete(showToDelete.id);
            setShowDeleteModal(false);
            setShowToDelete(null);
        }
    };

    const handleDeleteVault = async () => {
        if (!listId || !uid) return;
        try {
            const vaultRef = ref(db, `users/${uid}/customwatchlists/${listId}`);
            await remove(vaultRef);
            setShowDeleteVaultModal(false);
            navigate('/tvshows');
        } catch (error) {
            console.error('Error deleting vault:', error);
        }
    };

    const handleRefreshVault = async () => {
        if (shows.length === 0 || isRefreshing) return;
        setIsRefreshing(true);
        setRefreshStatus("Starting refresh...");

        for (let i = 0; i < shows.length; i++) {
            const show = shows[i];
            setRefreshStatus(`Refreshing ${i + 1}/${shows.length}: ${show.name}`);
            try {
                const detailsRes = await axios.get(`https://api.themoviedb.org/3/tv/${show.tvshowid}`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                const showDetails = detailsRes.data;

                const ratingRes = await axios.get(`https://api.themoviedb.org/3/tv/${show.tvshowid}/content_ratings`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                let certification = null;
                const usRating = ratingRes.data.results.find(r => r.iso_3166_1 === "US");
                if (usRating) certification = usRating.rating;

                const providersRes = await axios.get(`https://api.themoviedb.org/3/tv/${show.tvshowid}/watch/providers`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                let providerNames = [];
                if (providersRes.data.results.US?.flatrate) {
                    providerNames = providersRes.data.results.US.flatrate.map(p => p.provider_name);
                }

                const showRef = ref(db, `${listId ? `users/${uid}/customwatchlists/${listId}` : `users/${uid}/defaultwatchlists/tvshows`}/items/${show.id}`);
                await update(showRef, {
                    tvshowtitle: showDetails.name,
                    numepisodes: showDetails.number_of_episodes,
                    providers: providerNames,
                    agerating: certification,
                    voteaverage: showDetails.vote_average,
                    genres: showDetails.genres.map(g => g.name).join(' • '),
                    first_air_date: showDetails.first_air_date,
                    poster_path: showDetails.poster_path
                });
            } catch (error) {
                console.error(`Error refreshing "${show.name}":`, error);
            }
        }
        setRefreshStatus("");
        setIsRefreshing(false);
        refreshData(true);
    };

    const exportVault = () => {
        const content = shows.map(s => `${s.name}${s.first_air_date ? ` (${s.first_air_date.substring(0, 4)})` : ""} ${s.watched ? "[x]" : "[]"}${s.user_rating ? ` {${s.user_rating}}` : ""}`).join("\n");
        setExportText(content);
        setShowExportModal(true);
    };

    const handleImportVault = async () => {
        if (!importText.trim()) return;
        setIsImporting(true);
        setImportStatus("Importing...");
        const lines = importText.split("\n").filter(l => l.trim());
        const existingIds = shows.map(s => s.tvshowid);
        let addedCount = 0;
        let skippedCount = 0;

        for (const line of lines) {
            const match = line.match(/^(.+?)\s*(?:\((\d{4})\))?\s*(?:\[(x?)\])?\s*(?:\{([\d.]+)\})?$/);
            if (!match) continue;
            const [, title, year, watched, rating] = match;

            try {
                const searchRes = await axios.get(`https://api.themoviedb.org/3/search/tv`, {
                    params: { api_key: process.env.REACT_APP_API_KEY, query: title, first_air_date_year: year }
                });
                const show = searchRes.data.results[0];
                if (!show) continue;

                if (existingIds.includes(show.id)) {
                    skippedCount++;
                    continue;
                }

                const detailsRes = await axios.get(`https://api.themoviedb.org/3/tv/${show.id}`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                const ratingsRes = await axios.get(`https://api.themoviedb.org/3/tv/${show.id}/content_ratings`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                const providersRes = await axios.get(`https://api.themoviedb.org/3/tv/${show.id}/watch/providers`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });

                const showRef = ref(db, `${listId ? `users/${uid}/customwatchlists/${listId}` : `users/${uid}/defaultwatchlists/tvshows`}/items`);
                await push(showRef, {
                    tvshowtitle: detailsRes.data.name,
                    tvshowid: show.id,
                    watched: !!watched,
                    numepisodes: detailsRes.data.number_of_episodes,
                    providers: providersRes.data.results.US?.flatrate?.map(p => p.provider_name) || [],
                    agerating: ratingsRes.data.results.find(r => r.iso_3166_1 === "US")?.rating || null,
                    voteaverage: show.vote_average,
                    genres: detailsRes.data.genres.map(g => g.name).join(' • '),
                    first_air_date: detailsRes.data.first_air_date,
                    poster_path: show.poster_path,
                    user_rating: rating ? parseFloat(rating) : null
                });
                addedCount++;
            } catch (e) { console.error(e); }
        }
        setIsImporting(false);
        setImportStatus(`Done! Added: ${addedCount}, Skipped (Already in Vault): ${skippedCount}`);
        refreshData(true);
    };

    return (
        <div className="vv-page">
            <header className="vv-page-head">
                <div>
                    <p className="vv-kicker vv-kicker--accent">TV show vault</p>
                    <h1 className="vv-page-title">{listName || "TV Show Vault"}</h1>
                    <p className="vv-page-subtitle">Track watched episodes, your ratings, and scores across TMDB, IMDb and Rotten Tomatoes.</p>
                </div>
                <span className="vv-page-count">{loading ? 'Loading…' : `${shows.length} records`}</span>
            </header>

            {loading ? (
                <LoadingLedger rows={5} note="Loading TV show vault records…" />
            ) : (
                <>
                    {error && (
                        <div className="vv-error-banner" role="alert">
                            {error}{' '}
                            <button className="vv-btn--link" onClick={() => refreshData(true)}>Retry</button>
                        </div>
                    )}

                    <MediaFilters
                        sortBy={sortBy}
                        onSortChange={handleSortBy}
                        sortOptions={["Default", "To Watch", "Watched", "Episodes", "User Rating", "Release Year", "TMDB Score", "IMDb Score", "Rotten Tomatoes", "Avg of All 3"]}
                        ratingsLoading={ratingsLoading}
                        streamingFilter={streamingFilter}
                        selectedProviders={selectedProviders}
                        onSelectAllStreaming={() => {
                            if (streamingFilter.length === selectedProviders.length && selectedProviders.length > 0) setStreamingFilter([]);
                            else setStreamingFilter(selectedProviders);
                        }}
                        onStreamingFilterToggle={(p) => setStreamingFilter(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])}
                        streamingFilterButtonText={streamingFilter.length === 0 || streamingFilter.length === selectedProviders.length ? "All" : streamingFilter.length === 1 ? streamingFilter[0] : `${streamingFilter.length} Selected`}
                        onImport={() => { setShowImportModal(true); setImportText(""); setImportStatus(""); }}
                        onExport={exportVault}
                        onEditProviders={() => setShowStreamingModal(true)}
                        onEditSites={() => setShowSitesModal(true)}
                        onRefresh={handleRefreshVault}
                        isRefreshing={isRefreshing}
                        refreshStatus={refreshStatus}
                        onClear={() => setShowClearModal(true)}
                        onDeleteVault={() => setShowDeleteVaultModal(true)}
                        isCustomVault={!!listId}
                        anyItems={shows.length > 0}
                        addLabel="Add TV Show"
                        addLink="./searchtv"
                        onGetRecommendations={() => navigate(`/vaultrecommendations?type=tv${listId ? `&list=${listId}` : ''}`)}
                        recommendDisabled={shows.length === 0}
                        onAniListSyncList={handleAniListSync}
                        isAniListSyncing={isAniListSyncing}
                        anilistSyncStatus={anilistSyncStatus}
                        anilistSyncResult={anilistSyncResult}
                        listName={listName}
                        anilistUsername={anilistUsername}
                        anilistSaveUsername={saveAniListUsername}
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                    />

                    {!uid ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">Sign in required</p>
                            <h2 className="vv-empty-title">Sign in to open your vault</h2>
                            <p className="vv-empty-copy">
                                Vaults are stored under your Google account. Sign in from the top bar to load your saved TV shows.
                            </p>
                        </div>
                    ) : shows.length === 0 ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No records</p>
                            <h2 className="vv-empty-title">This vault is empty</h2>
                            <p className="vv-empty-copy">
                                Search TMDB for a series and save it here, or paste a plain-text list with Import Vault.
                            </p>
                            <a href="/searchtv" className="vv-btn vv-btn--primary">Search TV Shows</a>
                        </div>
                    ) : searchFilteredShows.length === 0 ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No matches</p>
                            <h2 className="vv-empty-title">No titles match these filters</h2>
                            <p className="vv-empty-copy">Clear the search box or reset the service filter to see all {shows.length} records.</p>
                        </div>
                    ) : (
                        <div className="vv-ledger">
                            <div className="vv-ledger-head" aria-hidden="true">
                                <span>No.</span>
                                <span>Poster</span>
                                <span>Title</span>
                                <span>Scores</span>
                                <span>Actions</span>
                            </div>
                            {searchFilteredShows.map((show, index) => (
                                <MediaCard
                                    key={show.id}
                                    item={show}
                                    type="tv"
                                    watchSites={watchSites}
                                    selectedProviders={selectedProviders}
                                    getProviderLogo={getProviderLogo}
                                    handleToggleWatched={handleToggleWatched}
                                    handleDeleteClick={handleDeleteClick}
                                    handleMoveClick={handleMoveClick}
                                    toComponentB={(s) => navigate('/recommendedshows', { state: s })}
                                    openWatchSite={(n, s) => window.open(`${s.url}${n.replace(/ /g, s.format)}`, '_blank')}
                                    ratings={ratings}
                                    index={index}
                                />
                            ))}
                        </div>
                    )}

                    <ExportModal show={showExportModal} onHide={() => setShowExportModal(false)} exportText={exportText} listName={listName} />
                    <ImportModal show={showImportModal} onHide={() => setShowImportModal(false)} importText={importText} setImportText={setImportText} onImport={handleImportVault} isImporting={isImporting} importStatus={importStatus} listName={listName} type="tv" />
                    <RatingModal show={showRatingModal} onHide={() => setShowRatingModal(false)} onSave={handleSaveRating} itemName={showToRate?.name} type="tv" />
                    <ClearVaultModal show={showClearModal} onHide={() => setShowClearModal(false)} onConfirm={handleClear} listName={listName} />
                    <DeleteVaultModal show={showDeleteVaultModal} onHide={() => setShowDeleteVaultModal(false)} onConfirm={handleDeleteVault} listName={listName} />
                    <EditStreamingServices show={showStreamingModal} onHide={() => setShowStreamingModal(false)} availableProviders={availableProviders} selectedProviders={selectedProviders} onSave={handleSaveProviders} />
                    <EditWatchSites show={showSitesModal} onHide={() => setShowSitesModal(false)} watchSites={watchSites} onSave={handleSaveSites} />
                    <RemoveMediaModal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} onConfirm={handleConfirmDelete} itemName={showToDelete?.name} type="tv" />
                    <MoveToVaultModal show={showMoveModal} onHide={() => setShowMoveModal(false)} onConfirm={handleConfirmMove} itemName={itemToMove?.name} type="tv" destinations={moveDestinations} moving={isMoving} />

                    {moveMessage && <div className="vv-toast" role="status">{moveMessage}</div>}
                    <a href="./searchtv" className="vv-floating-add" aria-label="Add TV Show" title="Add TV Show">+</a>
                    <ScrollControls />
                    <Footer />
                </>
            )}
        </div>
    );
};

export default Tvshows;