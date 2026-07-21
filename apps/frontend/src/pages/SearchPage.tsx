import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import {
  CATALOG_DEFAULT_LIMIT,
  catalogApi,
  type CatalogSearchParams,
} from '@/lib/api'
import { IconGrid } from '@/components/IconGrid'
import { FiltersSidebar } from '@/components/FiltersSidebar'
import { PaginationBar } from '@/components/PaginationBar'
import { IconGridSkeleton } from '@/components/IconGridSkeleton'
import styles from './SearchPage.module.css'

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const currentParams = useCallback((): CatalogSearchParams => {
    const limit = Number(searchParams.get('limit') ?? CATALOG_DEFAULT_LIMIT)
    const offset = Number(searchParams.get('offset') ?? 0)
    return {
      q: searchParams.get('q') ?? searchParams.get('word') ?? '',
      offset: Number.isFinite(offset) && offset >= 0 ? offset : 0,
      limit: Number.isFinite(limit) && limit > 0 ? limit : CATALOG_DEFAULT_LIMIT,
    }
  }, [searchParams])

  const params = currentParams()
  const queryKey = ['catalog', 'search', params]

  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => catalogApi.search(params),
    enabled: !!params.q.trim(),
    placeholderData: (prev) => prev,
  })

  const updateParam = (key: string, value: string | undefined) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      // Prefer catalog `q`; drop legacy `word` if present
      if (key === 'q') {
        next.delete('word')
      }
      if (value !== undefined && value !== '') {
        next.set(key, value)
      } else {
        next.delete(key)
      }
      if (key !== 'offset') next.set('offset', '0')
      return next
    })
  }

  const limit = params.limit ?? CATALOG_DEFAULT_LIMIT
  const offset = params.offset ?? 0
  const currentPage = Math.floor(offset / limit) + 1
  const totalPages = data ? Math.max(1, Math.ceil(data.page.total / data.page.limit)) : 1

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.headerInfo}>
            {params.q && (
              <>
                <h1 className={styles.title}>
                  Results for <span className={styles.titleQuery}>"{params.q}"</span>
                </h1>
                {data && (
                  <span className={styles.count}>
                    {data.page.total.toLocaleString()} icons · offset {data.page.offset}
                    {data.page.hasMore ? ' · has more' : ''}
                  </span>
                )}
              </>
            )}
          </div>

          <div className={styles.headerActions}>
            <button
              className={styles.filterToggle}
              onClick={() => setMobileFiltersOpen(true)}
              aria-label="Open options"
            >
              <SlidersHorizontal size={16} />
              Options
            </button>
          </div>
        </div>
      </div>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <FiltersSidebar params={params} onUpdate={updateParam} />
        </aside>

        <div className={styles.main}>
          {!params.q.trim() ? (
            <div className={styles.emptyState}>
              <p>Enter a search term to find icons</p>
              <p className={styles.emptyHint}>Uses GET /api/v1/icons/search?q=…</p>
            </div>
          ) : isLoading ? (
            <IconGridSkeleton count={limit} />
          ) : isError ? (
            <div className={styles.errorState}>
              <p>{(error as Error)?.message ?? 'Failed to load icons'}</p>
              <p className={styles.errorHint}>
                Make sure the backend is running on <code>http://localhost:3001</code>
              </p>
            </div>
          ) : data?.items.length === 0 ? (
            <div className={styles.emptyState}>
              <p>No icons found for "{params.q}"</p>
              <p className={styles.emptyHint}>Try a different keyword</p>
            </div>
          ) : (
            <>
              <IconGrid icons={data!.items} />
              {data && totalPages > 1 && (
                <PaginationBar
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={(p) =>
                    updateParam('offset', String((p - 1) * limit))
                  }
                />
              )}
            </>
          )}
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className={styles.mobileOverlay} onClick={() => setMobileFiltersOpen(false)}>
          <div
            className={styles.mobileDrawer}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.drawerHeader}>
              <h2 className={styles.drawerTitle}>Options</h2>
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className={styles.drawerClose}
                aria-label="Close options"
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.drawerContent}>
              <FiltersSidebar params={params} onUpdate={updateParam} />
            </div>
            <div className={styles.drawerFooter}>
              <button className={styles.applyBtn} onClick={() => setMobileFiltersOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
