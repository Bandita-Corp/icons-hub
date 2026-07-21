import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, ImageOff } from 'lucide-react'
import { catalogApi, type SvgIconItem } from '@/lib/api'
import styles from './IconCard.module.css'

interface IconCardProps {
  icon: SvgIconItem
}

export function IconCard({ icon }: IconCardProps) {
  const [imgError, setImgError] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (downloading) return
    setDownloading(true)
    try {
      await catalogApi.downloadSvg(icon.id)
    } catch {
      // ignore — detail page surfaces errors better
    } finally {
      setDownloading(false)
    }
  }

  const previewSrc = imgError ? null : icon.previewUrl

  return (
    <Link
      to={`/icon/${encodeURIComponent(icon.id)}`}
      state={{ icon }}
      className={styles.card}
      aria-label={`${icon.title} icon`}
      id={`icon-card-${icon.id}`}
    >
      <div className={styles.preview}>
        {previewSrc ? (
          <img
            src={previewSrc}
            alt=""
            className={styles.img}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className={styles.imgFallback} aria-hidden>
            <ImageOff size={26} strokeWidth={1.5} />
          </div>
        )}

        <button
          type="button"
          onClick={handleDownload}
          className={styles.actionBtn}
          title="Download SVG"
          aria-label="Download SVG"
          disabled={downloading}
        >
          <Download size={14} />
        </button>
      </div>

      <div className={styles.info}>
        <p className={styles.title} title={icon.title}>
          {icon.title}
        </p>
        {icon.subtitle ? (
          <p className={styles.pack} title={icon.subtitle}>
            {icon.subtitle}
          </p>
        ) : null}
      </div>
    </Link>
  )
}
