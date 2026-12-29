// Cross-source ratings for media cards.
//
// The cards used to show TMDB's own vote_average only (e.g. 8.4 -> "84%"), but
// TMDB's score frequently disagrees with IMDb / Rotten Tomatoes for the same
// title. These helpers resolve the IMDb + Rotten Tomatoes scores via OMDb and
// keep them next to the TMDB score so cards can display all three.

const OMDb_BASE_URL = 'https://www.omdbapi.com/';
const omdbCache = new Map(); // imdbId -> { imdb, rottentomatoes } | null
const imdbIdCache = new Map(); // tmdbId -> imdbId | null

const toFloat = (value) => {
    const n = parseFloat(value);
    return isNaN(n) ? null : n;
};

// IMDb rating (0-10) + Rotten Tomatoes critic score (0-100) for an IMDb id.
export const fetchOmdbInfo = async (imdbId) => {
    if (!imdbId) return null;
    if (omdbCache.has(imdbId)) return omdbCache.get(imdbId);
    try {
        const response = await fetch(
            `${OMDb_BASE_URL}?i=${encodeURIComponent(imdbId)}&apikey=${process.env.REACT_APP_OMDB_API_KEY}`
        );
        if (!response.ok) throw new Error(`OMDb request failed with status ${response.status}`);
        const data = await response.json();
        const info = {
            imdb: data?.imdbRating && data.imdbRating !== 'N/A' ? toFloat(data.imdbRating) : null,
            rottentomatoes: null,
        };
        const sources = Array.isArray(data?.Ratings) ? data.Ratings : [];
        const rtSource = sources.find((s) => (s.Source || '').toLowerCase().includes('rotten'));
        if (rtSource) info.rottentomatoes = toFloat((rtSource.Value || '').split('%')[0]);
        omdbCache.set(imdbId, info);
        return info;
    } catch (error) {
        omdbCache.set(imdbId, null);
        return null;
    }
};

// TMDB id -> IMDb id (cached so repeat lookups are free).
export const fetchTmdbImdbId = async (tmdbId) => {
    if (imdbIdCache.has(tmdbId)) return imdbIdCache.get(tmdbId);
    try {
        const response = await fetch(
            `https://api.themoviedb.org/3/movie/${tmdbId}/external_ids?api_key=${process.env.REACT_APP_API_KEY}`
        );
        const data = await response.json();
        const imdbId = data?.imdb_id || null;
        imdbIdCache.set(tmdbId, imdbId);
        return imdbId;
    } catch (error) {
        imdbIdCache.set(tmdbId, null);
        return null;
    }
};

// Normalize a 0-10 score (TMDB / IMDb style) or a 0-100 score (Rotten Tomatoes
// style) into a display percentage plus a shared score tone class.
export const toScorePercent = (value, isPercent = false) => {
    const n = toFloat(value);
    if (n === null) return null;
    const percent = isPercent ? n : n * 10;
    const rounded = Math.round(percent);
    const tone = rounded >= 70 ? 'high' : rounded >= 50 ? 'mid' : 'low';
    return {
        percent,
        tone,
        textClass: `vv-score--${tone}`,
        badgeClass: `vv-score--${tone}`,
    };
};

// Average of the available cross-source ratings (TMDB / IMDb / Rotten Tomatoes)
// into a single 0-10 score. Falls back to null when no source is available.
export const consensusScore10 = (info) => {
    if (!info) return null;
    const scores = [];
    if (info.tmdb) scores.push(info.tmdb);
    if (info.imdb) scores.push(info.imdb);
    if (info.rottentomatoes != null) scores.push(info.rottentomatoes / 10);
    if (scores.length === 0) return null;
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return Math.round(avg * 10) / 10;
};

// Consensus score formatted as a display percentage (0-100).
export const consensusPercent = (info) => {
    const score = consensusScore10(info);
    return score == null ? null : Math.round(score * 10);
};

// Vault sort options that rank by normalized 0-10 cross-source scores.
export const SCORE_SORT_OPTIONS = ['TMDB Score', 'IMDb Score', 'Rotten Tomatoes', 'Avg of All 3'];

// Returns a 0-10 score for one of the score sort options, or null when the
// selected source has no rating for this item (missing scores sort last).
export const scoreSortValue = (item, ratings, source) => {
    const info = ratings?.[item.movieid ?? item.tvshowid ?? item.id] || null;
    switch (source) {
        case 'TMDB Score':
            return toFloat(info?.tmdb ?? item.vote_average);
        case 'IMDb Score':
            return toFloat(info?.imdb);
        case 'Rotten Tomatoes': {
            const rt = toFloat(info?.rottentomatoes);
            return rt == null ? null : rt / 10;
        }
        case 'Avg of All 3':
            return consensusScore10({
                tmdb: info?.tmdb ?? item.vote_average,
                imdb: info?.imdb,
                rottentomatoes: info?.rottentomatoes
            });
        default:
            return null;
    }
};

// Sort vault items by one of the cross-source score options, highest first.
// Items without a score for the selected source are placed last.
export const sortByScore = (items, ratings, source) => {
    if (!SCORE_SORT_OPTIONS.includes(source)) return items;
    return [...items].sort((a, b) => {
        const scoreA = scoreSortValue(a, ratings, source);
        const scoreB = scoreSortValue(b, ratings, source);
        if (scoreA == null && scoreB == null) return (a.name || '').localeCompare(b.name || '');
        if (scoreA == null) return 1;
        if (scoreB == null) return -1;
        return (scoreB - scoreA) || (a.name || '').localeCompare(b.name || '');
    });
};
