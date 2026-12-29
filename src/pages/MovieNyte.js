import { useState, useEffect, useRef } from "react";
import Footer from "./Footer";
import axios from "axios";
import { auth, db } from "../utils/firebase";
import { ref, push, get, set, remove } from "firebase/database";
import MovieCardGrid from "../components/MovieCardGrid";
import useMediaRatings from "../hooks/useMediaRatings";
import { consensusScore10 } from "../utils/ratings";

const MovieNyte = () => {
    const initialPersonState = { id: 1, name: "Person 1", enabled: true, preferences: { genre: [], rating: [], year: '', runtime: '', country: 'US' } };
    const [people, setPeople] = useState([initialPersonState]);
    const [loadingProfiles, setLoadingProfiles] = useState(true);
    const [genres, setGenres] = useState([]);
    const [countries, setCountries] = useState([]);
    const [currentPerson, setCurrentPerson] = useState(null);
    const [customName, setCustomName] = useState("");
    const [tempPreferences, setTempPreferences] = useState({
        genre: [],
        rating: [],
        year: '',
        runtime: '',
        country: 'US'
    });
    const [recommendedMovies, setRecommendedMovies] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [searchMessage, setSearchMessage] = useState("");
    const [searchError, setSearchError] = useState("");
    const PAGE_SIZE = 30; // Movies shown per results page
    const POOL_TARGET = 200; // Keep querying TMDB on search until this many recommendations survive the filters (or none are left)
    const POOL_ROUND_SIZE = 4; // Top-rated pages fetched per round during initial search
    const TOP_PAGES_PER_LOAD = 4; // extra top-rated pages fetched per "Load More"
    const FRESH_PAGES_PER_LOAD = 1; // extra fresh pages fetched per "Load More"
    const MAX_DISCOVER_PAGE = 60; // safety cap on TMDB discover paging
    const [resultsPage, setResultsPage] = useState(1);
    const [discoverParams, setDiscoverParams] = useState(null); // Params of the current search, so the pool can be deepened on demand
    const [poolPages, setPoolPages] = useState({ top: 0, fresh: 0 }); // Discover pages fetched so far, per pool
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [poolExhausted, setPoolExhausted] = useState(false);
    const [movieRatings, setMovieRatings] = useState({}); // Store age ratings by movie ID
    const [filteredMovies, setFilteredMovies] = useState([]); // Movies filtered by selected ratings
    const [excludeAnimated, setExcludeAnimated] = useState(true); // Toggle to exclude animated movies
    const [excludeInVault, setExcludeInVault] = useState(false); // Toggle to hide movies already in any vault
    const [addedMovies, setAddedMovies] = useState({}); // Track movies already in vaults
    const [customVaults, setCustomVaults] = useState([]); // Custom movie vaults
    const [uid, setUid] = useState(null); // User ID
    const [hasTypedSearch, setHasTypedSearch] = useState(false); // Track if user has initiated a search

    // Cross-source ratings (TMDB / IMDb / Rotten Tomatoes) for the result cards
    const { ratings: scoresById } = useMediaRatings(filteredMovies);

    useEffect(() => {
        // Fetch genres and countries from TMDB API
        const getOptions = async () => {
            try {
                const [genreResponse, countryResponse] = await Promise.all([
                    axios.get(`https://api.themoviedb.org/3/genre/movie/list?language=en`, {
                        params: {
                            api_key: process.env.REACT_APP_API_KEY,
                        }
                    }),
                    axios.get(`https://api.themoviedb.org/3/configuration/countries`, {
                        params: {
                            api_key: process.env.REACT_APP_API_KEY,
                        }
                    })
                ]);
                setGenres(genreResponse.data.genres);
                // Sort countries alphabetically by english_name
                const sortedCountries = countryResponse.data.sort((a, b) =>
                    a.english_name.localeCompare(b.english_name)
                );
                setCountries(sortedCountries);
            } catch (error) {
                console.error('Error fetching options:', error);
            }
        };
        getOptions();
    }, []);

    useEffect(() => {
        // Get user's already added movies from all vaults
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                const uid = user.uid;
                setUid(uid);
                if (uid) {
                    setLoadingProfiles(true);
                    const addedMoviesData = {};

                    try {
                        const path = `users/${uid}/defaultwatchlists/movies/items`;
                        const snap = await get(ref(db, path));
                        if (snap.exists()) {
                            Object.values(snap.val()).forEach(m => { if (m.movieid) addedMoviesData[m.movieid] = { watched: !!m.watched, vaultName: 'Main List' }; });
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
            } else {
                setUid(null);
                setLoadingProfiles(false);
            }
        });
        return () => unsubscribe();
    }, []);

    // Load profiles from Firebase
    useEffect(() => {
        const loadProfiles = async () => {
            if (!uid) return;

            try {
                const profilesRef = ref(db, `users/${uid}/movienyte/profiles`);
                const snapshot = await get(profilesRef);
                if (snapshot.exists()) {
                    const profilesData = snapshot.val();
                    const profilesArray = Object.keys(profilesData).map(key => ({
                        id: key,
                        enabled: profilesData[key].enabled !== undefined ? profilesData[key].enabled : true,
                        ...profilesData[key]
                    }));
                    if (profilesArray.length > 0) {
                        setPeople(profilesArray);
                    }
                }
            } catch (error) {
                console.error('Error loading profiles:', error);
            } finally {
                setLoadingProfiles(false);
            }
        };

        if (uid) {
            loadProfiles();
        }
    }, [uid]);

    // Save profiles to Firebase
    const saveProfilesToFirebase = async (profiles) => {
        if (!uid) return;

        try {
            const profilesRef = ref(db, `users/${uid}/movienyte/profiles`);
            const profilesObject = {};
            profiles.forEach((profile, index) => {
                profilesObject[profile.id] = {
                    name: profile.name,
                    enabled: profile.enabled !== undefined ? profile.enabled : true,
                    preferences: profile.preferences
                };
            });
            await set(profilesRef, profilesObject);
        } catch (error) {
            console.error('Error saving profiles:', error);
        }
    };

    const addPerson = async () => {
        const newId = Date.now().toString(); // Use timestamp as unique ID
        const newPerson = {
            id: newId,
            name: `Person ${people.length + 1}`,
            enabled: true,
            preferences: { ...initialPersonState.preferences }
        };
        const updatedPeople = [...people, newPerson];
        setPeople(updatedPeople);
        await saveProfilesToFirebase(updatedPeople);
    };

    const deletePerson = async (index) => {
        const personToDelete = people[index];
        const newPeople = people.filter((_, i) => i !== index);
        setPeople(newPeople);

        // Remove from Firebase
        if (uid && personToDelete.id) {
            try {
                const profileRef = ref(db, `users/${uid}/movienyte/profiles/${personToDelete.id}`);
                await remove(profileRef);
            } catch (error) {
                console.error('Error deleting profile:', error);
            }
        }

        await saveProfilesToFirebase(newPeople);
    };

    const toggleProfileEnabled = async (index) => {
        const updatedPeople = [...people];
        updatedPeople[index].enabled = !updatedPeople[index].enabled;
        setPeople(updatedPeople);
        await saveProfilesToFirebase(updatedPeople);
    };

    const handlePreferenceChange = (event) => {
        const { name, value, checked } = event.target;
        const updatedTempPreferences = { ...tempPreferences };

        if (name === 'rating' || name === 'genre') {
            updatedTempPreferences[name] = checked
                ? [...tempPreferences[name], value]
                : tempPreferences[name].filter(item => item !== value);
        } else {
            updatedTempPreferences[name] = value;
        }
        setTempPreferences(updatedTempPreferences);
    };

    const handleCloseModal = () => {
        setCurrentPerson(null);
        setCustomName("");
        setTempPreferences({
            genre: [],
            rating: [],
            year: '',
            runtime: '',
            country: 'US'
        });
    };

    const handleSavePreferences = async () => {
        if (currentPerson !== null) {
            const updatedPeople = [...people];
            updatedPeople[currentPerson] = {
                ...updatedPeople[currentPerson],
                name: customName, // Update name here
                preferences: { ...tempPreferences }
            };
            setPeople(updatedPeople);
            await saveProfilesToFirebase(updatedPeople);
        }
        handleCloseModal();
    };

    const handleNameChange = (event) => {
        setCustomName(event.target.value);
    };

    useEffect(() => {
        if (currentPerson !== null && people[currentPerson]) {
            setCustomName(people[currentPerson].name); // Set initial value for custom name input
            setTempPreferences({ ...people[currentPerson].preferences }); // Set initial value for preferences
        }
    }, [currentPerson, people]);

    // Fetch the US age rating (certification) for one movie, batched elsewhere.
    const fetchUSRating = async (movie) => {
        try {
            const response = await axios.get(
                `https://api.themoviedb.org/3/movie/${movie.id}/release_dates`,
                { params: { api_key: process.env.REACT_APP_API_KEY } }
            );
            const usRelease = response.data.results.find(r => r.iso_3166_1 === 'US');
            const certification = usRelease?.release_dates.find(rd => rd.certification)?.certification;
            return { id: movie.id, rating: certification || 'NR' };
        } catch {
            return { id: movie.id, rating: 'NR' };
        }
    };

    // Rank and filter a candidate pool: IMDB-style weighted rating, group
    // affinity (how much of each member's picks a movie satisfies), a recency
    // boost, plus the group's rating/genre rules. Pure given (movies, ratings,
    // scores). The ranking score uses the cross-source consensus (TMDB + IMDb +
    // RT averaged) when available, falling back to the raw TMDB score.
    const computeRecommendations = (movies, ratings, scores = {}) => {
        const enabledPeople = people.filter(p => p.enabled !== false);
        const genreIdOf = (name) => genres.find(g => g.name === name)?.id;

        // Group affinity in [0, 1]: fraction of each member's genre picks the
        // movie satisfies, averaged across members. Members with no genre
        // picks count as a neutral 0.5.
        const affinityOf = (movie) => {
            if (enabledPeople.length === 0) return 1;
            const movieGenreIds = movie.genre_ids || [];
            const total = enabledPeople.reduce((sum, p) => {
                const selected = (p.preferences.genre || []).map(genreIdOf).filter(Boolean);
                if (selected.length === 0) return sum + 0.5;
                const matches = selected.filter(id => movieGenreIds.includes(id)).length;
                return sum + matches / selected.length;
            }, 0);
            return total / enabledPeople.length;
        };

        // IMDB-style weighted rating so low-vote outliers don't top the list.
        // C = mean vote across the candidate pool, m = prior (min votes).
        const C = movies.length > 0
            ? movies.reduce((sum, mv) => sum + (mv.vote_average || 0), 0) / movies.length
            : 7;
        const m = 200;
        const currentYear = new Date().getFullYear();

        const scoreOf = (movie) => {
            const v = movie.vote_count || 0;
            const consensus = consensusScore10(scores?.[movie.id]);
            const R = consensus ?? movie.vote_average ?? 0;
            const weighted = (v * R + m * C) / (v + m); // 0-10
            const affinity = affinityOf(movie); // 0-1
            const year = parseInt((movie.release_date || '').substring(0, 4), 10);
            // Freshness boost: 1 for this year, fading to 0 for 8+ year old titles
            const recency = isNaN(year) ? 0 : Math.max(0, Math.min(1, (year - (currentYear - 8)) / 8));
            return weighted * (6 + 4 * affinity) + recency * 3;
        };

        // Get all selected ratings from all enabled people
        const selectedRatings = [...new Set(enabledPeople.flatMap(p => p.preferences.rating))];

        // Get each enabled person's selected genre IDs
        const peopleGenreIds = enabledPeople.map(p => {
            const personGenres = p.preferences.genre || [];
            return personGenres.map(name => genres.find(g => g.name === name)?.id).filter(Boolean);
        });

        // Filter movies by in-vault status, watched status, ratings, animation and genres
        const filtered = movies.filter(movie => {
            // Hide movies already added to any vault (when the toggle is on)
            if (excludeInVault && addedMovies[movie.id]) return false;

            // Hide movies already marked as watched in any vault
            if (addedMovies[movie.id]?.watched) return false;

            // Check rating filter
            const movieRating = ratings[movie.id];
            const ratingMatch = selectedRatings.length === 0 || (movieRating && selectedRatings.includes(movieRating));
            if (!ratingMatch) return false;

            // Check if animated movies should be excluded
            const movieGenreIds = movie.genre_ids || [];
            if (excludeAnimated && movieGenreIds.includes(16)) { // TMDB Animation genre ID
                return false;
            }

            // Check genre filter - ANY person with genre picks matching is enough
            // (relaxed from "everyone must match" to keep recommendations flowing)
            if (peopleGenreIds.length === 0) return true; // No genre preferences, show all
            return peopleGenreIds.some(personGenres => {
                // If person has no genres selected, skip them (show all)
                if (personGenres.length === 0) return true;
                return personGenres.some(genreId => movieGenreIds.includes(genreId));
            });
        }).sort((a, b) => scoreOf(b) - scoreOf(a));

        return filtered;
    };

    // Canonical display order. Fresh searches rank everything by score; after
    // "Load More" appends new movies, already-shown movies keep their stored
    // positions and new unique movies slot in after them (still score-sorted
    // among themselves) — so loading more never reshuffles earlier pages.
    const orderRef = useRef([]);
    const computeAndOrder = (movies, ratings, scores = {}) => {
        const filtered = computeRecommendations(movies, ratings, scores); // score-sorted
        const orderIndex = new Map(orderRef.current.map((id, i) => [id, i]));
        const kept = [];
        const fresh = [];
        for (const movie of filtered) {
            (orderIndex.has(movie.id) ? kept : fresh).push(movie);
        }
        kept.sort((a, b) => orderIndex.get(a.id) - orderIndex.get(b.id));
        const ordered = [...kept, ...fresh];
        orderRef.current = ordered.map(m => m.id);
        return ordered;
    };

    // Fetch any missing US age ratings (batched), then apply the full filter +
    // ranking once, so the displayed list is stable and correctly ordered.
    useEffect(() => {
        if (recommendedMovies.length === 0) {
            setFilteredMovies([]);
            return;
        }
        let cancelled = false;

        const run = async () => {
            const ratings = { ...movieRatings };
            const missing = recommendedMovies.filter(m => !ratings[m.id]);

            for (let i = 0; i < missing.length; i += 20) {
                const batch = missing.slice(i, i + 20);
                const results = await Promise.all(batch.map(fetchUSRating));
                results.forEach(r => { ratings[r.id] = r.rating; });
            }

            if (cancelled) return;
            if (missing.length > 0) setMovieRatings(ratings);

            const filtered = computeAndOrder(recommendedMovies, movieRatings, scoresById);
            setFilteredMovies(filtered);
            if (filtered.length === 0) {
                setSearchMessage(recommendedMovies.length > 0
                    ? "No titles match the selected ratings and genres. Watched and in-vault films are hidden; edit a profile and run the search again."
                    : "No titles match the active profiles. Watched and in-vault films are hidden; loosen a preference and run the search again.");
            } else {
                setSearchMessage(`${filtered.length} matching titles ranked by group match, scores and release year.`);
            }
        };

        run();
        return () => { cancelled = true; };
    }, [recommendedMovies, movieRatings, people, excludeAnimated, genres, addedMovies, excludeInVault]); // eslint-disable-line react-hooks/exhaustive-deps

    const findMovies = async () => {
        orderRef.current = []; // Fresh search re-ranks everything by score from scratch
        setIsSearching(true);
        setSearchError("");
        setSearchMessage("Searching TMDB for matching films…");
        setRecommendedMovies([]);
        setFilteredMovies([]);
        setResultsPage(1);

        try {
            setHasTypedSearch(true);
            // Filter to only enabled profiles
            const enabledPeople = people.filter(p => p.enabled !== false);

            if (enabledPeople.length === 0) {
                setSearchMessage("Enable at least one viewer profile before running the search.");
                setIsSearching(false);
                return;
            }

            // 1. Combine genres (union - any genre that anyone picked, for more results)
            const allGenres = [...new Set(enabledPeople.flatMap(p => p.preferences.genre))];
            const genreIds = allGenres.map(name =>
                genres.find(g => g.name === name)?.id
            ).filter(Boolean);

            // 2. Age rating - find most restrictive rating that everyone can watch
            const ratingOrder = ['G', 'PG', 'PG-13', 'R'];
            const allRatings = enabledPeople.flatMap(p => p.preferences.rating);
            let maxRating = 'R'; // Default to R if no preferences
            if (allRatings.length > 0) {
                // Find the lowest rated content anyone is willing to watch as the max
                const uniqueRatings = [...new Set(allRatings)];
                const indices = uniqueRatings.map(r => ratingOrder.indexOf(r)).filter(i => i >= 0);
                if (indices.length > 0) {
                    // Get the highest rating that appears in everyone's preferences (if they set any)
                    const peopleWithRatings = enabledPeople.filter(p => p.preferences.rating.length > 0);
                    if (peopleWithRatings.length > 0) {
                        // Find common ratings
                        let commonRatings = [...ratingOrder];
                        peopleWithRatings.forEach(p => {
                            commonRatings = commonRatings.filter(r => p.preferences.rating.includes(r));
                        });
                        if (commonRatings.length > 0) {
                            // Use the highest common rating
                            maxRating = commonRatings[commonRatings.length - 1];
                        } else {
                            // No common ratings, use the most restrictive
                            const minIndex = Math.min(...peopleWithRatings.map(p =>
                                Math.max(...p.preferences.rating.map(r => ratingOrder.indexOf(r)))
                            ));
                            maxRating = ratingOrder[minIndex];
                        }
                    }
                }
            }

            // 3. Min release year - use highest (most recent requirement)
            const years = enabledPeople.map(p => parseInt(p.preferences.year)).filter(y => !isNaN(y) && y > 0);
            const minYear = years.length > 0 ? Math.max(...years) : null;

            // 4. Max runtime - use lowest (shortest requirement), convert hours to minutes
            const runtimes = enabledPeople.map(p => parseFloat(p.preferences.runtime) * 60).filter(r => !isNaN(r) && r > 0);
            const maxRuntime = runtimes.length > 0 ? Math.min(...runtimes) : null;

            // 5. Country of origin - combine all selected countries (union for more results)
            const allCountries = [...new Set(enabledPeople.map(p => p.preferences.country).filter(c => c && c !== ''))];

            // 6. Build API params
            const params = {
                api_key: process.env.REACT_APP_API_KEY,
                sort_by: 'vote_average.desc',
                'vote_count.gte': 100, // Ensure quality results with enough votes
                certification_country: 'US',
            };

            // Only add filters if they have values
            if (genreIds.length > 0) params.with_genres = genreIds.join('|'); // Using | for OR (any genre)
            if (maxRating !== 'R') params['certification.lte'] = maxRating;
            if (minYear) params['primary_release_date.gte'] = `${minYear}-01-01`;
            if (maxRuntime) params['with_runtime.lte'] = Math.round(maxRuntime);
            if (allCountries.length > 0) params.with_origin_country = allCountries.join('|'); // Using | for OR (any country)

            // Remember params and pool depth so "Load More Movies" can fetch further pages
            setDiscoverParams(params);
            setPoolExhausted(false);
            setIsLoadingMore(false);

            // 7. Keep querying until POOL_TARGET recommendations survive the full
            // pipeline (watched/rating/animation/genre filters) or TMDB has no
            // more matches for these filters. Each round pulls POOL_ROUND_SIZE
            // pages of the all-time top-rated matches plus one page of the newest
            // releases (lower vote floor, since recent movies accumulate votes
            // slowly). Everything is filtered, ranked and then paginated
            // client-side, so the ordering never shifts under the user.
            const discover = (overrides) =>
                axios.get('https://api.themoviedb.org/3/discover/movie', {
                    params: { ...params, ...overrides }
                });

            const seen = new Set();
            const allMovies = [];
            let ratings = { ...movieRatings };
            let kept = 0; // movies surviving the full filter pipeline
            let topPage = 1;
            let freshPage = 1;
            let addedLastRound = true;
            let allRequestsFailed = true;

            while (kept < POOL_TARGET && addedLastRound && topPage <= MAX_DISCOVER_PAGE) {
                const requests = [];
                for (let i = 0; i < POOL_ROUND_SIZE && topPage + i <= MAX_DISCOVER_PAGE; i++) {
                    requests.push(discover({ page: topPage + i }));
                }
                requests.push(discover({ sort_by: 'primary_release_date.desc', 'vote_count.gte': 25, page: freshPage }));

                const responses = await Promise.allSettled(requests);
                const newOnes = [];
                for (const res of responses) {
                    if (res.status !== 'fulfilled') continue;
                    allRequestsFailed = false;
                    for (const movie of res.value.data.results || []) {
                        if (!seen.has(movie.id)) {
                            seen.add(movie.id);
                            newOnes.push(movie);
                        }
                    }
                }

                if (newOnes.length > 0) {
                    // Fetch age ratings for just this batch (needed for the rating filter)
                    for (let i = 0; i < newOnes.length; i += 20) {
                        const batch = newOnes.slice(i, i + 20);
                        const results = await Promise.all(batch.map(fetchUSRating));
                        results.forEach(r => { ratings[r.id] = r.rating; });
                    }
                    kept += computeRecommendations(newOnes, ratings, scoresById).length;
                    allMovies.push(...newOnes);
                }

                addedLastRound = newOnes.length > 0;
                topPage += POOL_ROUND_SIZE;
                freshPage += 1;
                setSearchMessage(`Scanning TMDB… ${Math.min(kept, POOL_TARGET)} matches so far`);
                if (allMovies.length >= 800) break; // safety bound on total candidates scanned
            }

            // Remember how deep the pool went so "Load More Movies" continues from here
            setPoolPages({ top: topPage - 1, fresh: freshPage - 1 });

            if (allRequestsFailed && allMovies.length === 0) {
                throw new Error('All discover requests failed');
            }

            if (allMovies.length === 0) {
                setSearchMessage("No titles match the active profiles on TMDB.");
            } else {
                setSearchMessage("Fetching US age ratings and applying filters…");
            }
            setMovieRatings(ratings);
            setRecommendedMovies(allMovies);
        } catch (error) {
            console.error('Error finding movies:', error);
            setSearchMessage("");
            setSearchError("TMDB discovery failed. Check your connection or API key, then retry.");
        }

        setIsSearching(false);
    };

    // Deepen the candidate pool: fetch the next batch of discover pages,
    // dedupe against what's already loaded, and append. The ratings/filter
    // effect re-runs automatically, so new matches slot into the ranking.
    const loadMorePool = async () => {
        if (!discoverParams || isLoadingMore || poolExhausted) return;
        setIsLoadingMore(true);

        const topStart = poolPages.top + 1;
        const freshStart = poolPages.fresh + 1;
        const discover = (overrides) =>
            axios.get('https://api.themoviedb.org/3/discover/movie', {
                params: { ...discoverParams, ...overrides }
            });

        const requests = [];
        for (let i = 0; i < TOP_PAGES_PER_LOAD && topStart + i <= MAX_DISCOVER_PAGE; i++) {
            requests.push(discover({ page: topStart + i }));
        }
        for (let i = 0; i < FRESH_PAGES_PER_LOAD && freshStart + i <= MAX_DISCOVER_PAGE; i++) {
            requests.push(discover({ sort_by: 'primary_release_date.desc', 'vote_count.gte': 25, page: freshStart + i }));
        }

        try {
            const responses = await Promise.allSettled(requests);
            const seen = new Set(recommendedMovies.map(m => m.id));
            const added = [];
            for (const res of responses) {
                if (res.status !== 'fulfilled') continue;
                for (const movie of res.value.data.results || []) {
                    if (!seen.has(movie.id)) {
                        seen.add(movie.id);
                        added.push(movie);
                    }
                }
            }

            if (added.length === 0) {
                setPoolExhausted(true);
            } else {
                setRecommendedMovies(prev => [...prev, ...added]);
                setPoolPages({
                    top: Math.min(poolPages.top + TOP_PAGES_PER_LOAD, MAX_DISCOVER_PAGE),
                    fresh: Math.min(poolPages.fresh + FRESH_PAGES_PER_LOAD, MAX_DISCOVER_PAGE),
                });
            }
        } catch (error) {
            console.error('Error loading more movies:', error);
        }

        setIsLoadingMore(false);
    };

    const handleAddMovie = async (movie, listId = null) => {
        //Getting general movie details
        const detailsResponse = await fetch(`https://api.themoviedb.org/3/movie/${movie.id}?api_key=${process.env.REACT_APP_API_KEY}`);
        if (!detailsResponse.ok) {
            throw new Error('Failed to fetch movie details');
        }
        const movieDetails = await detailsResponse.json();
        const genreString = movieDetails.genres
            .map(genre => genre.name)
            .join(' / ');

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

        //Saving movie to user's database
        const uid = auth.currentUser?.uid;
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
                    const destVaultName = listId ? (customVaults.find(v => v.id === listId)?.name || 'Custom Vault') : 'Main List';
                    setAddedMovies({ ...addedMovies, [movie.id]: { watched: false, vaultName: destVaultName } });
                })
                .catch((error) => {
                    console.error('Error adding movie:', error);
                });
        } else {
            console.error('User is not signed in!');
        }
    };

    // Derived pagination for the ranked results (stable ordering, 30 per page)
    const totalResultPages = Math.max(1, Math.ceil(filteredMovies.length / PAGE_SIZE));
    const safeResultsPage = Math.min(resultsPage, totalResultPages);
    const pagedMovies = filteredMovies.slice((safeResultsPage - 1) * PAGE_SIZE, safeResultsPage * PAGE_SIZE);
    const showFrom = filteredMovies.length === 0 ? 0 : (safeResultsPage - 1) * PAGE_SIZE + 1;
    const showTo = Math.min(safeResultsPage * PAGE_SIZE, filteredMovies.length);
    const goToResultsPage = (page) => {
        const target = Math.min(Math.max(1, page), totalResultPages);
        setResultsPage(target);
        // Scroll after React re-renders the new page of results, using the
        // element's fresh position minus the sticky navbar height. (Calling
        // scrollIntoView synchronously here targets the pre-render layout,
        // which is off/miss on mobile when the re-flowed page shifts.)
        setTimeout(() => {
            const el = document.getElementById('mn-results');
            if (!el) return;
            const navbar = document.querySelector('.topnav');
            const offset = (navbar?.offsetHeight || 70) + 8;
            const top = el.getBoundingClientRect().top + window.scrollY - offset;
            window.scrollTo({ top, behavior: 'smooth' });
        }, 60);
    };

    const countryName = (code) => countries.find(c => c.iso_3166_1 === code)?.english_name || code;

    return (
        <div className="vv-page">
            <header className="vv-page-head">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Group picks</p>
                    <h1 className="vv-page-title">MovieNyte</h1>
                    <p className="vv-page-subtitle">Set one preference profile per viewer, then filter TMDB to films everyone accepts.</p>
                </div>
                <span className="vv-page-count">
                    {loadingProfiles
                        ? 'Loading profiles…'
                        : `${people.length} ${people.length === 1 ? 'profile' : 'profiles'}${filteredMovies.length > 0 ? ` · ${filteredMovies.length} results` : ''}`}
                </span>
            </header>

            {loadingProfiles ? (
                <div className="vv-skeleton" role="status" aria-live="polite">
                    <div className="vv-loading-note">Loading viewer profiles…</div>
                    {[0, 1, 2].map(i => (
                        <div className="vv-skeleton-row" key={i}>
                            <div className="vv-skeleton-lines">
                                <div className="vv-skeleton-line vv-skeleton-line--title" />
                                <div className="vv-skeleton-line vv-skeleton-line--short" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <>
                    {searchError && (
                        <div className="vv-error-banner" role="alert">
                            {searchError}{' '}
                            <button type="button" className="vv-btn--link" onClick={findMovies}>Retry</button>
                        </div>
                    )}

                    {people.length === 0 ? (
                        <div className="vv-empty">
                            <p className="vv-kicker">No viewers</p>
                            <h2 className="vv-empty-title">Add a viewer to start</h2>
                            <p className="vv-empty-copy">Each viewer gets one profile of genres, US age ratings, release year, runtime and origin country.</p>
                            <button type="button" className="vv-btn vv-btn--primary" onClick={addPerson}>Add a viewer</button>
                        </div>
                    ) : (
                        <div className="vv-profiles">
                            {people.map((person, index) => (
                                <section
                                    key={person.id || index}
                                    className={`vv-profile${person.enabled !== false || currentPerson === index ? ' vv-profile--active' : ''}`}
                                >
                                    <div className="vv-profile-head">
                                        <div>
                                            <h3 className="vv-profile-name">{person.name}</h3>
                                            <span className="vv-state-label">{person.enabled !== false ? 'Included in search' : 'Excluded from search'}</span>
                                        </div>
                                        <div className="vv-pills">
                                            <button
                                                type="button"
                                                className={`vv-action-mini${person.enabled !== false ? ' vv-action-mini--accent' : ''}`}
                                                onClick={() => toggleProfileEnabled(index)}
                                                aria-pressed={person.enabled !== false}
                                            >
                                                {person.enabled !== false ? 'Enabled' : 'Disabled'}
                                            </button>
                                            <button type="button" className="vv-action-mini" onClick={() => setCurrentPerson(index)}>Edit</button>
                                            <button type="button" className="vv-action-mini" onClick={() => deletePerson(index)} aria-label={`Remove ${person.name}`}>Remove</button>
                                        </div>
                                    </div>

                                    <div className="vv-pref-group">
                                        <p className="vv-pref-label">Genres</p>
                                        <div className="vv-pills">
                                            {person.preferences.genre.length > 0 ? (
                                                person.preferences.genre.map((g, i) => (
                                                    <span key={i} className="vv-pill vv-pill--active">{g}</span>
                                                ))
                                            ) : (
                                                <span className="vv-pill vv-pill--empty">Any genre</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="vv-pref-group">
                                        <p className="vv-pref-label">US age ratings</p>
                                        <div className="vv-pills">
                                            {person.preferences.rating.length > 0 ? (
                                                person.preferences.rating.map((r, i) => (
                                                    <span key={i} className="vv-pill vv-pill--active">{r}</span>
                                                ))
                                            ) : (
                                                <span className="vv-pill vv-pill--empty">Any rating</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="vv-pref-group">
                                        <p className="vv-pref-label">Release, runtime &amp; origin</p>
                                        <div className="vv-pills">
                                            <span className={`vv-pill${person.preferences.year ? ' vv-pill--active' : ' vv-pill--empty'}`}>
                                                {person.preferences.year ? `From ${person.preferences.year}` : 'Any year'}
                                            </span>
                                            <span className={`vv-pill${person.preferences.runtime ? ' vv-pill--active' : ' vv-pill--empty'}`}>
                                                {person.preferences.runtime ? `Up to ${person.preferences.runtime}h` : 'Any runtime'}
                                            </span>
                                            <span className={`vv-pill${person.preferences.country ? ' vv-pill--active' : ' vv-pill--empty'}`}>
                                                {person.preferences.country ? countryName(person.preferences.country) : 'Any country'}
                                            </span>
                                        </div>
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}

                    <div className="vv-nyte-bar">
                        <button type="button" className="vv-btn" onClick={addPerson}>Add a viewer</button>
                        <button
                            type="button"
                            className="vv-btn vv-btn--primary"
                            onClick={findMovies}
                            disabled={isSearching || people.length === 0}
                        >
                            {isSearching ? 'Searching TMDB…' : 'Run the search'}
                        </button>
                        <div className="form-check">
                            <input
                                className="form-check-input"
                                type="checkbox"
                                id="excludeInVault"
                                checked={excludeInVault}
                                onChange={(e) => setExcludeInVault(e.target.checked)}
                            />
                            <label className="form-check-label" htmlFor="excludeInVault">Hide in-vault titles</label>
                        </div>
                        <div className="form-check">
                            <input
                                className="form-check-input"
                                type="checkbox"
                                id="excludeAnimated"
                                checked={excludeAnimated}
                                onChange={(e) => setExcludeAnimated(e.target.checked)}
                            />
                            <label className="form-check-label" htmlFor="excludeAnimated">Exclude animation</label>
                        </div>
                    </div>

                    {!isSearching && !hasTypedSearch && filteredMovies.length === 0 && (
                        <div className="vv-empty">
                            <p className="vv-kicker">Getting started</p>
                            <h2 className="vv-empty-title">Set preferences, then search TMDB</h2>
                            <p className="vv-empty-copy">Edit each viewer's profile to choose genres, US age ratings, minimum year, maximum runtime and origin country. The search ranks titles by group match.</p>
                            <div className="vv-modal-actions">
                                <button type="button" className="vv-btn" onClick={addPerson}>Add a viewer</button>
                                <button type="button" className="vv-btn vv-btn--primary" onClick={findMovies} disabled={people.length === 0}>Run the search</button>
                            </div>
                        </div>
                    )}

                    {searchMessage && hasTypedSearch && !searchError && (
                        <p className="vv-status-line" role="status">{searchMessage}</p>
                    )}

                    {isSearching && (
                        <div className="vv-skeleton" role="status" aria-live="polite">
                            <div className="vv-loading-note">{searchMessage || 'Searching TMDB for matching films…'}</div>
                            {[0, 1, 2, 3].map(i => (
                                <div className="vv-skeleton-row" key={i}>
                                    <div className="vv-skeleton-poster" />
                                    <div className="vv-skeleton-lines">
                                        <div className="vv-skeleton-line vv-skeleton-line--title" />
                                        <div className="vv-skeleton-line vv-skeleton-line--short" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {!isSearching && hasTypedSearch && !searchError && filteredMovies.length === 0 && (
                        <div className="vv-empty">
                            <p className="vv-kicker">No matches</p>
                            <h2 className="vv-empty-title">No films match these preferences</h2>
                            <p className="vv-empty-copy">Edit a viewer's limits or clear the in-vault and animation exclusions, then run the search again.</p>
                            <div className="vv-modal-actions">
                                <button type="button" className="vv-btn" onClick={addPerson}>Add a viewer</button>
                                <button type="button" className="vv-btn vv-btn--primary" onClick={findMovies}>Run the search</button>
                            </div>
                        </div>
                    )}

                    {!isSearching && filteredMovies.length > 0 && (
                        <section id="mn-results">
                            <p className="vv-kicker">TMDB results</p>
                            <h2 className="vv-subhead">Recommended for the group</h2>
                            <p className="vv-status-line">
                                Showing {showFrom}–{showTo} of {filteredMovies.length} matching titles · ranked by group match, scores and release year.
                            </p>
                            <MovieCardGrid
                                key="results"
                                movies={pagedMovies}
                                genres={genres}
                                movieRatings={movieRatings}
                                ratings={scoresById}
                                addedMovies={addedMovies}
                                customVaults={customVaults}
                                handleAddMovie={handleAddMovie}
                                handleMoveTo={handleAddMovie}
                                loading={isSearching}
                            />

                            {totalResultPages > 1 && (
                                <nav className="vv-toolbar" aria-label="Recommendations pages">
                                    <button
                                        type="button"
                                        className="vv-btn"
                                        onClick={() => goToResultsPage(safeResultsPage - 1)}
                                        disabled={safeResultsPage === 1}
                                    >
                                        Previous
                                    </button>
                                    {Array.from({ length: totalResultPages }, (_, i) => i + 1).map(page => (
                                        <button
                                            key={page}
                                            type="button"
                                            className={`vv-btn${page === safeResultsPage ? ' vv-btn--primary' : ''}`}
                                            onClick={() => goToResultsPage(page)}
                                            aria-current={page === safeResultsPage ? 'page' : undefined}
                                        >
                                            {page}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        className="vv-btn"
                                        onClick={() => goToResultsPage(safeResultsPage + 1)}
                                        disabled={safeResultsPage === totalResultPages}
                                    >
                                        Next
                                    </button>
                                </nav>
                            )}

                            {safeResultsPage === totalResultPages && (
                                <div className="vv-toolbar">
                                    <button
                                        type="button"
                                        className="vv-btn"
                                        onClick={loadMorePool}
                                        disabled={isLoadingMore || poolExhausted}
                                    >
                                        {isLoadingMore ? 'Fetching more from TMDB…' : poolExhausted ? 'No more TMDB pages available' : 'Load more movies'}
                                    </button>
                                    {isLoadingMore && <span className="vv-loading-note">Fetching further TMDB pages…</span>}
                                    {!poolExhausted && !isLoadingMore && (
                                        <span className="vv-status-line">Fetches more TMDB pages and adds new matches to the results.</span>
                                    )}
                                </div>
                            )}
                        </section>
                    )}

                    {currentPerson !== null && people[currentPerson] && (
                        <div className="modal fade show d-block vv-modal-backdrop" tabIndex="-1" onClick={handleCloseModal}>
                            <div className="modal-dialog modal-dialog-centered vv-modal vv-modal--wide" onClick={(e) => e.stopPropagation()}>
                                <div className="modal-content">
                                    <div className="vv-modal-head">
                                        <div>
                                            <p className="vv-kicker vv-kicker--flush">Viewer profile</p>
                                            <h2 className="vv-modal-title">Edit preferences</h2>
                                        </div>
                                        <button type="button" className="btn-close" aria-label="Close" onClick={handleCloseModal} />
                                    </div>
                                    <div className="vv-modal-body">
                                        <form onSubmit={(e) => { e.preventDefault(); handleSavePreferences(); }}>
                                            <label className="vv-field-label" htmlFor="profile-name">Profile name</label>
                                            <input
                                                id="profile-name"
                                                type="text"
                                                className="vv-input w-100 mb-4"
                                                placeholder="Enter a name"
                                                value={customName}
                                                onChange={handleNameChange}
                                            />

                                            <span className="vv-field-label">Genres</span>
                                            <div className="vv-pills mb-3">
                                                {genres.map(genre => {
                                                    const isSelected = tempPreferences.genre.includes(genre.name);
                                                    return (
                                                        <button
                                                            key={genre.id}
                                                            type="button"
                                                            className={`vv-pill${isSelected ? ' vv-pill--active' : ''}`}
                                                            onClick={() => handlePreferenceChange({ target: { name: 'genre', value: genre.name, checked: !isSelected } })}
                                                            aria-pressed={isSelected}
                                                        >
                                                            {genre.name}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p className="vv-code-note mb-4">Leave all genres unselected to allow any genre.</p>

                                            <span className="vv-field-label">Allowed US age ratings</span>
                                            <div className="vv-pills mb-3">
                                                {['G', 'PG', 'PG-13', 'R', 'NR'].map(rating => {
                                                    const isSelected = tempPreferences.rating.includes(rating);
                                                    return (
                                                        <button
                                                            key={rating}
                                                            type="button"
                                                            className={`vv-pill${isSelected ? ' vv-pill--active' : ''}`}
                                                            onClick={() => handlePreferenceChange({ target: { name: 'rating', value: rating, checked: !isSelected } })}
                                                            aria-pressed={isSelected}
                                                        >
                                                            {rating}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p className="vv-code-note mb-4">Leave all ratings unselected to allow any rating.</p>

                                            <div className="row g-3">
                                                <div className="col-md-4">
                                                    <label className="vv-field-label" htmlFor="pref-year">Minimum release year</label>
                                                    <input
                                                        id="pref-year"
                                                        type="number"
                                                        className="vv-input w-100"
                                                        name="year"
                                                        placeholder="e.g. 2010"
                                                        value={tempPreferences.year}
                                                        onChange={handlePreferenceChange}
                                                    />
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="vv-field-label" htmlFor="pref-runtime">Maximum runtime (hours)</label>
                                                    <input
                                                        id="pref-runtime"
                                                        type="number"
                                                        step="0.5"
                                                        className="vv-input w-100"
                                                        name="runtime"
                                                        placeholder="e.g. 2.5"
                                                        value={tempPreferences.runtime}
                                                        onChange={handlePreferenceChange}
                                                    />
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="vv-field-label" htmlFor="pref-country">Origin country</label>
                                                    <select
                                                        id="pref-country"
                                                        className="vv-input w-100"
                                                        name="country"
                                                        value={tempPreferences.country}
                                                        onChange={handlePreferenceChange}
                                                    >
                                                        <option value="">Any country</option>
                                                        {countries.map(country => (
                                                            <option key={country.iso_3166_1} value={country.iso_3166_1}>
                                                                {country.english_name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </form>
                                    </div>
                                    <div className="vv-modal-foot">
                                        <button type="button" className="vv-btn" onClick={handleCloseModal}>Cancel</button>
                                        <button type="button" className="vv-btn vv-btn--primary" onClick={handleSavePreferences}>Save preferences</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            <Footer />
        </div>
    );
};

export default MovieNyte;
