import { useState, useEffect, useRef } from "react";
import { auth, db, signInWithGooglePopup } from "../utils/firebase";
import { signOut } from "firebase/auth";
import { useTheme } from "../context/ThemeContext";
import { NavLink, useLocation } from "react-router-dom";
import useUserVaults from "../hooks/useUserVaults";
import { ref, push } from "firebase/database";

const Navbar = () => {
    const { isDarkMode, toggleTheme } = useTheme();
    const [uid, setUid] = useState(auth.currentUser?.uid ?? null);
    const [authLoading, setAuthLoading] = useState(!auth.currentUser);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(null);
    const desktopNavRef = useRef(null);
    const dropdownTimerRef = useRef(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [createError, setCreateError] = useState("");
    const [newListName, setNewListName] = useState("");
    const [newListType, setNewListType] = useState("movies");
    const { customVaults } = useUserVaults();
    const location = useLocation();

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(user => {
            setUid(user ? user.uid : null);
            setAuthLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const handleLogin = async () => {
        try {
            await signInWithGooglePopup();
        } catch (error) {
            console.error('Error signing in:', error.message);
        }
    };

    const handleSignOut = () => {
        signOut(auth).catch((error) => console.error('Error signing out:', error.message));
        setMobileOpen(false);
    };

    const handleCreateVault = async () => {
        if (!newListName.trim() || !uid) return;
        setCreateError("");
        try {
            const vaultsRef = ref(db, `users/${uid}/customwatchlists`);
            await push(vaultsRef, {
                name: newListName.trim(),
                type: newListType,
                createdAt: Date.now()
            });
            setShowCreateModal(false);
            setNewListName("");
        } catch (error) {
            console.error('Error creating vault:', error);
            setCreateError(`Could not create vault: ${error.message}`);
        }
    };

    const handleNavClick = () => setMobileOpen(false);

    const clearDropdownTimer = () => {
        if (dropdownTimerRef.current) {
            clearTimeout(dropdownTimerRef.current);
            dropdownTimerRef.current = null;
        }
    };

    // Desktop hover open/close — restricted to mouse pointers so touch taps
    // fall through to the click handler instead of double-toggling.
    const handleDropdownEnter = (e, name) => {
        if (e.pointerType !== 'mouse') return;
        clearDropdownTimer();
        setOpenDropdown(name);
    };

    const handleDropdownLeave = (e) => {
        if (e.pointerType !== 'mouse') return;
        clearDropdownTimer();
        dropdownTimerRef.current = setTimeout(() => {
            setOpenDropdown(null);
            dropdownTimerRef.current = null;
        }, 200);
    };

    const toggleDropdown = (name) => {
        clearDropdownTimer();
        setOpenDropdown(prev => (prev === name ? null : name));
    };

    const closeDropdowns = () => {
        clearDropdownTimer();
        setOpenDropdown(null);
    };

    useEffect(() => {
        closeDropdowns();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname, location.search]);

    useEffect(() => {
        if (!openDropdown) return undefined;
        const handleOutsideClick = (e) => {
            if (desktopNavRef.current && !desktopNavRef.current.contains(e.target)) {
                setOpenDropdown(null);
            }
        };
        const handleEscape = (e) => {
            if (e.key === 'Escape') setOpenDropdown(null);
        };
        document.addEventListener('click', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('click', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [openDropdown]);

    useEffect(() => () => clearTimeout(dropdownTimerRef.current), []);

    const navLinkClass = ({ isActive }) => `vv-nav-link${isActive ? ' active' : ''}`;

    const searchToggleClass = () => {
        const onSearchPage = location.pathname === '/searchmovie' || location.pathname === '/searchtv';
        return `vv-nav-link dropdown-toggle${onSearchPage ? ' active' : ''}`;
    };

    const vaultsToggleClass = () => {
        const onVaultPage = location.pathname === '/movies' || location.pathname === '/tvshows';
        return `vv-nav-link dropdown-toggle${onVaultPage ? ' active' : ''}`;
    };

    const defaultVaultLinkClass = (targetType) => ({ isActive }) => {
        const listId = new URLSearchParams(location.search).get('list');
        const isActiveTarget = isActive && !listId && location.pathname === `/${targetType}`;
        return `vv-nav-link${isActiveTarget ? ' active' : ''}`;
    };

    const defaultVaultDropdownClass = (targetType) => ({ isActive }) => {
        const listId = new URLSearchParams(location.search).get('list');
        const isActiveTarget = isActive && !listId && location.pathname === `/${targetType}`;
        return `dropdown-item${isActiveTarget ? ' active' : ''}`;
    };

    const customVaultLinkClass = (vault) => ({ isActive }) => {
        const listId = new URLSearchParams(location.search).get('list');
        const isActiveTarget = isActive && listId === vault.id && location.pathname === `/${vault.type === 'movies' ? 'movies' : 'tvshows'}`;
        return `vv-nav-link${isActiveTarget ? ' active' : ''}`;
    };

    const customVaultDropdownClass = (vault) => ({ isActive }) => {
        const listId = new URLSearchParams(location.search).get('list');
        const isActiveTarget = isActive && listId === vault.id && location.pathname === `/${vault.type === 'movies' ? 'movies' : 'tvshows'}`;
        return `dropdown-item${isActiveTarget ? ' active' : ''}`;
    };

    const renderAuthButton = () => {
        if (authLoading) {
            return <span className="vv-nav-auth-placeholder" role="status" aria-label="Checking sign-in status" />;
        }
        return uid ? (
            <button className="vv-nav-text-btn" onClick={handleSignOut} title="Sign out">
                Sign out
            </button>
        ) : (
            <button className="vv-nav-text-btn" onClick={handleLogin} title="Sign in with Google">
                Sign in
            </button>
        );
    };

    return (
        <>
            <nav className="navbar sticky-top vv-nav navbar-bg px-0 py-0">
                <div className="vv-nav-inner">
                    <button
                        className="vv-nav-icon d-lg-none"
                        onClick={() => setMobileOpen(o => !o)}
                        aria-label="Toggle navigation menu"
                        aria-expanded={mobileOpen}
                    >
                        {mobileOpen ? '×' : '≡'}
                    </button>

                    <NavLink to="/" className="vv-nav-brand" onClick={handleNavClick}>
                        <span>ViewVault</span>
                    </NavLink>

                    <nav className="vv-nav-links d-none d-lg-flex" ref={desktopNavRef}>
                        <div
                            className={`vv-nav-dropdown${openDropdown === 'search' ? ' show' : ''}`}
                            onPointerEnter={(e) => handleDropdownEnter(e, 'search')}
                            onPointerLeave={handleDropdownLeave}
                        >
                            <button
                                className={searchToggleClass()}
                                type="button"
                                aria-haspopup="true"
                                aria-expanded={openDropdown === 'search'}
                                onClick={() => toggleDropdown('search')}
                            >
                                Search
                            </button>
                            <ul className={`dropdown-menu${openDropdown === 'search' ? ' show' : ''}`}>
                                <li><NavLink to="/searchmovie" className="dropdown-item" onClick={closeDropdowns}>Search Movies</NavLink></li>
                                <li><NavLink to="/searchtv" className="dropdown-item" onClick={closeDropdowns}>Search TV</NavLink></li>
                            </ul>
                        </div>

                        <NavLink to="/movienyte" className={navLinkClass}>MovieNyte</NavLink>

                        <span className="vv-nav-divider" aria-hidden="true" />

                        <div
                            className={`vv-nav-dropdown${openDropdown === 'vaults' ? ' show' : ''}`}
                            onPointerEnter={(e) => handleDropdownEnter(e, 'vaults')}
                            onPointerLeave={handleDropdownLeave}
                        >
                            <button
                                className={vaultsToggleClass()}
                                type="button"
                                aria-haspopup="true"
                                aria-expanded={openDropdown === 'vaults'}
                                onClick={() => toggleDropdown('vaults')}
                            >
                                My Vaults
                            </button>
                            <ul className={`dropdown-menu vv-dropdown-scroll${openDropdown === 'vaults' ? ' show' : ''}`}>
                                <li><NavLink to="/movies" className={defaultVaultDropdownClass('movies')} onClick={closeDropdowns}>Movies</NavLink></li>
                                <li><NavLink to="/tvshows" className={defaultVaultDropdownClass('tvshows')} onClick={closeDropdowns}>TV Shows</NavLink></li>
                                <li><hr className="dropdown-divider" /></li>
                                {customVaults.length > 0 ? (
                                    customVaults.map(vault => (
                                        <li key={vault.id}>
                                            <NavLink
                                                to={`/${vault.type === 'movies' ? 'movies' : 'tvshows'}?list=${vault.id}`}
                                                className={customVaultDropdownClass(vault)}
                                                onClick={closeDropdowns}
                                            >
                                                {vault.name}
                                            </NavLink>
                                        </li>
                                    ))
                                ) : (
                                    <li>
                                        <span className="dropdown-item-text">
                                            {uid ? 'No custom vaults yet' : 'Log in to see your vaults'}
                                        </span>
                                    </li>
                                )}
                            </ul>
                        </div>
                    </nav>

                    <div className="vv-nav-actions">
                        <button
                            className="vv-btn vv-btn--primary vv-nav-create d-none d-md-inline-flex"
                            onClick={() => { setCreateError(""); setShowCreateModal(true); }}
                            disabled={!uid}
                            title={uid ? 'Create a new vault' : 'Log in to create a vault'}
                        >
                            + New Vault
                        </button>
                        <button
                            type="button"
                            className="vv-nav-icon vv-theme-toggle"
                            onClick={toggleTheme}
                            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                        >
                            {isDarkMode ? (
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                                    <circle cx="12" cy="12" r="4" />
                                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                                </svg>
                            ) : (
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
                                </svg>
                            )}
                        </button>
                        {renderAuthButton()}
                    </div>
                </div>

                {mobileOpen && (
                    <div className="topnav-mobile vv-nav-mobile d-lg-none">
                        <div className="vv-nav-mobile-sep">Search</div>
                        <NavLink to="/searchmovie" className={navLinkClass} onClick={handleNavClick}>Search Movies</NavLink>
                        <NavLink to="/searchtv" className={navLinkClass} onClick={handleNavClick}>Search TV</NavLink>
                        <div className="vv-nav-mobile-sep">Tools</div>
                        <NavLink to="/movienyte" className={navLinkClass} onClick={handleNavClick}>MovieNyte</NavLink>
                        <div className="vv-nav-mobile-sep">My Vaults</div>
                        <NavLink to="/movies" className={defaultVaultLinkClass('movies')} onClick={handleNavClick}>Movies</NavLink>
                        <NavLink to="/tvshows" className={defaultVaultLinkClass('tvshows')} onClick={handleNavClick}>TV Shows</NavLink>
                        {customVaults.length > 0 ? (
                            customVaults.map(vault => (
                                <NavLink
                                    key={vault.id}
                                    to={`/${vault.type === 'movies' ? 'movies' : 'tvshows'}?list=${vault.id}`}
                                    className={customVaultLinkClass(vault)}
                                    onClick={handleNavClick}
                                >
                                    {vault.name}
                                </NavLink>
                            ))
                        ) : (
                            <div className="vv-nav-mobile-empty">
                                {uid ? 'No custom vaults yet' : 'Log in to see your vaults'}
                            </div>
                        )}
                        <button
                            className="vv-btn vv-btn--primary mt-2"
                            onClick={() => { setCreateError(""); setShowCreateModal(true); setMobileOpen(false); }}
                            disabled={!uid}
                        >
                            + New Vault
                        </button>
                    </div>
                )}
            </nav>

            {showCreateModal && (
                <div className="modal fade show d-block vv-modal-backdrop" tabIndex="-1" onClick={() => setShowCreateModal(false)}>
                    <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-content">
                            <div className="vv-modal-head">
                                <h5 className="vv-modal-title">Create New Vault</h5>
                                <button type="button" className="btn-close" aria-label="Close" onClick={() => setShowCreateModal(false)} />
                            </div>
                            <div className="vv-modal-body">
                                <label className="vv-field-label" htmlFor="new-vault-name">Vault Name</label>
                                <input
                                    id="new-vault-name"
                                    type="text"
                                    className="vv-input w-100 mb-3"
                                    value={newListName}
                                    onChange={(e) => setNewListName(e.target.value)}
                                    placeholder="Weekend watch"
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleCreateVault(); }}
                                />
                                <span className="vv-field-label">Vault Type</span>
                                <div className="vv-pills mb-3">
                                    <button
                                        type="button"
                                        className={`vv-pill${newListType === 'movies' ? ' vv-pill--active' : ''}`}
                                        onClick={() => setNewListType('movies')}
                                    >
                                        Movies
                                    </button>
                                    <button
                                        type="button"
                                        className={`vv-pill${newListType === 'tvshows' ? ' vv-pill--active' : ''}`}
                                        onClick={() => setNewListType('tvshows')}
                                    >
                                        TV Shows
                                    </button>
                                </div>
                                {createError && <div className="vv-status-box vv-status-box--error">{createError}</div>}
                            </div>
                            <div className="vv-modal-foot">
                                <button type="button" className="vv-btn" onClick={() => setShowCreateModal(false)}>Cancel</button>
                                <button
                                    type="button"
                                    className="vv-btn vv-btn--primary"
                                    onClick={handleCreateVault}
                                    disabled={!newListName.trim()}
                                >
                                    Create Vault
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Navbar;
