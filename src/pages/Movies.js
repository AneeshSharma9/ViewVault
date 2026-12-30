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
import MediaFilters from "../components/MediaFilters";
import EditWatchSites from "../components/EditWatchSites";
import EditStreamingServices from "../components/EditStreamingServices";
import ScrollControls from "../components/ScrollControls";
import MoveToVaultModal from "../components/MoveToVaultModal";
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

const Movies = () => {
    const [searchParams] = useSearchParams();
    const listId = searchParams.get('list');
    const navigate = useNavigate();

    const {
        items: movies,
        filteredItems: filteredMovies,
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
    } = useVault('movie', listId);

    // Cross-source ratings (TMDB / IMDb / Rotten Tomatoes) for the vault cards
    // and score-based sorting. Resolved from all items so sorting stays stable
    // when the streaming or search filters change.
    const { ratings, loading: ratingsLoading } = useMediaRatings(movies);
    const scoredMovies = useMemo(
        () => sortByScore(filteredMovies, ratings, sortBy),
        [filteredMovies, ratings, sortBy]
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
    const [showDeleteMovieModal, setShowDeleteMovieModal] = useState(false);
    const [movieToDelete, setMovieToDelete] = useState(null);
    const [showRatingModal, setShowRatingModal] = useState(false);
    const [movieToRate, setMovieToRate] = useState(null);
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

    // Vaults a movie can move to: default movie vault (unless we're in it) + custom movie vaults
    const moveDestinations = [
        ...(listId ? [{ id: null, name: "Movies", icon: "🎬" }] : []),
        ...customVaults
            .filter(v => v.type === 'movies' && v.id !== listId)
            .map(v => ({ id: v.id, name: v.name, icon: '📁' }))
    ];

    const handleMoveClick = (item) => {
        setItemToMove(item);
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
            : "Movies";
        if (result.ok) {
            setMoveMessage(`Moved "${itemToMove.name}" to ${destName}!`);
        } else if (result.reason === 'exists') {
            setMoveMessage(`"${itemToMove.name}" is already in ${destName}.`);
        } else {
            setMoveMessage("Failed to move movie. Please try again.");
        }
        setItemToMove(null);
        setTimeout(() => setMoveMessage(""), 4000);
    };

    // Filter movies by search query
    const searchFilteredMovies = searchQuery.trim()
        ? scoredMovies.filter(movie =>
            movie.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
        : scoredMovies;

    const getProviderLogo = (providerName) => {
        const provider = availableProviders.find(p => p.provider_name === providerName);
        return provider?.logo_path ? `https://image.tmdb.org/t/p/w45${provider.logo_path}` : null;
    };

    const handleToggleWatched = (movie, watched) => {
        if (!watched) {
            setMovieToRate(movie);
            setShowRatingModal(true);
        } else {
            baseToggleWatched(movie, true);
        }
    };

    const handleSaveRating = async (ratingVal) => {
        if (!movieToRate) return;
        await baseToggleWatched(movieToRate, false, ratingVal);
        setShowRatingModal(false);
        setMovieToRate(null);
    };

    const handleDeleteClick = (movie) => {
        setMovieToDelete(movie);
        setShowDeleteMovieModal(true);
    };

    const handleConfirmDeleteMovie = async () => {
        if (movieToDelete) {
            await handleDelete(movieToDelete.id);
            setShowDeleteMovieModal(false);
            setMovieToDelete(null);
        }
    };

    const handleDeleteVault = async () => {
        if (!listId || !uid) return;
        try {
            const vaultRef = ref(db, `users/${uid}/customwatchlists/${listId}`);
            await remove(vaultRef);
            setShowDeleteVaultModal(false);
            navigate('/movies');
        } catch (error) {
            console.error('Error deleting vault:', error);
        }
    };

    const handleRefreshVault = async () => {
        if (movies.length === 0 || isRefreshing) return;
        setIsRefreshing(true);
        setRefreshStatus("Starting refresh...");

        for (let i = 0; i < movies.length; i++) {
            const movie = movies[i];
            setRefreshStatus(`Refreshing ${i + 1}/${movies.length}: ${movie.name}`);
            try {
                const detailsResponse = await axios.get(`https://api.themoviedb.org/3/movie/${movie.movieid}`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                const movieDetails = detailsResponse.data;
                const genreString = movieDetails.genres.map(genre => genre.name).join(' • ');

                const ratingResponse = await axios.get(`https://api.themoviedb.org/3/movie/${movie.movieid}/release_dates`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                let certificationForUS = null;
                const releaseDates = ratingResponse.data.results.find(r => r.iso_3166_1 === "US");
                if (releaseDates) certificationForUS = releaseDates.release_dates[0]?.certification;

                const providersResponse = await axios.get(`https://api.themoviedb.org/3/movie/${movie.movieid}/watch/providers`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                let providerNames = [];
                if (providersResponse.data.results.US?.flatrate) {
                    providerNames = providersResponse.data.results.US.flatrate.map(p => p.provider_name);
                }

                const imdbResponse = await axios.get(`https://api.themoviedb.org/3/movie/${movie.movieid}/external_ids`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });

                const movieRef = ref(db, `${listId ? `users/${uid}/customwatchlists/${listId}` : `users/${uid}/defaultwatchlists/movies`}/items/${movie.id}`);
                await update(movieRef, {
                    movietitle: movieDetails.title,
                    runtime: movieDetails.runtime,
                    providers: providerNames,
                    agerating: certificationForUS,
                    voteaverage: movieDetails.vote_average,
                    genres: genreString,
                    releaseyear: movieDetails.release_date?.substring(0, 4),
                    imdbid: imdbResponse.data.imdb_id,
                    poster_path: movieDetails.poster_path
                });
            } catch (error) {
                console.error(`Error refreshing "${movie.name}":`, error);
            }
        }
        setRefreshStatus("");
        setIsRefreshing(false);
        refreshData(true);
    };

    const handleAniListSync = async (username = ANILIST_USER) => {
        if (!uid || isAniListSyncing) return;
        setIsAniListSyncing(true);
        setAnilistSyncStatus("Syncing with AniList...");
        try {
            const result = await syncAnilistToVault({
                uid,
                listId,
                type: 'movie',
                username,
                tmdbApiKey: process.env.REACT_APP_API_KEY,
                existingTmdbIds: new Set((movies || []).map(m => m.movieid).filter(id => id != null).map(String)),
                existingItems: (movies || []).filter(m => m.movieid != null).map(m => ({ id: m.id, tmdbId: m.movieid })),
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

    const escapeCsv = (value) => {
        const str = value == null ? "" : String(value);
        if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
        return str;
    };

    const buildLetterboxdCsv = (items) => {
        // Letterboxd import format: https://letterboxd.com/about/importing-data/
        // Rating10 expects integers 1-10; our ratings can be decimals, so round to nearest int.
        const header = ["Title", "Year", "imdbID", "tmdbID", "Rating10"];
        const rows = items.map((m) => {
            let rating = "";
            if (m.user_rating != null && m.user_rating !== "") {
                const n = Math.round(Number(m.user_rating));
                if (Number.isFinite(n) && n >= 1 && n <= 10) rating = String(n);
            }
            return [
                escapeCsv(m.name || ""),
                escapeCsv(m.releaseyear || ""),
                escapeCsv(m.imdbid || ""),
                escapeCsv(m.movieid || ""),
                escapeCsv(rating)
            ].join(",");
        });
        return [header.join(","), ...rows].join("\n");
    };

    const exportVault = () => {
        const content = movies.map(m => `${m.name}${m.releaseyear ? ` (${m.releaseyear})` : ""} ${m.watched ? "[x]" : "[]"}${m.user_rating ? ` {${m.user_rating}}` : ""}`).join("\n");
        setExportText(content);
        setShowExportModal(true);
    };

    const letterboxdWatchedCsv = useMemo(() => {
        const watched = movies.filter((m) => m.watched);
        return watched.length > 0 ? buildLetterboxdCsv(watched) : "";
    }, [movies]);

    const letterboxdWatchlistCsv = useMemo(() => {
        const unwatched = movies.filter((m) => !m.watched);
        return unwatched.length > 0 ? buildLetterboxdCsv(unwatched) : "";
    }, [movies]);

    const handleImportVault = async () => {
        if (!importText.trim()) return;
        setIsImporting(true);
        setImportStatus("Importing...");
        const lines = importText.split("\n").filter(l => l.trim());
        const existingIds = movies.map(m => m.movieid);
        let addedCount = 0;
        let skippedCount = 0;

        for (const line of lines) {
            const match = line.match(/^(.+?)\s*(?:\((\d{4})\))?\s*(?:\[(x?)\])?\s*(?:\{([\d.]+)\})?$/);
            if (!match) continue;
            const [, title, year, watched, rating] = match;

            try {
                const searchRes = await axios.get(`https://api.themoviedb.org/3/search/movie`, {
                    params: { api_key: process.env.REACT_APP_API_KEY, query: title, year }
                });
                const movie = searchRes.data.results[0];
                if (!movie) continue;

                if (existingIds.includes(movie.id)) {
                    skippedCount++;
                    continue;
                }

                const detailsRes = await axios.get(`https://api.themoviedb.org/3/movie/${movie.id}`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                const providersRes = await axios.get(`https://api.themoviedb.org/3/movie/${movie.id}/watch/providers`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                const imdbRes = await axios.get(`https://api.themoviedb.org/3/movie/${movie.id}/external_ids`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });

                const movieRef = ref(db, `${listId ? `users/${uid}/customwatchlists/${listId}` : `users/${uid}/defaultwatchlists/movies`}/items`);
                await push(movieRef, {
                    movietitle: movie.title,
                    movieid: movie.id,
                    watched: !!watched,
                    runtime: detailsRes.data.runtime,
                    providers: providersRes.data.results.US?.flatrate?.map(p => p.provider_name) || [],
                    voteaverage: movie.vote_average,
                    genres: detailsRes.data.genres.map(g => g.name).join(' • '),
                    releaseyear: detailsRes.data.release_date?.substring(0, 4),
                    imdbid: imdbRes.data.imdb_id,
                    user_rating: rating ? parseFloat(rating) : null,
                    poster_path: movie.poster_path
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
            <header className="vv-page-head vv-enter">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Movie vault</p>
                    <h1 className="vv-page-title">{listName || "Movie Vault"}</h1>
                    <p className="vv-page-subtitle">Track watched titles, your ratings, and scores across TMDB, IMDb and Rotten Tomatoes.</p>
                </div>
                <span className="vv-page-count">{loading ? 'Loading…' : `${movies.length} records`}</span>
            </header>

            <MediaFilters
                sortBy={sortBy}
                onSortChange={handleSortBy}
                sortOptions={["Default", "To Watch", "Watched", "Runtime", "User Rating", "Release Year", "TMDB Score", "IMDb Score", "Rotten Tomatoes", "Avg of All 3"]}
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
                anyItems={movies.length > 0}
                addLabel="Add Movie"
                addLink="./searchmovie"
                onGetRecommendations={() => navigate(`/vaultrecommendations?type=movie${listId ? `&list=${listId}` : ''}`)}
                recommendDisabled={movies.length === 0}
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

            {loading ? (
                <LoadingLedger note="Loading movie vault records…" />
            ) : (
                <>
                    {error && (
                        <div className="vv-error-banner" role="alert">
                            {error}{' '}
                            <button className="vv-btn--link" onClick={() => refreshData(true)}>Retry</button>
                        </div>
                    )}

                    {!uid ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">Sign in required</p>
                            <h2 className="vv-empty-title">Sign in to open your vault</h2>
                            <p className="vv-empty-copy">
                                Vaults are stored under your Google account. Sign in from the top bar to load your saved movies.
                            </p>
                        </div>
                    ) : movies.length === 0 ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No records</p>
                            <h2 className="vv-empty-title">This vault is empty</h2>
                            <p className="vv-empty-copy">
                                Search TMDB for a movie and save it here, or paste a plain-text list with Import Vault.
                            </p>
                            <a href="/searchmovie" className="vv-btn vv-btn--primary">Search Movies</a>
                        </div>
                    ) : searchFilteredMovies.length === 0 ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No matches</p>
                            <h2 className="vv-empty-title">No titles match these filters</h2>
                            <p className="vv-empty-copy">Clear the search box or reset the service filter to see all {movies.length} records.</p>
                        </div>
                    ) : (
                        <div className="vv-ledger vv-enter">
                            <div className="vv-ledger-head" aria-hidden="true">
                                <span>No.</span>
                                <span>Poster</span>
                                <span>Title</span>
                                <span>Scores</span>
                                <span>Actions</span>
                            </div>
                            {searchFilteredMovies.map((movie, index) => (
                                <MediaCard
                                    key={movie.id}
                                    item={movie}
                                    type="movie"
                                    watchSites={watchSites}
                                    selectedProviders={selectedProviders}
                                    getProviderLogo={getProviderLogo}
                                    handleToggleWatched={handleToggleWatched}
                                    handleDeleteClick={handleDeleteClick}
                                    handleMoveClick={handleMoveClick}
                                    toComponentB={(m) => navigate('/recommendedmovies', { state: m })}
                                    openWatchSite={(n, s) => window.open(`${s.url}${n.replace(/ /g, s.format)}`, '_blank')}
                                    toImdbParentsGuide={(id) => window.open(`https://www.imdb.com/title/${id}/parentalguide`, '_blank')}
                                    ratings={ratings}
                                    index={index}
                                />
                            ))}
                        </div>
                    )}

                    <ExportModal
                        show={showExportModal}
                        onHide={() => setShowExportModal(false)}
                        exportText={exportText}
                        listName={listName}
                        letterboxdWatchedCsv={letterboxdWatchedCsv}
                        letterboxdWatchlistCsv={letterboxdWatchlistCsv}
                    />
                    <ImportModal show={showImportModal} onHide={() => setShowImportModal(false)} importText={importText} setImportText={setImportText} onImport={handleImportVault} isImporting={isImporting} importStatus={importStatus} listName={listName} type="movies" />
                    <RatingModal show={showRatingModal} onHide={() => setShowRatingModal(false)} onSave={handleSaveRating} itemName={movieToRate?.name} type="movie" />
                    <ClearVaultModal show={showClearModal} onHide={() => setShowClearModal(false)} onConfirm={handleClear} listName={listName} />
                    <DeleteVaultModal show={showDeleteVaultModal} onHide={() => setShowDeleteVaultModal(false)} onConfirm={handleDeleteVault} listName={listName} />
                    <EditStreamingServices show={showStreamingModal} onHide={() => setShowStreamingModal(false)} availableProviders={availableProviders} selectedProviders={selectedProviders} onSave={handleSaveProviders} />
                    <EditWatchSites show={showSitesModal} onHide={() => setShowSitesModal(false)} watchSites={watchSites} onSave={handleSaveSites} />
                    <RemoveMediaModal show={showDeleteMovieModal} onHide={() => setShowDeleteMovieModal(false)} onConfirm={handleConfirmDeleteMovie} itemName={movieToDelete?.name} type="movie" />
                    <MoveToVaultModal show={showMoveModal} onHide={() => setShowMoveModal(false)} onConfirm={handleConfirmMove} itemName={itemToMove?.name} type="movie" destinations={moveDestinations} moving={isMoving} />

                    {moveMessage && <div className="vv-toast" role="status">{moveMessage}</div>}
                    <a href="./searchmovie" className="vv-floating-add" aria-label="Add Movie" title="Add Movie">+</a>
                    <ScrollControls />
                    <Footer />
                </>
            )}
        </div>
    );
};

export default Movies;
