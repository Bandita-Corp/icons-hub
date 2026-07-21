import type { SvgIconItem } from '@/lib/api'
import { IconCard } from './IconCard'
import styles from './IconGrid.module.css'

interface IconGridProps {
  icons: SvgIconItem[]
}

export function IconGrid({ icons }: IconGridProps) {
  if (icons.length === 0) return null
  return (
    <div className={styles.grid} role="list" aria-label="Icon results">
      {icons.map((icon) => (
        <div key={icon.id} role="listitem" className={styles.item}>
          <IconCard icon={icon} />
        </div>
      ))}
    </div>
  )
}
