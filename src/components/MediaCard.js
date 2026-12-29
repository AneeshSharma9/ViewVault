import React, { useEffect, useRef } from 'react';
import { toScorePercent, consensusScore10 } from '../utils/ratings';

const MediaCard = ({
    item,
    type, // 'movie' or 'tv'
    watchSites,
    selectedProviders,
    getProviderLogo,
    handleToggleWatched,
    handleDeleteClick,
    handleMoveClick,
    toComponentB,
    openWatchSite,
    toImdbParentsGuide,
    ratings = {}, // TMDB id -> { tmdb, imdb, rottentomatoes }
    index = 0
}) => {
    const cardRef = useRef(null);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const card = cardRef.current;
        const dropdown = dropdownRef.current;
        if (!card || !dropdown) return;

        const handleShow = () => card.classList.add('dropdown-open');
        const handleHide = () => card.classList.remove('dropdown-open');

        dropdown.addEventListener('show.bs.dropdown', handleShow);
        dropdown.addEventListener('hide.bs.dropdown', handleHide);
        dropdown.addEventListener('shown.bs.dropdown', handleShow);
        dropdown.addEventListener('hidden.bs.dropdown', handleHide);

        return () => {
            dropdown.removeEventListener('show.bs.dropdown', handleShow);
            dropdown.removeEventListener('hide.bs.dropdown', handleHide);
            dropdown.removeEventListener('shown.bs.dropdown', handleShow);
            dropdown.removeEventListener('hidden.bs.dropdown', handleHide);
        };
    }, []);

    const scoreTone = (voteAverage) => {
        const pct = toScorePercent(voteAverage);
        if (!pct) return 'vv-score--low';
        return `vv-score--${pct.tone}`;
    };

    const convertMinToHrMin = (minutes) => {
        if (isNaN(minutes) || minutes === null) return '—';
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        if (hours === 0) return `${remainingMinutes} min`;
        if (remainingMinutes === 0) return `${hours} hr`;
        return `${hours} hr ${remainingMinutes} min`;
    };

    const posterUrl = item.poster_path
        ? (item.poster_path.startsWith('http')
            ? item.poster_path
            : `https://image.tmdb.org/t/p/w185${item.poster_path.startsWith('/') ? item.poster_path : '/' + item.poster_path}`)
        : null;

    const year = type === 'movie'
        ? (item.releaseyear || '—')
        : (item.first_air_date ? item.first_air_date.substring(0, 4) : '—');

    const detailText = type === 'movie'
        ? convertMinToHrMin(item.runtime)
        : `${item.num_episodes || '—'} episodes`;

    const tmdbId = item.movieid || item.tvshowid || item.id;
    const scoreInfo = ratings?.[tmdbId] || null;
    const consensusScore = consensusScore10(scoreInfo);
    const tmdbScore = consensusScore ?? scoreInfo?.tmdb ?? item.vote_average;
    const imdbPercent = toScorePercent(scoreInfo?.imdb);
    const rtPercent = scoreInfo?.rottentomatoes != null ? toScorePercent(scoreInfo.rottentomatoes, true) : null;

    const visibleProviders = item.providers && item.providers.length > 0
        ? (selectedProviders && selectedProviders.length > 0
            ? item.providers.filter(p => selectedProviders.includes(p))
            : item.providers)
        : [];

    return (
        <li
            ref={cardRef}
            className={`vv-ledger-row vv-stagger${item.watched ? ' vv-ledger-row--watched' : ''}`}
        >
            <span className="vv-ledger-index">{String(index + 1).padStart(3, '0')}</span>

            <div className="vv-poster-menu">
                {posterUrl ? (
                    <div ref={dropdownRef} className="btn-group w-100">
                        <button
                            type="button"
                            className="vv-ledger-poster"
                            data-bs-toggle="dropdown"
                            aria-expanded="false"
                            aria-label={`Options for ${item.name}`}
                            title={`Options for ${item.name}`}
                        >
                            <img
                                src={posterUrl}
                                alt={item.name}
                                loading="lazy"
                                onError={(e) => { e.target.style.display = 'none'; }}
                            />
                        </button>
                        <ul className="dropdown-menu p-1">
                            <li><button className="dropdown-item" onClick={() => toComponentB(item)}>More like this</button></li>
                            {watchSites.length > 0 && <li><hr className="dropdown-divider" /></li>}
                            {watchSites.map((site, i) => (
                                <li key={i}>
                                    <button className="dropdown-item" onClick={() => openWatchSite(item.name, site)}>
                                        Stream on {site.name}
                                    </button>
                                </li>
                            ))}
                            {type === 'movie' && toImdbParentsGuide && (
                                <>
                                    <li><hr className="dropdown-divider" /></li>
                                    <li>
                                        <button className="dropdown-item" onClick={() => toImdbParentsGuide(item.imdbid)}>
                                            IMDb Parents Guide
                                        </button>
                                    </li>
                                </>
                            )}
                        </ul>
                    </div>
                ) : (
                    <div className="vv-ledger-poster vv-ledger-poster--empty" aria-label="No poster">
                        {year}
                    </div>
                )}
            </div>

            <div className="vv-ledger-info">
                <h2 className="vv-ledger-title">{item.name}</h2>
                <div className="vv-ledger-meta">
                    <span>{year}</span>
                    <span>{detailText}</span>
                    <span className="vv-flag">{item.agerating || 'NR'}</span>
                </div>
                <div className="vv-ledger-genres">{item.genres || 'No genres listed'}</div>
                {visibleProviders.length > 0 && (
                    <div className="vv-ledger-providers">
                        {visibleProviders.map((provider, idx) => {
                            const logo = getProviderLogo(provider);
                            return logo ? (
                                <img
                                    key={idx}
                                    src={logo}
                                    alt={provider}
                                    title={provider}
                                    className="vv-provider-logo"
                                    loading="lazy"
                                />
                            ) : (
                                <span key={idx} className="vv-provider-name">{provider}</span>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="vv-ledger-scores">
                {tmdbScore > 0 && (
                    <span className={`vv-score ${scoreTone(tmdbScore)}`} title="TMDB score">
                        TMDB <strong>{(tmdbScore * 10).toFixed(0)}%</strong>
                    </span>
                )}
                {imdbPercent && (
                    <span className={`vv-score ${scoreTone(scoreInfo.imdb)}`} title="IMDb rating">
                        IMDb <strong>{scoreInfo.imdb.toFixed(1)}</strong>
                    </span>
                )}
                {rtPercent && (
                    <span className={`vv-score ${scoreTone(scoreInfo.rottentomatoes / 10)}`} title="Rotten Tomatoes critic score">
                        RT <strong>{rtPercent.percent}%</strong>
                    </span>
                )}
                {item.watched && item.user_rating !== undefined && item.user_rating !== null && (
                    <span className={`vv-score vv-score--user ${scoreTone(item.user_rating)}`} title="Your rating">
                        YOU <strong>{item.user_rating}/10</strong>
                    </span>
                )}
            </div>

            <div className="vv-ledger-actions">
                <button
                    type="button"
                    className={`vv-watched-toggle${item.watched ? ' active' : ''}`}
                    onClick={() => handleToggleWatched(item, item.watched)}
                    aria-label={item.watched ? `Mark ${item.name} as unwatched` : `Mark ${item.name} as watched`}
                    title={item.watched ? 'Mark as unwatched' : 'Mark as watched'}
                >
                    {item.watched ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M12.736 3.97a.733.733 0 0 1 1.047 0c.286.289.29.756.01 1.05L7.88 12.01a.733.733 0 0 1-1.065.02L3.217 8.384a.757.757 0 0 1 0-1.06.733.733 0 0 1 1.047 0l2.578 2.576L12.736 3.97z" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
                            <path d="M0 8s3-5.5 8-5.5S16 8 16 8s-3 5.5-8 5.5S0 8 0 8zm8 3.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" />
                        </svg>
                    )}
                </button>
                {handleMoveClick && (
                    <button className="vv-action-mini" onClick={() => handleMoveClick(item)} title="Move to another vault">
                        Move
                    </button>
                )}
                <button className="vv-action-mini" onClick={() => handleDeleteClick(item)} title="Remove from vault">
                    Remove
                </button>
            </div>
        </li>
    );
};

export default MediaCard;
