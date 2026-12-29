import { useLocation } from 'react-router-dom';
import React, { useState, useEffect, useCallback } from "react";
import { auth, db } from "../utils/firebase"
import { ref, push, get } from "firebase/database";
import Footer from "./Footer";
import axios from "axios";
import MovieCardGrid from "../components/MovieCardGrid";
import useMediaRatings from "../hooks/useMediaRatings";


const RecommendedMovies = () => {
    const [searchResults, setSearchResults] = useState([]);
    const [addedMovies, setAddedMovies] = useState({});
    const location = useLocation();
    const [customVaults, setCustomVaults] = useState([]);
    const [genres, setGenres] = useState([]);
    const [movieRatings, setMovieRatings] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const [error, setError] = useState("");

    // Cross-source ratings (TMDB / IMDb / Rotten Tomatoes) for the result cards
    const { ratings } = useMediaRatings(searchResults);

    const searchMovie = useCallback(async () => {
        if (!location.state?.movieid && !location.state?.id) return;
        setIsLoading(true);
        setError("");
        setSearchResults([]);
        setCurrentPage(1);
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/movie/${location.state.movieid || location.state.id}/recommendations`, {
                params: {
                    api_key: process.env.REACT_APP_API_KEY,
                    page: 1
                }
            });
            setSearchResults(response.data.results);
            setTotalPages(response.data.total_pages);
        } catch (error) {
            console.error('Error fetching movies:', error);
            setError('Could not load movie recommendations from TMDB.');
        }
        setIsLoading(false);
    }, [location.state?.movieid, location.state?.id]);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                const uid = user.uid;
                if (uid) {
                    searchMovie();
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
            }
        });
        return () => unsubscribe();
    }, [searchMovie]);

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

    // Fetch age ratings for recommended movies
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



    const loadMoreMovies = async () => {
        if (currentPage >= totalPages) return;
        setIsFetchingMore(true);
        setError("");
        const nextPage = currentPage + 1;
        try {
            const response = await axios.get(`https://api.themoviedb.org/3/movie/${location.state.movieid || location.state.id}/recommendations`, {
                params: {
                    api_key: process.env.REACT_APP_API_KEY,
                    page: nextPage
                }
            });
            setSearchResults(prev => [...prev, ...response.data.results]);
            setCurrentPage(nextPage);
        } catch (error) {
            console.error('Error fetching more movies:', error);
            setError('Could not load more recommendations from TMDB.');
        }
        setIsFetchingMore(false);
    };


    const handleAddMovie = async (movie, listId = null) => {
        //Getting general movie details
        const detailsResponse = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!detailsResponse.ok) {
            throw new Error('Failed to fetch movie details');
        }
        const movieDetails = await detailsResponse.json();
        const genreString = movieDetails.genres.map(genre => genre.name).join(' / ');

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
                releaseyear: movieDetails.release_date ? movieDetails.release_date.substring(0, 4) : "",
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

    return (
        <div className="vv-page">
            <header className="vv-page-head">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Recommendations</p>
                    <h1 className="vv-page-title">More Like {location.state?.name || location.state?.title}</h1>
                    <p className="vv-page-subtitle">TMDB recommendations for this movie; add any result to a vault from its card.</p>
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
                            <button className="vv-btn--link" onClick={searchResults.length > 0 ? loadMoreMovies : searchMovie}>Retry</button>
                        </div>
                    )}

                    {searchResults.length === 0 && !error ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No matches</p>
                            <h2 className="vv-empty-title">No recommendations available</h2>
                            <p className="vv-empty-copy">TMDB returned no similar movies for this title, or no movie was passed to this page. Search TMDB to pick another movie.</p>
                            <a href="/searchmovie" className="vv-btn vv-btn--primary">Search Movies</a>
                        </div>
                    ) : (
                        <>
                            <div id="recs-results">
                                <MovieCardGrid
                                    key="results"
                                    movies={searchResults}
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
                            </div>

                            {searchResults.length > 0 && currentPage < totalPages && (
                                <div className="vv-toolbar">
                                    <button
                                        className="vv-btn"
                                        onClick={loadMoreMovies}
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

export default RecommendedMovies;