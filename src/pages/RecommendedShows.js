import { useLocation } from 'react-router-dom';
import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { auth, db } from "../utils/firebase"
import { ref, push, get } from "firebase/database";
import Footer from "./Footer";
import MovieCardGrid from "../components/MovieCardGrid";
import useMediaRatings from "../hooks/useMediaRatings";

const RecommendedShows = () => {
    const [searchResults, setSearchResults] = useState([]);
    const [addedShows, setAddedShows] = useState({});
    const location = useLocation();
    const [customVaults, setCustomVaults] = useState([]);
    const [genres, setGenres] = useState([]);
    const [tvRatings, setTvRatings] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const [error, setError] = useState("");

    // Cross-source ratings (TMDB / IMDb / Rotten Tomatoes) for the result cards
    const { ratings } = useMediaRatings(searchResults);

    const searchShow = useCallback(async () => {
        if (!location.state?.tvshowid && !location.state?.id) return;
        setIsLoading(true);
        setError("");
        setSearchResults([]);
        setCurrentPage(1);
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/tv/${location.state.tvshowid || location.state.id}/recommendations`, {
                params: {
                    api_key: process.env.REACT_APP_API_KEY,
                    page: 1
                }
            });
            setSearchResults(response.data.results);
            setTotalPages(response.data.total_pages);
        } catch (error) {
            console.error('Error fetching tv shows:', error);
            setError('Could not load TV show recommendations from TMDB.');
        }
        setIsLoading(false);
    }, [location.state?.tvshowid, location.state?.id]);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                const uid = user.uid;
                if (uid) {
                    searchShow();
                    const addedShowsData = {};

                    try {
                        const path = `users/${uid}/defaultwatchlists/tvshows/items`;
                        const snap = await get(ref(db, path));
                        if (snap.exists()) {
                            Object.values(snap.val()).forEach(s => { if (s.tvshowid) addedShowsData[s.tvshowid] = { watched: !!s.watched, vaultName: 'TV Shows (Default)' }; });
                        }
                    } catch (error) {
                        console.error('Error fetching user tv shows:', error);
                    }

                    // Fetch custom vaults
                    try {
                        const vaultsRef = ref(db, `users/${uid}/customwatchlists`);
                        const snapshot = await get(vaultsRef);
                        const tvLists = {};

                        if (snapshot.exists()) {
                            const data = snapshot.val();
                            for (const key of Object.keys(data)) {
                                if (data[key].type === 'tvshows') {
                                    tvLists[key] = { id: key, ...data[key] };
                                    if (data[key].items) {
                                        Object.values(data[key].items).forEach(s => { if (s.tvshowid) addedShowsData[s.tvshowid] = { watched: !!s.watched, vaultName: data[key].name || 'Custom Vault' }; });
                                    }
                                }
                            }
                        }

                        setCustomVaults(Object.values(tvLists));
                    } catch (error) {
                        console.error('Error fetching custom vaults:', error);
                    }

                    setAddedShows(addedShowsData);
                }
            }
        });
        return () => unsubscribe();
    }, [searchShow]);

    // Fetch genres
    useEffect(() => {
        const fetchGenres = async () => {
            try {
                const response = await axios.get(`https://api.themoviedb.org/3/genre/tv/list?language=en`, {
                    params: { api_key: process.env.REACT_APP_API_KEY }
                });
                setGenres(response.data.genres);
            } catch (error) {
                console.error('Error fetching genres:', error);
            }
        };
        fetchGenres();
    }, []);

    // Fetch ratings for recommended shows
    useEffect(() => {
        const fetchRatings = async () => {
            const showsToFetch = searchResults.filter(s => !tvRatings[s.id]);
            if (showsToFetch.length === 0) return;

            const newRatings = { ...tvRatings };
            for (let i = 0; i < showsToFetch.length; i += 5) {
                const batch = showsToFetch.slice(i, i + 5);
                const promises = batch.map(async (show) => {
                    try {
                        const response = await axios.get(
                            `https://api.themoviedb.org/3/tv/${show.id}/content_ratings`,
                            { params: { api_key: process.env.REACT_APP_API_KEY } }
                        );
                        const usRating = response.data.results.find(r => r.iso_3166_1 === 'US');
                        return { id: show.id, rating: usRating ? usRating.rating : 'NR' };
                    } catch {
                        return { id: show.id, rating: 'NR' };
                    }
                });
                const results = await Promise.all(promises);
                results.forEach(r => { newRatings[r.id] = r.rating; });
            }
            setTvRatings(newRatings);
        };
        if (searchResults.length > 0) fetchRatings();
    }, [searchResults]); // eslint-disable-line react-hooks/exhaustive-deps



    const loadMoreShows = async () => {
        if (currentPage >= totalPages) return;
        setIsFetchingMore(true);
        setError("");
        const nextPage = currentPage + 1;
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/tv/${location.state.tvshowid || location.state.id}/recommendations`, {
                params: {
                    api_key: process.env.REACT_APP_API_KEY,
                    page: nextPage
                }
            });
            setSearchResults(prev => [...prev, ...response.data.results]);
            setCurrentPage(nextPage);
        } catch (error) {
            console.error('Error fetching more tv shows:', error);
            setError('Could not load more recommendations from TMDB.');
        }
        setIsFetchingMore(false);
    };

    const handleAddTVShow = async (tvshow, listId = null) => {
        const detailsRes = await axios.get(`https://api.themoviedb.org/3/tv/${tvshow.id}`, {
            params: { api_key: process.env.REACT_APP_API_KEY }
        });
        const showDetails = detailsRes.data;
        const genreString = showDetails.genres.map(g => g.name).join(' • ');

        const ratingsRes = await axios.get(`https://api.themoviedb.org/3/tv/${tvshow.id}/content_ratings`, {
            params: { api_key: process.env.REACT_APP_API_KEY }
        });
        const usRating = ratingsRes.data.results.find(r => r.iso_3166_1 === "US");

        const providersRes = await axios.get(`https://api.themoviedb.org/3/tv/${tvshow.id}/watch/providers`, {
            params: { api_key: process.env.REACT_APP_API_KEY }
        });
        let providerNames = [];
        if (providersRes.data.results.US && providersRes.data.results.US.flatrate) {
            providerNames = providersRes.data.results.US.flatrate.map(p => p.provider_name);
        }

        const uid = auth.currentUser.uid;
        if (uid) {
            const listPath = listId
                ? `users/${uid}/customwatchlists/${listId}/items`
                : `users/${uid}/defaultwatchlists/tvshows/items`;
            await push(ref(db, listPath), {
                tvshowtitle: tvshow.name,
                tvshowid: tvshow.id,
                watched: false,
                providers: providerNames,
                agerating: usRating ? usRating.rating : null,
                voteaverage: tvshow.vote_average,
                numepisodes: showDetails.number_of_episodes,
                genres: genreString,
                first_air_date: showDetails.first_air_date,
                poster_path: tvshow.poster_path || ''
            });
            const destVaultName = listId ? (customVaults.find(v => v.id === listId)?.name || 'Custom Vault') : 'TV Shows (Default)';
            setAddedShows({ ...addedShows, [tvshow.id]: { watched: false, vaultName: destVaultName } });
        }
    };

    return (
        <div className="vv-page">
            <header className="vv-page-head">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Recommendations</p>
                    <h1 className="vv-page-title">Similar to {location.state?.name || location.state?.title}</h1>
                    <p className="vv-page-subtitle">TMDB recommendations for this TV show; add any result to a vault from its card.</p>
                </div>
                <span className="vv-page-count">{isLoading ? 'Loading…' : `${searchResults.length} results`}</span>
            </header>

            {isLoading ? (
                <>
                    <p className="vv-loading-note">Loading TMDB recommendations…</p>
                    <div className="vv-skeleton">
                        {[0, 1, 2, 3].map(i => (
                            <div className="vv-skeleton-row" key={i}>
                                <div className="vv-skeleton-poster" />
                                <div className="vv-skeleton-lines">
                                    <div className="vv-skeleton-line vv-skeleton-line--title" />
                                    <div className="vv-skeleton-line" />
                                    <div className="vv-skeleton-line vv-skeleton-line--short" />
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            ) : (
                <>
                    {error && (
                        <div className="vv-error-banner" role="alert">
                            {error}{' '}
                            <button className="vv-btn--link" onClick={searchResults.length > 0 ? loadMoreShows : searchShow}>Retry</button>
                        </div>
                    )}

                    {searchResults.length === 0 && !error ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No matches</p>
                            <h2 className="vv-empty-title">No recommendations available</h2>
                            <p className="vv-empty-copy">TMDB returned no similar shows for this title, or no TV show was passed to this page. Search TMDB to pick another show.</p>
                            <a href="/searchtv" className="vv-btn vv-btn--primary">Search TV Shows</a>
                        </div>
                    ) : (
                        <>
                            <div id="recs-results">
                                <MovieCardGrid
                                    key="results"
                                    movies={searchResults}
                                    genres={genres}
                                    movieRatings={tvRatings}
                                    ratings={ratings}
                                    addedMovies={addedShows}
                                    customVaults={customVaults}
                                    handleAddMovie={handleAddTVShow}
                                    handleMoveTo={handleAddTVShow}
                                    defaultVaultName="TV Shows (Default)"
                                    loading={isLoading}
                                />
                            </div>

                            {searchResults.length > 0 && currentPage < totalPages && (
                                <div className="vv-toolbar">
                                    <button
                                        className="vv-btn"
                                        onClick={loadMoreShows}
                                        disabled={isFetchingMore}
                                    >
                                        {isFetchingMore ? 'Loading more…' : 'Load More Recommendations'}
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                    <Footer />
                </>
            )}
        </div>
    );
};

export default RecommendedShows;