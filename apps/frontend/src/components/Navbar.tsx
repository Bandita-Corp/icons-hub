import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, Layers, Menu, X, Database } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import styles from './Navbar.module.css'

export function Navbar() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') ?? searchParams.get('word') ?? '')
  const [menuOpen, setMenuOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setQuery(searchParams.get('q') ?? searchParams.get('word') ?? '')
  }, [searchParams])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    }
  }

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        {/* Logo */}
        <Link to="/" className={styles.logo}>
          <div className={styles.logoIcon}>
            <Layers size={18} />
          </div>
          <span className={styles.logoText}>Icons<span className={styles.logoAccent}>Hub</span></span>
        </Link>

        {/* Search bar (hidden on homepage — shown on other pages) */}
        <form
          onSubmit={handleSearch}
          className={styles.searchForm}
          role="search"
        >
          <div className={styles.searchWrap}>
            <Search className={styles.searchIcon} size={16} />
            <input
              ref={inputRef}
              id="navbar-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search icons..."
              className={styles.searchInput}
              aria-label="Search icons"
            />
          </div>
        </form>

        {/* Nav actions */}
        <nav className={styles.nav} aria-label="Main navigation">
          <Link to="/search?q=tomato" className={styles.navLink}>
            Explore
          </Link>
          <Link to="/cache" className={styles.navLink}>
            <Database size={14} />
            Cache
          </Link>
        </nav>

        {/* Mobile menu toggle */}
        <button
          className={styles.menuBtn}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className={styles.mobileMenu}>
          <form onSubmit={handleSearch} role="search">
            <div className={styles.searchWrap} style={{ width: '100%' }}>
              <Search className={styles.searchIcon} size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search icons..."
                className={styles.searchInput}
                aria-label="Search icons mobile"
              />
            </div>
          </form>
          <Link to="/search?q=tomato" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Explore</Link>
          <Link to="/cache" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Cache</Link>
        </div>
      )}
    </header>
  )
}
