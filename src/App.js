import Footer from "./pages/Footer";

const previewEntries = [
    {
        no: '001',
        title: 'Past Lives',
        year: '2023',
        detail: '1 hr 46 min · PG-13',
        scores: { tmdb: '7.8', imdb: '7.8', rt: '95%' },
        providers: ['MUBI'],
        watched: true
    },
    {
        no: '002',
        title: 'The Holdovers',
        year: '2023',
        detail: '2 hr 13 min · R',
        scores: { tmdb: '7.9', imdb: '7.9', rt: '97%' },
        providers: ['Peacock'],
        watched: true
    },
    {
        no: '003',
        title: 'Perfect Days',
        year: '2023',
        detail: '2 hr 4 min · PG',
        scores: { tmdb: '7.8', imdb: '7.7', rt: '96%' },
        providers: ['MUBI'],
        watched: false
    },
    {
        no: '004',
        title: 'Severance',
        year: '2022',
        detail: '2 seasons · TV-MA',
        scores: { tmdb: '8.6', imdb: '8.7', rt: '97%' },
        providers: ['Apple TV+'],
        watched: false
    }
];

const workflowSteps = [
    {
        no: '01',
        title: 'Find and file',
        copy: 'Search TMDB for movies and TV shows, then save them to your default vault or a named list such as “Weekend watch”.'
    },
    {
        no: '02',
        title: 'Track and compare',
        copy: 'Mark titles as watched, record your own rating out of ten, and read TMDB, IMDb and Rotten Tomatoes scores in the same row.'
    },
    {
        no: '03',
        title: 'Filter and export',
        copy: 'Narrow by streaming service, sort by runtime or year, import a plain-text list, or export your vault as text.'
    }
];

function App() {
    return (
        <div className="vv-landing">
            <div className="vv-landing-masthead">
                <span>ViewVault / Watch Archive</span>
                <span>TMDB · IMDb · Rotten Tomatoes</span>
            </div>

            <section className="vv-landing-grid" aria-label="ViewVault overview">
                <div className="vv-landing-copy vv-enter">
                    <p className="vv-kicker vv-kicker--accent">Personal watch ledger</p>
                    <h1 className="vv-display">A ledger for<br />what you watch.</h1>
                    <p className="vv-copy">
                        File movies and TV shows into named vaults. Mark what you have finished,
                        keep your own score, compare three rating sources side by side, and filter
                        by the streaming services you actually use.
                    </p>
                    <div className="vv-landing-actions">
                        <a href="/movies" className="vv-btn vv-btn--primary">Open Movie Vault</a>
                        <a href="/movienyte" className="vv-btn--link">Try MovieNyte →</a>
                    </div>
                    <p className="vv-status-line vv-status-note">
                        Sign in with Google to sync vaults across devices.
                    </p>
                </div>

                <div className="vv-landing-preview vv-enter vv-enter--delay" aria-label="Example vault ledger">
                    <div className="vv-landing-preview-head">
                        <h2 className="vv-landing-preview-title">To Watch</h2>
                        <span className="vv-kicker vv-kicker--flush">04 records</span>
                    </div>
                    <div className="vv-ledger">
                        <div className="vv-ledger-head">
                            <span>No.</span>
                            <span>Poster</span>
                            <span>Title</span>
                            <span>Scores</span>
                            <span>State</span>
                        </div>
                        {previewEntries.map((entry) => (
                            <div
                                key={entry.no}
                                className={`vv-ledger-row${entry.watched ? ' vv-ledger-row--watched' : ''}`}
                            >
                                <span className="vv-ledger-index">{entry.no}</span>
                                <div className="vv-ledger-poster vv-ledger-poster--empty">{entry.year}</div>
                                <div className="vv-ledger-info">
                                    <h3 className="vv-ledger-title">{entry.title}</h3>
                                    <div className="vv-ledger-meta">
                                        <span>{entry.year}</span>
                                        <span className="vv-flag">{entry.detail.split(' · ')[1]}</span>
                                        <span>{entry.detail.split(' · ')[0]}</span>
                                    </div>
                                    <div className="vv-ledger-providers">
                                        {entry.providers.map((provider) => (
                                            <span key={provider} className="vv-provider-name">{provider}</span>
                                        ))}
                                    </div>
                                </div>
                                <div className="vv-ledger-scores">
                                    <span className="vv-score">TMDB <strong>{entry.scores.tmdb}</strong></span>
                                    <span className="vv-score">IMDb <strong>{entry.scores.imdb}</strong></span>
                                    <span className="vv-score">RT <strong>{entry.scores.rt}</strong></span>
                                </div>
                                <span className={`vv-state-label${entry.watched ? ' vv-state-label--active' : ''}`}>
                                    {entry.watched ? 'WATCHED' : 'QUEUED'}
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="vv-landing-preview-foot">
                        <span>Sorted by default · All services</span>
                        <span>Example ledger</span>
                    </div>
                </div>
            </section>

            <section aria-label="How ViewVault works">
                <p className="vv-kicker">Workflow</p>
                <div className="vv-index-list">
                    {workflowSteps.map((step) => (
                        <div className="vv-index-row" key={step.no}>
                            <span className="vv-index-num">{step.no}</span>
                            <h2 className="vv-index-name">{step.title}</h2>
                            <p className="vv-index-copy">{step.copy}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="vv-movienyte-band" aria-label="MovieNyte">
                <div>
                    <p className="vv-kicker vv-kicker--accent">Group picks</p>
                    <h2 className="vv-subhead">MovieNyte</h2>
                    <p className="vv-copy">
                        Build one preference profile per person — genres, age ratings, release years,
                        runtime and country — and find films that satisfy the whole group.
                    </p>
                    <div className="vv-landing-actions vv-status-note">
                        <a href="/movienyte" className="vv-btn vv-btn--primary">Open MovieNyte</a>
                    </div>
                </div>
                <ul className="vv-movienyte-steps">
                    <li><span>01</span><div>Add each viewer and choose their accepted genres, ratings and decade.</div></li>
                    <li><span>02</span><div>Exclude animated titles or movies already in your vaults.</div></li>
                    <li><span>03</span><div>Run the search, then save a match straight into a vault.</div></li>
                </ul>
            </section>

            <Footer />
        </div>
    );
}

export default App;
