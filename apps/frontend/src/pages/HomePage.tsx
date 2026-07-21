import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ArrowRight, Sparkles, TrendingUp, Zap } from 'lucide-react'
import styles from './HomePage.module.css'

const PLACEHOLDER_CYCLE = [
  'icons for your next project…',
  'a home icon…',
  'social media icons…',
  'business & finance icons…',
  'arrow icons…',
  'user interface icons…',
  'nature & weather icons…',
  'technology icons…',
]

const TRENDING_SEARCHES = [
  'tomato', 'home', 'user', 'settings', 'arrow', 'heart', 'star',
  'search', 'download', 'share', 'edit', 'leaf', 'plant',
]

export function HomePage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [placeholder, setPlaceholder] = useState(PLACEHOLDER_CYCLE[0])
  const [placeholderIdx, setPlaceholderIdx] = useState(0)
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Cycle placeholder text
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % PLACEHOLDER_CYCLE.length)
    }, 3000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    setPlaceholder(PLACEHOLDER_CYCLE[placeholderIdx])
  }, [placeholderIdx])

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (query.trim()) {
        navigate(`/search?q=${encodeURIComponent(query.trim())}`)
      }
    },
    [query, navigate],
  )

  const handleTrending = (term: string) => {
    navigate(`/search?q=${encodeURIComponent(term)}`)
  }

  return (
    <div className={styles.page}>
      {/* Background glow orbs */}
      <div className={styles.orb1} aria-hidden="true" />
      <div className={styles.orb2} aria-hidden="true" />
      <div className={styles.grid} aria-hidden="true" />

      <div className={styles.content}>
        {/* Badge */}
        <div className={styles.badge}>
          <Sparkles size={13} />
          <span>SVG Icon Catalog API playground</span>
        </div>

        {/* Headline */}
        <h1 className={styles.headline}>
          Find the perfect icon
          <br />
          <span className={styles.headlineAccent}>for any project</span>
        </h1>

        <p className={styles.subline}>
          Browse the consumer catalog contract used by SmartБотанik.
          <br />
          Search, resolve download, and fetch SVG via <code>/api/v1</code>.
        </p>

        {/* Main search form */}
        <form
          onSubmit={handleSearch}
          className={styles.searchForm}
          role="search"
          aria-label="Icon search"
        >
          <div className={`${styles.searchBox} ${isFocused ? styles.searchBoxFocused : ''}`}>
            <Search className={styles.searchIcon} size={22} aria-hidden="true" />

            <input
              ref={inputRef}
              id="main-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder={`Search for ${placeholder}`}
              className={styles.searchInput}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Search icons"
            />

            <button
              type="submit"
              className={styles.searchBtn}
              disabled={!query.trim()}
              aria-label="Search"
            >
              <span className={styles.searchBtnText}>Search</span>
              <ArrowRight size={18} />
            </button>
          </div>

          <p className={styles.searchHint}>
            Press <kbd className={styles.kbd}>Enter</kbd> or click Search
          </p>
        </form>

        {/* Trending searches */}
        <div className={styles.trending}>
          <div className={styles.trendingLabel}>
            <TrendingUp size={14} />
            <span>Trending</span>
          </div>
          <div className={styles.trendingTags}>
            {TRENDING_SEARCHES.map((term) => (
              <button
                key={term}
                onClick={() => handleTrending(term)}
                className={styles.tag}
                type="button"
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        {/* Stats row */}
        <div className={styles.stats}>
          <div className={styles.stat}>
            <Zap size={16} className={styles.statIcon} />
            <span className={styles.statValue}>9M+</span>
            <span className={styles.statLabel}>Icons</span>
          </div>
          <div className={styles.statDivider} />
          <div className={styles.stat}>
            <span className={styles.statValue}>500K+</span>
            <span className={styles.statLabel}>Packs</span>
          </div>
          <div className={styles.statDivider} />
          <div className={styles.stat}>
            <span className={styles.statValue}>Free</span>
            <span className={styles.statLabel}>with attribution</span>
          </div>
        </div>
      </div>
    </div>
  )
}
