import {
  CATALOG_DEFAULT_LIMIT,
  CATALOG_MAX_LIMIT,
  type CatalogSearchParams,
} from '@/lib/api'
import styles from './FiltersSidebar.module.css'

const LIMIT_OPTIONS = [12, 24, 48] as const

interface FiltersSidebarProps {
  params: CatalogSearchParams
  onUpdate: (key: string, value: string | undefined) => void
}

/** Catalog contract has no style/license filters — expose limit + API hint for testing. */
export function FiltersSidebar({ params, onUpdate }: FiltersSidebarProps) {
  const limit = params.limit ?? CATALOG_DEFAULT_LIMIT

  return (
    <aside className={styles.sidebar}>
      <FilterSection title="Page size">
        <div className={styles.options}>
          {LIMIT_OPTIONS.map((n) => (
            <label
              key={n}
              className={`${styles.option} ${limit === n ? styles.optionActive : ''}`}
              htmlFor={`filter-limit-${n}`}
            >
              <input
                type="radio"
                name="limit"
                id={`filter-limit-${n}`}
                checked={limit === n}
                onChange={() => onUpdate('limit', String(n))}
                className={styles.checkbox}
                disabled={n > CATALOG_MAX_LIMIT}
              />
              <span className={styles.optionLabel}>{n} per page</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <div className={styles.divider} />

      <FilterSection title="Catalog API">
        <p className={styles.apiHint}>
          <code>GET /api/v1/icons/search</code>
          <br />
          params: <code>q</code>, <code>offset</code>, <code>limit</code>
        </p>
      </FilterSection>
    </aside>
  )
}

function FilterSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <div className={styles.options}>{children}</div>
    </div>
  )
}
