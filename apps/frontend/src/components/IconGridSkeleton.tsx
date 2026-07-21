import styles from './IconGridSkeleton.module.css'

interface IconGridSkeletonProps {
  count?: number
}

export function IconGridSkeleton({ count = 40 }: IconGridSkeletonProps) {
  return (
    <div className={styles.grid} aria-label="Loading icons" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={styles.card}>
          <div className={`${styles.preview} skeleton`} />
          <div className={styles.info}>
            <div className={`${styles.titleSkeleton} skeleton`} />
            <div className={`${styles.packSkeleton} skeleton`} />
          </div>
        </div>
      ))}
    </div>
  )
}
