import { useState } from "react";
import { createPortal } from "react-dom";
import { toScorePercent, consensusScore10 } from "../utils/ratings";

const MovieCardGrid = ({ movies, genres, movieRatings, addedMovies, customVaults, handleAddMovie, defaultVaultName, loading, ratings = {}, handleMoveTo }) => {
    const [selectedMovieDescription, setSelectedMovieDescription] = useState(null);

    const getPosterScore = (movie) => {
        const scoreInfo = ratings?.[movie.id];
        const consensusScore = consensusScore10(scoreInfo);
        const score = consensusScore ?? movie.vote_average ?? null;
        return score != null ? `${(score * 10).toFixed(0)}%` : null;
    };

    if (!movies || movies.length === 0) {
        return null;
    }

    return (
        <>
            <div className="vv-grid">
                {movies.map((movie) => {
                    const title = movie.title || movie.name;
                    const year = (movie.release_date || movie.first_air_date || '').substring(0, 4) || '—';
                    const genreNames = movie.genre_ids?.slice(0, 2).map(id => genres?.find(g => g.id === id)?.name).filter(Boolean).join(' · ');
                    const inVault = addedMovies?.[movie.id];
                    const posterUrl = movie.poster_path
                        ? (movie.poster_path.startsWith('http') ? movie.poster_path : `https://image.tmdb.org/t/p/w500${movie.poster_path}`)
                        : null;
                    const scoreInfo = ratings?.[movie.id];

                    return (
                        <article className="vv-card vv-stagger" key={movie.id}>
                            <div className="vv-card-poster-area">
                                {posterUrl ? (
                                    <img src={posterUrl} className="vv-card-poster" alt={title} loading="lazy" />
                                ) : (
                                    <div className="vv-card-poster vv-card-poster--empty">No artwork</div>
                                )}
                                <div className="vv-card-flags">
                                    {getPosterScore(movie) && <span className="vv-card-rating-chip">{getPosterScore(movie)}</span>}
                                    {movieRatings?.[movie.id] && <span className="vv-flag">{movieRatings[movie.id]}</span>}
                                </div>
                            </div>

                            <div className="vv-card-body">
                                <h3 className="vv-card-title">{title}</h3>
                                <div className="vv-card-meta">
                                    {year}{genreNames ? ` · ${genreNames}` : ''}
                                </div>

                                {inVault && (
                                    <span
                                        className={`vv-card-rating-chip${inVault.watched ? ' vv-card-rating-chip--in' : ''}`}
                                        title={inVault.watched ? `Watched${inVault.vaultName ? ` · In ${inVault.vaultName}` : ''}` : `In ${inVault.vaultName || defaultVaultName || 'Vault'}`}
                                    >
                                        {inVault.watched ? 'Watched' : 'Saved'} · {inVault.vaultName || defaultVaultName || 'Vault'}
                                    </span>
                                )}

                                {scoreInfo && (
                                    <div className="vv-card-scores">
                                        {scoreInfo.tmdb > 0 && (
                                            <span className={`vv-score ${toScorePercent(scoreInfo.tmdb).textClass}`} title="TMDB rating">
                                                TMDB <strong>{(scoreInfo.tmdb * 10).toFixed(0)}%</strong>
                                            </span>
                                        )}
                                        {scoreInfo.imdb != null && (
                                            <span className={`vv-score ${toScorePercent(scoreInfo.imdb).textClass}`} title="IMDb rating">
                                                IMDb <strong>{scoreInfo.imdb}</strong>
                                            </span>
                                        )}
                                        {scoreInfo.rottentomatoes != null && (
                                            <span className={`vv-score ${toScorePercent(scoreInfo.rottentomatoes, true).textClass}`} title="Rotten Tomatoes critic score">
                                                RT <strong>{toScorePercent(scoreInfo.rottentomatoes, true).percent}%</strong>
                                            </span>
                                        )}
                                    </div>
                                )}

                                <p className="vv-card-desc">
                                    {movie.overview || 'No description available for this title.'}
                                </p>
                                {movie.overview && movie.overview.length > 100 && (
                                    <button
                                        className="vv-btn--link"
                                        onClick={() => setSelectedMovieDescription(movie)}
                                    >
                                        Read more →
                                    </button>
                                )}

                                <div className="vv-card-actions">
                                    {inVault?.watched ? (
                                        <button className="vv-btn w-100" type="button" disabled>
                                            Watched · {inVault.vaultName || defaultVaultName || 'Vault'}
                                        </button>
                                    ) : inVault ? (
                                        <div className="dropdown w-100">
                                            <button className="vv-btn w-100 dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                                                Move to Vault
                                            </button>
                                            <ul className="dropdown-menu dropdown-menu-end w-100">
                                                {customVaults && customVaults.map(v => (
                                                    <li key={v.id}>
                                                        <button className="dropdown-item" onClick={() => (handleMoveTo ? handleMoveTo(movie, v.id) : handleAddMovie(movie, v.id))}>
                                                            {v.name}
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    ) : (
                                        <div className="dropdown w-100">
                                            <button className="vv-btn vv-btn--primary w-100 dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                                                + Add to Vault
                                            </button>
                                            <ul className="dropdown-menu dropdown-menu-end w-100">
                                                <li><button className="dropdown-item" onClick={() => handleAddMovie(movie)}>{defaultVaultName || "Main List"}</button></li>
                                                {customVaults && customVaults.length > 0 && <li><hr className="dropdown-divider" /></li>}
                                                {customVaults && customVaults.map(list => (
                                                    <li key={list.id}>
                                                        <button className="dropdown-item" onClick={() => handleAddMovie(movie, list.id)}>{list.name}</button>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>

            {selectedMovieDescription && createPortal(
                <div className="modal fade show d-block vv-modal-backdrop" tabIndex="-1" onClick={() => setSelectedMovieDescription(null)}>
                    <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-content">
                            <div className="vv-modal-head">
                                <h5 className="vv-modal-title">{selectedMovieDescription.title || selectedMovieDescription.name}</h5>
                                <button type="button" className="btn-close" onClick={() => setSelectedMovieDescription(null)} aria-label="Close" />
                            </div>
                            <div className="vv-modal-body">
                                <p className="vv-modal-copy">{selectedMovieDescription.overview || 'No description available.'}</p>
                            </div>
                            <div className="vv-modal-foot">
                                <button type="button" className="vv-btn" onClick={() => setSelectedMovieDescription(null)}>Close</button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

export default MovieCardGrid;
