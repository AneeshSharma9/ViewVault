import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";

const MobileBottomNav = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchPickerOpen, setSearchPickerOpen] = useState(false);

    const path = location.pathname;
    const isSearch = path === "/searchmovie" || path === "/searchtv";
    const isMovies = path === "/movies";
    const isShows = path === "/tvshows";
    const isVaults = path === "/vaults";

    useEffect(() => {
        setSearchPickerOpen(false);
    }, [location.pathname, location.search]);

    useEffect(() => {
        if (!searchPickerOpen) return undefined;
        const onKey = (e) => { if (e.key === "Escape") setSearchPickerOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [searchPickerOpen]);

    const itemClass = (active) => `vv-mobile-tab${active ? " is-active" : ""}`;

    const openSearch = (target) => {
        setSearchPickerOpen(false);
        navigate(target);
    };

    return (
        <>
            <nav
                className="vv-mobile-bottom-nav d-lg-none"
                aria-label="Primary mobile"
                style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom) / 2)" }}
            >
                <div className="vv-mobile-bottom-pill">
                <NavLink to="/" end className={({ isActive }) => itemClass(isActive)} aria-label="Home">
                    <span className="vv-mobile-tab-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 10.5 12 3l9 7.5" />
                            <path d="M5 9.5V20h14V9.5" />
                            <path d="M9.5 20v-6h5v6" />
                        </svg>
                    </span>
                    <span className="vv-mobile-tab-label">Home</span>
                </NavLink>

                <button
                    type="button"
                    className={itemClass(isSearch || searchPickerOpen)}
                    aria-label="Search"
                    aria-haspopup="dialog"
                    aria-expanded={searchPickerOpen}
                    onClick={() => setSearchPickerOpen((o) => !o)}
                >
                    <span className="vv-mobile-tab-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="6.5" />
                            <path d="m16.2 16.2 4.3 4.3" />
                        </svg>
                    </span>
                    <span className="vv-mobile-tab-label">Search</span>
                </button>

                <NavLink to="/movies" className={itemClass(isMovies)} aria-label="Movies">
                    <span className="vv-mobile-tab-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="4" width="18" height="14" rx="1.5" />
                            <path d="M8 4v14M16 4v14M3 8h5M3 16h5M16 8h5M16 16h5" />
                        </svg>
                    </span>
                    <span className="vv-mobile-tab-label">Movies</span>
                </NavLink>

                <NavLink to="/tvshows" className={itemClass(isShows)} aria-label="TV Shows">
                    <span className="vv-mobile-tab-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="5" width="18" height="12" rx="1.5" />
                            <path d="M8 20h8M10 17l-1 3M14 17l1 3" />
                        </svg>
                    </span>
                    <span className="vv-mobile-tab-label">TV</span>
                </NavLink>

                <NavLink to="/vaults" className={itemClass(isVaults)} aria-label="My Vaults">
                    <span className="vv-mobile-tab-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5v-9Z" />
                            <path d="M8 10h8M8 14h5" />
                        </svg>
                    </span>
                    <span className="vv-mobile-tab-label">Vaults</span>
                </NavLink>
                </div>
            </nav>

            {searchPickerOpen && (
                <div className="vv-mobile-search-sheet d-lg-none" role="dialog" aria-modal="true" aria-label="Choose search type">
                    <button
                        type="button"
                        className="vv-mobile-search-sheet-backdrop"
                        aria-label="Close search picker"
                        onClick={() => setSearchPickerOpen(false)}
                    />
                    <div className="vv-mobile-search-sheet-panel">
                        <div className="vv-mobile-search-sheet-handle" aria-hidden="true" />
                        <p className="vv-kicker vv-mobile-search-sheet-kicker">Search</p>
                        <h2 className="vv-mobile-search-sheet-title">What are you looking for?</h2>
                        <div className="vv-mobile-search-sheet-actions">
                            <button
                                type="button"
                                className={`vv-mobile-search-option${path === "/searchmovie" ? " is-active" : ""}`}
                                onClick={() => openSearch("/searchmovie")}
                            >
                                <span className="vv-mobile-search-option-icon" aria-hidden="true">🎬</span>
                                <span className="vv-mobile-search-option-text">
                                    <span className="vv-mobile-search-option-name">Search Movies</span>
                                    <span className="vv-mobile-search-option-desc">Find films to add to a vault</span>
                                </span>
                            </button>
                            <button
                                type="button"
                                className={`vv-mobile-search-option${path === "/searchtv" ? " is-active" : ""}`}
                                onClick={() => openSearch("/searchtv")}
                            >
                                <span className="vv-mobile-search-option-icon" aria-hidden="true">📺</span>
                                <span className="vv-mobile-search-option-text">
                                    <span className="vv-mobile-search-option-name">Search TV Shows</span>
                                    <span className="vv-mobile-search-option-desc">Find series to add to a vault</span>
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default MobileBottomNav;
