// AniList integration for syncing a personal AniList list (e.g. the anime
// list at https://anilist.co/user/Perplexiz/animelist) into a view-vault
// custom vault via the "Sync with AniList" button.
//
// AniList exposes a free public GraphQL API at https://graphql.anilist.co/.
// Requests can be made from the browser without any API key for public user
// lists, and CORS is open (Access-Control-Allow-Origin: *), so no backend
// proxy is needed in this static React frontend.

import { db } from './firebase';
import { ref, push, update } from 'firebase/database';

const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co/';
export const ANILIST_USER = process.env.REACT_APP_ANILIST_USER || '';
const ANILIST_MEDIA_TYPE = 'ANIME';

const gqlFetch = async (query, variables) => {
    const response = await fetch(ANILIST_GRAPHQL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
    });
    const data = await response.json();
    const errorMessage = data?.errors?.[0]?.message;
    if (!response.ok || errorMessage) {
        throw new Error(errorMessage || `AniList request failed with status ${response.status}`);
    }
    return (data?.data) || {};
};

// Fetch a user's full list (all status lists + custom lists) as flattened entries.
export const fetchAnilistAnimeList = async (username = ANILIST_USER) => {
    const userData = await gqlFetch(
        `query ($name: String!) { User(name: $name) { id } }`,
        { name: username }
    );
    const userId = userData?.User?.id;
    if (!userId) throw new Error(`AniList user "${username}" not found`);

    const listData = await gqlFetch(
        `query ($type: MediaType!, $userId: Int!) {
            MediaListCollection(type: $type, userId: $userId) {
                lists {
                    name
                    entries {
                        id
                        status
                        score
                        media {
                            id
                            type
                            title { romaji english }
                            startDate { year }
                        }
                    }
                }
            }
        }`,
        { type: ANILIST_MEDIA_TYPE, userId }
    );

    const lists = listData?.MediaListCollection?.lists || [];
    const entries = [];
    lists.forEach(list => (list.entries || []).forEach(entry => entries.push({ ...entry, listName: list.name })));
    return entries;
};

// Resolve an AniList entry to a TMDB movie/TV record so it can be stored in a
// vault item. Tries TV first (anime series live there), then movie.
// AniList splits seasons into separate entries ("Attack on Titan Season 2"),
// so fall back to progressively stripped title variants when the full title
// doesn't resolve (TMDB doesn't model seasons as standalone vault entries).
export const resolveAnilistEntryToTmdb = async (entry, apiKey) => {
    const media = entry?.media || {};
    const title = media.title?.english || media.title?.romaji || media.title?.native || '';
    const year = media.startDate?.year || null;
    const query = (title || '').trim();
    if (!query) return null;

    const titleVariants = [];
    if (query) titleVariants.push(query);
    const stripped = query.replace(/\s+(?:Season|Part|Series)\s+\d+\s*$/i, '').trim();
    if (stripped && stripped !== query) titleVariants.push(stripped);

    const yearParam = year ? `&year=${year}` : '';
    try {
        let result = null;
        for (const variant of titleVariants) {
            result = null;
            for (const endpoint of ['tv', 'movie']) {
                const url = `https://api.themoviedb.org/3/search/${endpoint}?api_key=${apiKey}&query=${encodeURIComponent(variant)}&first=5${yearParam}`;
                const response = await fetch(url);
                const data = await response.json();
                const found = (data?.results || [])[0];
                if (found) { result = { ...found, media_type: endpoint === 'tv' ? 'TV' : 'Movie' }; break; }
            }
            if (result) break;
        }
        if (!result) return null;

        const detailsUrl = `https://api.themoviedb.org/3/${result.media_type === 'TV' ? 'tv' : 'movie'}/${result.id}?api_key=${apiKey}`;
        const detailsResponse = await fetch(detailsUrl);
        const details = await detailsResponse.json();

        const providersUrl = `https://api.themoviedb.org/3/${result.media_type === 'TV' ? 'tv' : 'movie'}/${result.id}/watch/providers?api_key=${apiKey}`;
        const providersResponse = await fetch(providersUrl);
        const providersData = await providersResponse.json();

        // Age certification (US) via TMDB: content_ratings for TV, release_dates for movie
        let agerating = null;
        try {
            const url = result.media_type === 'TV'
                ? `https://api.themoviedb.org/3/tv/${result.id}/content_ratings?api_key=${apiKey}`
                : `https://api.themoviedb.org/3/movie/${result.id}/release_dates?api_key=${apiKey}`;
            const res = await fetch(url);
            const data = await res.json();
            if (result.media_type === 'TV') {
                agerating = data?.results?.US?.rating || null;
            } else {
                const usEntry = (data?.results || []).find(r => r.iso_3166_1 === 'US');
                agerating = usEntry?.release_dates?.[0]?.certification || null;
            }
        } catch (e) { agerating = null; }

        // IMDb id (for parental guide links)
        let imdbid = null;
        try {
            const extUrl = `https://api.themoviedb.org/3/${result.media_type === 'TV' ? 'tv' : 'movie'}/${result.id}/external_ids?api_key=${apiKey}`;
            const extResponse = await fetch(extUrl);
            const extData = await extResponse.json();
            imdbid = extData?.imdb_id || null;
        } catch (e) { imdbid = null; }

        // Episode count for TV entries (sum across seasons)
        let numEpisodes = null;
        if (result.media_type === 'TV') {
            try {
                const seasonsUrl = `https://api.themoviedb.org/3/tv/${result.id}/seasons?api_key=${apiKey}&limit=100`;
                const seasonsResponse = await fetch(seasonsUrl);
                const seasonsData = await seasonsResponse.json();
                const total = (seasonsData?.results || []).reduce((sum, s) => sum + (s.episode_count || 0), 0);
                if (total > 0) numEpisodes = total;
            } catch (e) { numEpisodes = null; }
        }

        const genres = (details?.genres || []).map(g => g.name).join(' • ');
        const releaseYear = (
            details?.release_date?.substring(0, 4) ||
            details?.first_air_date?.substring(0, 4) ||
            null
        );

        return {
            tmdbId: result.id,
            tmdbType: result.media_type,
            title: result.title || result.name,
            year: releaseYear,
            poster_path: result.poster_path || null,
            vote_average: result.vote_average ?? details?.vote_average ?? null,
            runtime: details?.runtime ?? null,
            genres,
            releaseyear: releaseYear,
            agerating,
            first_air_date: details?.first_air_date || null,
            num_episodes: numEpisodes,
            imdbid,
            providers: providersData?.results?.US?.flatrate?.map(p => p.provider_name) || [],
        };
    } catch (error) {
        return null;
    }
};

// Map an AniList entry (+ resolved TMDB record) into the vault item shape
// used by the app. COMPLETED entries become watched with the personal score;
// PLANNING / CURRENT / PAUSED entries become watchlist entries.
export const buildVaultItemFromAnilistEntry = (entry, tmdb, type) => {
    const isWatched = entry?.status === 'COMPLETED';
    const score = parseFloat(entry?.score);
    const userRating = isWatched && !isNaN(score) && score > 0 ? score : null;

    const base = {
        watched: isWatched,
        user_rating: userRating,
        runtime: tmdb?.runtime ?? null,
        providers: tmdb?.providers || [],
        voteaverage: tmdb?.vote_average ?? null,
        genres: tmdb?.genres || null,
        releaseyear: tmdb?.releaseyear || null,
        agerating: tmdb?.agerating ?? null,
        first_air_date: tmdb?.first_air_date ?? null,
        num_episodes: tmdb?.num_episodes ?? null,
        imdbid: tmdb?.imdbid ?? null,
        poster_path: tmdb?.poster_path || null,
    };

    if (type === 'movie') {
        return { ...base, movietitle: tmdb?.title, movieid: tmdb?.tmdbId };
    }
    return { ...base, tvshowtitle: tmdb?.title, tvshowid: tmdb?.tmdbId };
};

// Sync an AniList list into a view-vault (custom or default) and add any
// entries that aren't already in the vault. Existing entries get their metadata
// refreshed (providers, year, rating, episodes, ...) without touching the user's
// watched/rating state. Returns { added, skipped, failed, addedTitles, skippedTitles, failedTitles }.
export const syncAnilistToVault = async ({ uid, listId, type, username, tmdbApiKey, existingTmdbIds = new Set(), existingItems = [] }) => {
    const entries = await fetchAnilistAnimeList(username);
    const defaultSegment = type === 'movie' ? 'movies' : 'tvshows';
    const basePath = listId
        ? `users/${uid}/customwatchlists/${listId}`
        : `users/${uid}/defaultwatchlists/${defaultSegment}`;
    const itemsRef = ref(db, `${basePath}/items`);

    const metadata = (tmdb) => ({
        runtime: tmdb?.runtime ?? null,
        providers: tmdb?.providers || [],
        voteaverage: tmdb?.vote_average ?? null,
        genres: tmdb?.genres || null,
        releaseyear: tmdb?.releaseyear || null,
        agerating: tmdb?.agerating ?? null,
        first_air_date: tmdb?.first_air_date ?? null,
        num_episodes: tmdb?.num_episodes ?? null,
        imdbid: tmdb?.imdbid ?? null,
        poster_path: tmdb?.poster_path || null,
    });

    const result = { added: 0, skipped: 0, failed: 0, addedTitles: [], skippedTitles: [], failedTitles: [] };

    for (const entry of entries) {
        if (entry.status === 'DROPPED') continue;
        const tmdb = await resolveAnilistEntryToTmdb(entry, tmdbApiKey);
        if (!tmdb) { result.failed++; result.failedTitles.push((entry?.media?.title?.english || entry?.media?.title?.romaji || '').trim() || 'Unknown'); continue; }
        const tmdbId = String(tmdb.tmdbId);
        const existing = existingItems.find(i => String(i.tmdbId) === tmdbId);
        if (existingTmdbIds.has(tmdbId)) {
            // Already in the vault: refresh metadata (keep user's watched/rating state)
            if (existing?.id) {
                try {
                    await update(ref(db, `${basePath}/items/${existing.id}`), metadata(tmdb));
                } catch (e) { /* fall through to skip count */ }
            }
            result.skipped++;
            result.skippedTitles.push(tmdb.title);
            continue;
        }
        const item = buildVaultItemFromAnilistEntry(entry, tmdb, type);
        await push(itemsRef, item);
        existingTmdbIds.add(tmdbId);
        result.added++;
        result.addedTitles.push(tmdb.title);
    }

    return result;
};
