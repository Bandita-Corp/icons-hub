import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Database,
  FileCode2,
  ImageOff,
  Layers,
  Search,
} from 'lucide-react'
import {
  CATALOG_DEFAULT_LIMIT,
  cacheApi,
  type CachedIconListItem,
  type CachedPageListItem,
} from '@/lib/api'
import { IconGrid } from '@/components/IconGrid'
import { IconGridSkeleton } from '@/components/IconGridSkeleton'
import { PaginationBar } from '@/components/PaginationBar'
import styles from './CachePage.module.css'

type CacheTab = 'pages' | 'icons'

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function CachePage() {
  const [tab, setTab] = useState<CacheTab>('pages')
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [pageOffset, setPageOffset] = useState(0)
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null)

  const limit = CATALOG_DEFAULT_LIMIT

  const statsQuery = useQuery({
    queryKey: ['cache', 'stats'],
    queryFn: () => cacheApi.stats(),
  })

  const pagesQuery = useQuery({
    queryKey: ['cache', 'pages', submittedQuery, pageOffset, limit],
    queryFn: () =>
      cacheApi.listPages({
        q: submittedQuery || undefined,
        offset: pageOffset,
        limit,
      }),
    enabled: tab === 'pages',
    placeholderData: (prev) => prev,
  })

  const iconsQuery = useQuery({
    queryKey: ['cache', 'icons', submittedQuery, pageOffset, limit],
    queryFn: () =>
      cacheApi.listIcons({
        q: submittedQuery || undefined,
        offset: pageOffset,
        limit,
      }),
    enabled: tab === 'icons',
    placeholderData: (prev) => prev,
  })

  const pageDetailQuery = useQuery({
    queryKey: ['cache', 'page', selectedPageId],
    queryFn: () => cacheApi.getPage(selectedPageId!),
    enabled: !!selectedPageId,
  })

  const activeList = tab === 'pages' ? pagesQuery : iconsQuery
  const totalPages = activeList.data
    ? Math.max(1, Math.ceil(activeList.data.page.total / activeList.data.page.limit))
    : 1
  const currentPage = Math.floor(pageOffset / limit) + 1

  const selectedPageMeta = useMemo(() => {
    if (!selectedPageId || !pagesQuery.data) return null
    return pagesQuery.data.items.find((p) => p.id === selectedPageId) ?? null
  }, [selectedPageId, pagesQuery.data])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittedQuery(query.trim())
    setPageOffset(0)
    setSelectedPageId(null)
  }

  const switchTab = (next: CacheTab) => {
    setTab(next)
    setPageOffset(0)
    setSelectedPageId(null)
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.headerInfo}>
            <h1 className={styles.title}>Cache</h1>
            <p className={styles.subtitle}>
              Search pages and icons already saved locally
            </p>
          </div>

          <form className={styles.searchForm} onSubmit={handleSearch} role="search">
            <div className={styles.searchWrap}>
              <Search className={styles.searchIcon} size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  tab === 'pages' ? 'Filter cached queries…' : 'Filter cached icons…'
                }
                className={styles.searchInput}
                aria-label="Filter cache"
              />
            </div>
          </form>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <Layers size={16} />
            <div>
              <span className={styles.statValue}>
                {statsQuery.data?.pages ?? '—'}
              </span>
              <span className={styles.statLabel}>Cached pages</span>
            </div>
          </div>
          <div className={styles.stat}>
            <Database size={16} />
            <div>
              <span className={styles.statValue}>
                {statsQuery.data?.icons ?? '—'}
              </span>
              <span className={styles.statLabel}>Cached icons</span>
            </div>
          </div>
          <div className={styles.stat}>
            <FileCode2 size={16} />
            <div>
              <span className={styles.statValue}>
                {statsQuery.data?.iconsWithSvg ?? '—'}
              </span>
              <span className={styles.statLabel}>With SVG</span>
            </div>
          </div>
          <div className={styles.stat}>
            <Search size={16} />
            <div>
              <span className={styles.statValue}>
                {statsQuery.data?.distinctQueries ?? '—'}
              </span>
              <span className={styles.statLabel}>Distinct queries</span>
            </div>
          </div>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Cache sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pages'}
            className={tab === 'pages' ? styles.tabActive : styles.tab}
            onClick={() => switchTab('pages')}
          >
            Search pages
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'icons'}
            className={tab === 'icons' ? styles.tabActive : styles.tab}
            onClick={() => switchTab('icons')}
          >
            Icons
          </button>
        </div>

        {activeList.isLoading ? (
          <IconGridSkeleton count={limit} />
        ) : activeList.isError ? (
          <div className={styles.emptyState}>
            <p>{(activeList.error as Error)?.message ?? 'Failed to load cache'}</p>
          </div>
        ) : tab === 'pages' ? (
          <div className={styles.pagesLayout}>
            <div className={styles.pageList}>
              {(pagesQuery.data?.items.length ?? 0) === 0 ? (
                <div className={styles.emptyState}>
                  <p>No cached search pages yet</p>
                  <p className={styles.emptyHint}>
                    Run a search — results are stored as pages automatically
                  </p>
                  <Link to="/search?q=tomato" className={styles.emptyLink}>
                    Search icons
                  </Link>
                </div>
              ) : (
                pagesQuery.data!.items.map((page) => (
                  <CachedPageRow
                    key={page.id}
                    page={page}
                    selected={page.id === selectedPageId}
                    onSelect={() => setSelectedPageId(page.id)}
                  />
                ))
              )}
            </div>

            <div className={styles.pageDetail}>
              {!selectedPageId ? (
                <div className={styles.emptyState}>
                  <p>Select a cached page</p>
                  <p className={styles.emptyHint}>
                    Preview the icons saved for that query and offset
                  </p>
                </div>
              ) : pageDetailQuery.isLoading ? (
                <IconGridSkeleton count={12} />
              ) : pageDetailQuery.isError ? (
                <div className={styles.emptyState}>
                  <p>
                    {(pageDetailQuery.error as Error)?.message ??
                      'Failed to load page'}
                  </p>
                </div>
              ) : (
                <>
                  <div className={styles.detailHeader}>
                    <div>
                      <h2 className={styles.detailTitle}>
                        “{pageDetailQuery.data!.query}”
                      </h2>
                      <p className={styles.detailMeta}>
                        offset {pageDetailQuery.data!.offset} · limit{' '}
                        {pageDetailQuery.data!.limit} ·{' '}
                        {pageDetailQuery.data!.itemCount} icons ·{' '}
                        {pageDetailQuery.data!.source}
                        {selectedPageMeta
                          ? ` · updated ${formatWhen(selectedPageMeta.updatedAt)}`
                          : ''}
                      </p>
                    </div>
                    <Link
                      to={`/search?q=${encodeURIComponent(pageDetailQuery.data!.query)}&offset=${pageDetailQuery.data!.offset}&limit=${pageDetailQuery.data!.limit}`}
                      className={styles.openSearch}
                    >
                      Open in search
                    </Link>
                  </div>
                  {pageDetailQuery.data!.items.length === 0 ? (
                    <div className={styles.emptyState}>
                      <p>No icons on this page</p>
                    </div>
                  ) : (
                    <IconGrid icons={pageDetailQuery.data!.items} />
                  )}
                </>
              )}
            </div>
          </div>
        ) : (iconsQuery.data?.items.length ?? 0) === 0 ? (
          <div className={styles.emptyState}>
            <p>No cached icons yet</p>
            <p className={styles.emptyHint}>
              Icons are saved when you search or download an SVG
            </p>
          </div>
        ) : (
          <CachedIconGrid icons={iconsQuery.data!.items} />
        )}

        {activeList.data && totalPages > 1 && (
          <PaginationBar
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(p) => {
              setPageOffset((p - 1) * limit)
              setSelectedPageId(null)
            }}
          />
        )}
      </div>
    </div>
  )
}

function CachedPageRow({
  page,
  selected,
  onSelect,
}: {
  page: CachedPageListItem
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      className={selected ? styles.pageRowActive : styles.pageRow}
      onClick={onSelect}
    >
      <div className={styles.pageRowMain}>
        <span className={styles.pageQuery}>{page.query}</span>
        <span className={styles.pageBadge}>{page.source}</span>
      </div>
      <div className={styles.pageRowMeta}>
        <span>
          offset {page.offset} · {page.itemCount}/{page.limit} icons · total{' '}
          {page.total.toLocaleString()}
        </span>
        <span>{formatWhen(page.updatedAt)}</span>
      </div>
    </button>
  )
}

function CachedIconGrid({ icons }: { icons: CachedIconListItem[] }) {
  return (
    <div className={styles.iconGrid} role="list" aria-label="Cached icons">
      {icons.map((icon) => (
        <CachedIconCard key={icon.id} icon={icon} />
      ))}
    </div>
  )
}

function CachedIconCard({ icon }: { icon: CachedIconListItem }) {
  const [imgError, setImgError] = useState(false)

  return (
    <Link
      to={`/icon/${encodeURIComponent(icon.id)}`}
      state={{ icon }}
      className={styles.iconCard}
      role="listitem"
    >
      <div className={styles.iconPreview}>
        {!imgError && icon.previewUrl ? (
          <img
            src={icon.previewUrl}
            alt={icon.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
        ) : (
          <ImageOff size={24} />
        )}
        {icon.hasSvg && <span className={styles.svgBadge}>SVG</span>}
      </div>
      <div className={styles.iconInfo}>
        <p className={styles.iconTitle} title={icon.title}>
          {icon.title}
        </p>
        <p className={styles.iconMeta}>
          {icon.hasSvg ? 'SVG cached' : 'Metadata only'} · {formatWhen(icon.updatedAt)}
        </p>
      </div>
    </Link>
  )
}
