import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { auth, db } from "../utils/firebase"
import { ref, push, get } from "firebase/database";
import { useLocation } from "react-router-dom";
import Footer from "./Footer";
import MovieCardGrid from "../components/MovieCardGrid";
import LoadingCardGrid from "../components/LoadingCardGrid";
import useMediaRatings from "../hooks/useMediaRatings";


const SearchMovie = () => {
    const location = useLocation();
    const [searchQuery, setSearchQuery] = useState(location.state?.query || "");
    const [searchResults, setSearchResults] = useState([]);
    const [addedMovies, setAddedMovies] = useState({});
    const inputRef = useRef(null);
    const [customVaults, setCustomVaults] = useState([]);
    const [genres, setGenres] = useState([]);
    const [movieRatings, setMovieRatings] = useState({});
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
            const searchMovie = async () => {
                const query = location.state.query.trim();
                setIsLoading(true);
                setHasSearched(true);
                setError("");
                setSearchResults([]);
                setCurrentPage(1);
                try {
                    const response = await axios.get(`https://api.themoviedb.org/3/search/movie`, {
                        params: {
                            api_key: process.env.REACT_APP_API_KEY,
                            query: query,
                            page: 1
                        }
                    });
                    setSearchResults(response.data.results || []);
                    setTotalPages(response.data.total_pages || 1);
                } catch (error) {
                    console.error('Error searching movies:', error);
                    setSearchResults([]);
                    setError('TMDB search failed for this query. Check your connection and retry.');
                } finally {
                    setIsLoading(false);
                }
            };
            searchMovie();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.state]);

    useEffect(() => {
        // Get user's already added movies from all vaults
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                const uid = user.uid;
                if (uid) {
                    const addedMoviesData = {};

                    try {
                        const path = `users/${uid}/defaultwatchlists/movies/items`;
                        const snap = await get(ref(db, path));
                        if (snap.exists()) {
                            Object.values(snap.val()).forEach(m => { if (m.movieid) addedMoviesData[m.movieid] = { watched: !!m.watched, vaultName: 'Movies (Default)' }; });
                        }
                    } catch (error) {
                        console.error('Error fetching default movies:', error);
                    }

                    // Fetch custom vaults
                    try {
                        const vaultsRef = ref(db, `users/${uid}/customwatchlists`);
                        const snapshot = await get(vaultsRef);
                        const movieLists = {};

                        if (snapshot.exists()) {
                            const data = snapshot.val();
                            for (const key of Object.keys(data)) {
                                if (data[key].type === 'movies') {
                                    movieLists[key] = { id: key, ...data[key] };
                                    if (data[key].items) {
                                        Object.values(data[key].items).forEach(m => { if (m.movieid) addedMoviesData[m.movieid] = { watched: !!m.watched, vaultName: data[key].name || 'Custom Vault' }; });
                                    }
                                }
                            }
                        }

                        setCustomVaults(Object.values(movieLists));
                    } catch (error) {
                        console.error('Error fetching custom vaults:', error);
                    }

                    setAddedMovies(addedMoviesData);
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
                const response = await axios.get(`https://api.themoviedb.org/3/genre/movie/list?language=en`, {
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

    // Fetch age ratings for search results
    useEffect(() => {
        const fetchRatings = async () => {
            const moviesToFetch = searchResults.filter(m => !movieRatings[m.id]);
            if (moviesToFetch.length === 0) return;

            const newRatings = { ...movieRatings };

            // Fetch ratings in parallel (batch of 5 at a time to avoid rate limiting)
            for (let i = 0; i < moviesToFetch.length; i += 5) {
                const batch = moviesToFetch.slice(i, i + 5);
                const promises = batch.map(async (movie) => {
                    try {
                        const response = await axios.get(
                            `https://api.themoviedb.org/3/movie/${movie.id}/release_dates`,
                            { params: { api_key: process.env.REACT_APP_API_KEY } }
                        );
                        const usRelease = response.data.results.find(r => r.iso_3166_1 === 'US');
                        if (usRelease) {
                            const certification = usRelease.release_dates.find(rd => rd.certification)?.certification;
                            return { id: movie.id, rating: certification || 'NR' };
                        }
                        return { id: movie.id, rating: 'NR' };
                    } catch {
                        return { id: movie.id, rating: 'NR' };
                    }
                });

                const results = await Promise.all(promises);
                results.forEach(r => { newRatings[r.id] = r.rating; });
            }

            setMovieRatings(newRatings);
        };

        if (searchResults.length > 0) {
            fetchRatings();
        }
    }, [searchResults]); // eslint-disable-line react-hooks/exhaustive-deps

    const searchMovie = async () => {
        if (!searchQuery.trim()) return;
        setIsLoading(true);
        setHasSearched(true);
        setError("");
        setSearchResults([]);
        setCurrentPage(1);
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/search/movie`, {
                params: {
                    api_key: `${process.env.REACT_APP_API_KEY}`,
                    query: searchQuery,
                    page: 1
                }
            });
            setSearchResults(response.data.results);
            setTotalPages(response.data.total_pages);
        } catch (error) {
            console.error('Error fetching movies:', error);
            setError('TMDB search request failed. Check your connection and try again.');
        }
        setIsLoading(false);
    };

    const loadMoreMovies = async () => {
        if (currentPage >= totalPages) return;
        setIsFetchingMore(true);
        setError("");
        const nextPage = currentPage + 1;
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/search/movie`, {
                params: {
                    api_key: `${process.env.REACT_APP_API_KEY}`,
                    query: searchQuery,
                    page: nextPage
                }
            });
            setSearchResults(prev => [...prev, ...response.data.results]);
            setCurrentPage(nextPage);
        } catch (error) {
            console.error('Error fetching more movies:', error);
            setError('Could not load the next page of TMDB results. Try again.');
        }
        setIsFetchingMore(false);
    };

    const handleSearch = () => {
        searchMovie();
    };

    const handleAddMovie = async (movie, listId = null) => {
        //Getting general movie details
        const detailsResponse = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!detailsResponse.ok) {
            throw new Error('Failed to fetch movie details');
        }
        const movieDetails = await detailsResponse.json();
        console.log(movieDetails);
        const genreString = movieDetails.genres
            .map(genre => genre.name)
            .join(' • ');
        console.log(genreString);

        //Getting age rating
        const ratingResponse = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}/release_dates?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!ratingResponse.ok) {
            throw new Error('Failed to fetch movie details');
        }
        const movieRating = await ratingResponse.json();
        let certificationForUS = null;
        const results = movieRating.results;
        for (const result of results) {
            if (result.iso_3166_1 === "US") {
                const releaseDates = result.release_dates;
                for (const releaseDate of releaseDates) {
                    if (releaseDate.certification) {
                        certificationForUS = releaseDate.certification;
                        break;
                    }
                }
                break;
            }
        }

        //Getting streaming providers
        const providersResponse = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}/watch/providers?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!providersResponse.ok) {
            throw new Error('Failed to fetch movie details');
        }
        const movieProviders = await providersResponse.json();
        let providerNames = [];
        if (movieProviders.results.US && movieProviders.results.US.flatrate) {
            const flatrateProviders = movieProviders.results.US.flatrate;
            providerNames = flatrateProviders.map(provider => provider.provider_name);
        }

        //Getting imdb id from tmdb id
        const imdbResponse = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}/external_ids?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!imdbResponse.ok) {
            throw new Error('Failed to fetch movie details');
        }
        const imdbData = await imdbResponse.json();
        const imdbId = imdbData.imdb_id;
        console.log("imdbId: " + imdbId);

        //Saving movie to user's database
        const uid = auth.currentUser.uid;
        if (uid) {
            // Determine the path based on whether it's a custom list or default
            const listPath = listId
                ? `users/${uid}/customwatchlists/${listId}/items`
                : `users/${uid}/defaultwatchlists/movies/items`;
            const userMovieListRef = ref(db, listPath);
            push(userMovieListRef, {
                movietitle: movie.title,
                movieid: movie.id,
                watched: false,
                runtime: movieDetails.runtime,
                providers: providerNames,
                agerating: certificationForUS,
                voteaverage: movie.vote_average,
                genres: genreString,
                releaseyear: movieDetails.release_date?.substring(0, 4) || '',
                imdbid: imdbId,
                poster_path: movie.poster_path || ''
            })
                .then(() => {
                    console.log('Movie added successfully!');
                    const destVaultName = listId ? (customVaults.find(v => v.id === listId)?.name || 'Custom Vault') : 'Movies (Default)';
                    setAddedMovies({ ...addedMovies, [movie.id]: { watched: false, vaultName: destVaultName } });
                })
                .catch((error) => {
                    console.error('Error adding movie:', error);
                });
        } else {
            console.error('User is not signed in!');
        }
    };

    const handleInputFocus = () => {
        inputRef.current.select();
    };

    const visibleResults = selectedGenre
        ? searchResults.filter(movie => movie.genre_ids?.includes(Number(selectedGenre)))
        : searchResults;
    const selectedGenreName = genres.find(genre => String(genre.id) === selectedGenre)?.name;
    const showNoResults = hasSearched && !error && visibleResults.length === 0;

    return (
        <div className="vv-page">
            <header className="vv-page-head vv-enter">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Search TMDB</p>
                    <h1 className="vv-page-title">Search Movies</h1>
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
                    placeholder="Enter a movie title…"
                    aria-label="Movie title"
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

            {isLoading && <LoadingCardGrid note="Searching TMDB for movies…" cards={4} />}

            {!isLoading && !hasSearched && (
                <div className="vv-empty">
                    <p className="vv-kicker">Start a search</p>
                    <h2 className="vv-empty-title">Search the movie catalogue</h2>
                    <p className="vv-empty-copy">
                        Type a title to search TMDB, optionally narrow results by genre, and choose a vault to save it to.
                    </p>
                </div>
            )}

            {!isLoading && showNoResults && (
                <div className="vv-empty">
                    <p className="vv-kicker">No matches</p>
                    <h2 className="vv-empty-title">
                        No movies matched "{searchQuery.trim()}"{selectedGenreName ? ` in ${selectedGenreName}` : ''}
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
                        movieRatings={movieRatings}
                        ratings={ratings}
                        addedMovies={addedMovies}
                        customVaults={customVaults}
                        handleAddMovie={handleAddMovie}
                        handleMoveTo={handleAddMovie}
                        defaultVaultName="Movies (Default)"
                        loading={isLoading}
                    />

                    {currentPage < totalPages && (
                        <div className="vv-status-note">
                            <button
                                type="button"
                                className="vv-btn"
                                onClick={loadMoreMovies}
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

export default SearchMovie;
