import { Link, useNavigate } from "react-router-dom";
import Footer from "./Footer";
import useUserVaults from "../hooks/useUserVaults";
import { auth } from "../utils/firebase";

const Vaults = () => {
    const { customVaults, loading } = useUserVaults();
    const uid = auth.currentUser?.uid;
    const navigate = useNavigate();

    const movieVaults = customVaults.filter(v => v.type === "movies");
    const tvVaults = customVaults.filter(v => v.type === "tvshows");

    const renderVaultLink = (vault) => {
        const path = vault.type === "movies" ? "/movies" : "/tvshows";
        return (
            <Link
                key={vault.id}
                to={`${path}?list=${vault.id}`}
                className="vv-vault-list-item"
            >
                <span className="vv-vault-list-icon" aria-hidden="true">
                    {vault.type === "movies" ? "🎬" : "📺"}
                </span>
                <span className="vv-vault-list-name">{vault.name}</span>
                <span className="vv-vault-list-meta">
                    {vault.type === "movies" ? "Movies" : "TV"}
                </span>
                <span className="vv-vault-list-arrow" aria-hidden="true">→</span>
            </Link>
        );
    };

    return (
        <div className="vv-page">
            <div className="vv-page-head">
                <div>
                    <p className="vv-kicker">Your collection</p>
                    <h1 className="vv-page-title">My Vaults</h1>
                    <p className="vv-page-subtitle">
                        Your default vaults and any custom lists you’ve created.
                    </p>
                </div>
                <div className="vv-page-count">
                    {customVaults.length} custom {customVaults.length === 1 ? "vault" : "vaults"}
                </div>
            </div>

            <section className="vv-vaults-section" aria-label="Default vaults">
                <div className="vv-vaults-section-head">
                    <h2 className="vv-section-title">Default vaults</h2>
                </div>
                <div className="vv-vault-list">
                    <Link to="/movies" className="vv-vault-list-item">
                        <span className="vv-vault-list-icon" aria-hidden="true">🎬</span>
                        <span className="vv-vault-list-name">Movies</span>
                        <span className="vv-vault-list-meta">Default</span>
                        <span className="vv-vault-list-arrow" aria-hidden="true">→</span>
                    </Link>
                    <Link to="/tvshows" className="vv-vault-list-item">
                        <span className="vv-vault-list-icon" aria-hidden="true">📺</span>
                        <span className="vv-vault-list-name">TV Shows</span>
                        <span className="vv-vault-list-meta">Default</span>
                        <span className="vv-vault-list-arrow" aria-hidden="true">→</span>
                    </Link>
                </div>
            </section>

            <section className="vv-vaults-section" aria-label="Custom vaults">
                <div className="vv-vaults-section-head">
                    <h2 className="vv-section-title">Custom vaults</h2>
                </div>

                {loading ? (
                    <div className="vv-status-box">Loading your vaults…</div>
                ) : !uid ? (
                    <div className="vv-status-box">
                        Sign in to create and view custom vaults.
                    </div>
                ) : customVaults.length === 0 ? (
                    <div className="vv-status-box">
                        No custom vaults yet. Use “+ New Vault” in the top bar to create one.
                    </div>
                ) : (
                    <div className="vv-vaults-groups">
                        {movieVaults.length > 0 && (
                            <div className="vv-vaults-group">
                                <p className="vv-kicker vv-vaults-group-label">Movie vaults</p>
                                <div className="vv-vault-list">
                                    {movieVaults.map(renderVaultLink)}
                                </div>
                            </div>
                        )}
                        {tvVaults.length > 0 && (
                            <div className="vv-vaults-group">
                                <p className="vv-kicker vv-vaults-group-label">TV vaults</p>
                                <div className="vv-vault-list">
                                    {tvVaults.map(renderVaultLink)}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </section>

            <div className="vv-vaults-footer-note">
                <button
                    type="button"
                    className="vv-btn--link"
                    onClick={() => navigate(-1)}
                >
                    ← Back
                </button>
            </div>

            <Footer />
        </div>
    );
};

export default Vaults;
