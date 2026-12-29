import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { auth, db } from "../utils/firebase"
import { ref, push, get } from "firebase/database";
import { useLocation } from "react-router-dom";
import Footer from "./Footer";
import MovieCardGrid from "../components/MovieCardGrid";
import LoadingCardGrid from "../components/LoadingCardGrid";
import useMediaRatings from "../hooks/useMediaRatings";


const SearchTV = () => {
    const location = useLocation();
    const [searchQuery, setSearchQuery] = useState(location.state?.query || "");
    const [searchResults, setSearchResults] = useState([]);
    const [addedShows, setAddedShows] = useState({});
    const inputRef = useRef(null);
    const [customVaults, setCustomVaults] = useState([]);
    const [genres, setGenres] = useState([]);
    const [tvRatings, setTvRatings] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [error, setError] = useState("");
    const [selectedGenre, setSelectedGenre] = useState("");

    // Cross-source ratings (TMDB / IMDb / Rotten Tomatoes) for the result cards
    const { ratings } = useMediaRatings(searchResults);

    // Auto-search if query is passed from navigation
    useEffect(() => {
        if (location.state?.query && location.state.query.trim()) {
            const searchTV = async () => {
                const query = location.state.query.trim();
                setIsLoading(true);
                setHasSearched(true);
                setError("");
                setSearchResults([]);
                setCurrentPage(1);
                try {
                    const response = await axios.get(`https://api.themoviedb.org/3/search/tv`, {
                        params: {
                            api_key: process.env.REACT_APP_API_KEY,
                            query: query,
                            page: 1
                        }
                    });
                    setSearchResults(response.data.results || []);
                    setTotalPages(response.data.total_pages || 1);
                } catch (error) {
                    console.error('Error searching TV shows:', error);
                    setSearchResults([]);
                    setError('TMDB search failed for this query. Check your connection and retry.');
                } finally {
                    setIsLoading(false);
                }
            };
            searchTV();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.state]);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                const uid = user.uid;
                if (uid) {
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
                // No uid to set
            }
        });
        return () => unsubscribe();
    }, []);

    // Fetch genres
    useEffect(() => {
        const fetchGenres = async () => {
            try {
                const response = await axios.get(`https://api.themoviedb.org/3/genre/tv/list?language=en`, {
                    params: {
                        api_key: process.env.REACT_APP_API_KEY,
                    }
                });
                setGenres(response.data.genres);
            } catch (error) {
                console.error('Error fetching genres:', error);
            }
        };
        fetchGenres();
    }, []);

    // Fetch ratings for TV shows
    useEffect(() => {
        const fetchRatings = async () => {
            const showsToFetch = searchResults.filter(s => !tvRatings[s.id]);
            if (showsToFetch.length === 0) return;

            const newRatings = { ...tvRatings };

            // Fetch ratings in parallel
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

        if (searchResults.length > 0) {
            fetchRatings();
        }
    }, [searchResults]); // eslint-disable-line react-hooks/exhaustive-deps

    const searchTV = async () => {
        if (!searchQuery.trim()) return;
        setIsLoading(true);
        setHasSearched(true);
        setError("");
        setSearchResults([]);
        setCurrentPage(1);
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/search/tv`, {
                params: {
                    api_key: `${process.env.REACT_APP_API_KEY}`,
                    query: searchQuery,
                    page: 1
                }
            });
            setSearchResults(response.data.results);
            setTotalPages(response.data.total_pages);
        } catch (error) {
            console.error('Error fetching shows:', error);
            setError('TMDB search request failed. Check your connection and try again.');
        }
        setIsLoading(false);
    };

    const loadMoreTV = async () => {
        if (currentPage >= totalPages) return;
        setIsFetchingMore(true);
        setError("");
        const nextPage = currentPage + 1;
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/search/tv`, {
                params: {
                    api_key: `${process.env.REACT_APP_API_KEY}`,
                    query: searchQuery,
                    page: nextPage
                }
            });
            setSearchResults(prev => [...prev, ...response.data.results]);
            setCurrentPage(nextPage);
        } catch (error) {
            console.error('Error fetching more shows:', error);
            setError('Could not load the next page of TMDB results. Try again.');
        }
        setIsFetchingMore(false);
    };

    const handleSearch = () => {
        searchTV();
    };


    const handleAddTVShow = async (tvshow, listId = null) => {
        //Getting general tv show details
        const detailsResponse = await fetch(`https://api.themoviedb.org/3/tv/${tvshow.id}?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!detailsResponse.ok) {
            throw new Error('Failed to fetch tvshow details');
        }
        const showDetails = await detailsResponse.json();

        const genreString = showDetails.genres
            .map(genre => genre.name)
            .join(' • ');

        //Getting age rating
        const ratingResponse = await fetch(`https://api.themoviedb.org/3/tv/${tvshow.id}/content_ratings?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!ratingResponse.ok) {
            throw new Error('Failed to fetch tvshow details');
        }
        const showRating = await ratingResponse.json();
        let certificationForUS = null;
        const results = showRating.results;
        for (const result of results) {
            if (result.iso_3166_1 === "US") {
                certificationForUS = result.rating;
                break;
            }
        }

        //Getting streaming providers
        const providersResponse = await fetch(`https://api.themoviedb.org/3/tv/${tvshow.id}/watch/providers?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!providersResponse.ok) {
            throw new Error('Failed to fetch tvshow details');
        }
        const showProviders = await providersResponse.json();
        let providerNames = [];
        if (showProviders.results.US && showProviders.results.US.flatrate) {
            const flatrateProviders = showProviders.results.US.flatrate;
            providerNames = flatrateProviders.map(provider => provider.provider_name);
        }

        //Saving show to user's database
        const uid = auth.currentUser.uid;
        if (uid) {
            const listPath = listId
                ? `users/${uid}/customwatchlists/${listId}/items`
                : `users/${uid}/defaultwatchlists/tvshows/items`;
            const userShowListRef = ref(db, listPath);
            push(userShowListRef, {
                tvshowtitle: tvshow.name,
                tvshowid: tvshow.id,
                watched: false,
                providers: providerNames,
                agerating: certificationForUS,
                voteaverage: tvshow.vote_average,
                numepisodes: showDetails.number_of_episodes,
                genres: genreString,
                first_air_date: showDetails.first_air_date,
                poster_path: tvshow.poster_path || ''
            })
                .then(() => {
                    console.log('tvshow added successfully!');
                    const destVaultName = listId ? (customVaults.find(v => v.id === listId)?.name || 'Custom Vault') : 'TV Shows (Default)';
                    setAddedShows({ ...addedShows, [tvshow.id]: { watched: false, vaultName: destVaultName } });
                })
                .catch((error) => {
                    console.error('Error adding tvshow:', error);
                });
        } else {
            console.error('User is not signed in!');
        }
    };

    const handleInputFocus = () => {
        inputRef.current.select();
    };

    const visibleResults = selectedGenre
        ? searchResults.filter(show => show.genre_ids?.includes(Number(selectedGenre)))
        : searchResults;
    const selectedGenreName = genres.find(genre => String(genre.id) === selectedGenre)?.name;
    const showNoResults = hasSearched && !error && visibleResults.length === 0;

    return (
        <div className="vv-page">
            <header className="vv-page-head vv-enter">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Search TMDB</p>
                    <h1 className="vv-page-title">Search TV Shows</h1>
                    <p className="vv-page-subtitle">Find a film or series by title and save it to a vault.</p>
                </div>
                <span className="vv-page-count">
                    {isLoading
                        ? 'Searching…'
                        : hasSearched
                            ? `${visibleResults.length} ${visibleResults.length === 1 ? 'result' : 'results'}`
                            : 'Ready to search'}
                </span>
            </header>

            <form
                className="vv-toolbar"
                onSubmit={(event) => {
                    event.preventDefault();
                    handleSearch();
                }}
            >
                <input
                    type="text"
                    className="vv-input vv-toolbar-search"
                    placeholder="Enter a TV show title…"
                    aria-label="TV show title"
                    ref={inputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={handleInputFocus}
                />
                <select
                    className="vv-input vv-select"
                    aria-label="Filter results by genre"
                    value={selectedGenre}
                    onChange={(e) => setSelectedGenre(e.target.value)}
                >
                    <option value="">All genres</option>
                    {genres.map(genre => (
                        <option key={genre.id} value={genre.id}>{genre.name}</option>
                    ))}
                </select>
                <button type="submit" className="vv-btn vv-btn--primary">Search</button>
            </form>

            {error && (
                <div className="vv-error-banner" role="alert">
                    {error}{' '}
                    <button type="button" className="vv-btn--link" onClick={handleSearch}>Retry</button>
                </div>
            )}

            {isLoading && <LoadingCardGrid note="Searching TMDB for TV shows…" cards={4} />}

            {!isLoading && !hasSearched && (
                <div className="vv-empty">
                    <p className="vv-kicker">Start a search</p>
                    <h2 className="vv-empty-title">Search the TV catalogue</h2>
                    <p className="vv-empty-copy">
                        Type a title to search TMDB, optionally narrow results by genre, and choose a vault to save it to.
                    </p>
                </div>
            )}

            {!isLoading && showNoResults && (
                <div className="vv-empty">
                    <p className="vv-kicker">No matches</p>
                    <h2 className="vv-empty-title">
                        No TV shows matched "{searchQuery.trim()}"{selectedGenreName ? ` in ${selectedGenreName}` : ''}
                    </h2>
                    <p className="vv-empty-copy">
                        Check the spelling, try another title, or select All genres to widen the results.
                    </p>
                </div>
            )}

            {!isLoading && visibleResults.length > 0 && (
                <>
                    <MovieCardGrid
                        movies={visibleResults}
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

                    {currentPage < totalPages && (
                        <div className="vv-status-note">
                            <button
                                type="button"
                                className="vv-btn"
                                onClick={loadMoreTV}
                                disabled={isFetchingMore}
                            >
                                {isFetchingMore ? 'Loading more…' : 'Load more results'}
                            </button>
                        </div>
                    )}
                </>
            )}
            <Footer />
        </div>
    );
};

export default SearchTV;