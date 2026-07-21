import { useParams, Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  Download,
  Tag,
  ImageOff,
  FileCode,
  Ruler,
} from 'lucide-react'
import { catalogApi, type SvgIconItem } from '@/lib/api'
import { useState } from 'react'
import styles from './IconDetailPage.module.css'

export function IconDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const fromSearch = (location.state as { icon?: SvgIconItem } | null)?.icon
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  const {
    data: downloadMeta,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['catalog', 'download', id],
    queryFn: () => catalogApi.resolveDownload(id!),
    enabled: !!id,
  })

  const title = downloadMeta?.title ?? fromSearch?.title ?? id ?? 'Icon'
  const previewUrl = fromSearch?.previewUrl ?? (id ? catalogApi.fileUrl(id) : null)
  const tags = fromSearch?.tags ?? null
  const subtitle = fromSearch?.subtitle
  const width = fromSearch?.width
  const height = fromSearch?.height

  const handleDownload = async () => {
    if (!id || downloading) return
    setDownloading(true)
    setDownloadError(null)
    try {
      await catalogApi.downloadSvg(id)
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setDownloading(false)
    }
  }

  if (isLoading && !fromSearch) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} aria-label="Loading icon" />
      </div>
    )
  }

  if ((isError && !fromSearch) || !id) {
    return (
      <div className={styles.error}>
        <p>{(error as Error)?.message ?? 'Icon not found or failed to load.'}</p>
        <Link to="/search" className={styles.backLink}>
          <ArrowLeft size={16} /> Back to search
        </Link>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <Link to={-1 as never} className={styles.back}>
          <ArrowLeft size={16} />
          Back
        </Link>

        <div className={styles.content}>
          <div className={styles.previewPanel}>
            <div className={styles.previewBox}>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={title}
                  className={styles.previewImg}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className={styles.previewFallback}>
                  <ImageOff size={48} />
                </div>
              )}
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                onClick={handleDownload}
                className={styles.downloadBtn}
                id="download-icon-btn"
                disabled={downloading}
              >
                <Download size={18} />
                {downloading ? 'Resolving…' : 'Download SVG'}
              </button>
            </div>

            {downloadError && (
              <p className={styles.downloadError}>{downloadError}</p>
            )}

            <p className={styles.apiFlow}>
              <code>GET …/download</code> → <code>GET …/file</code>
            </p>
          </div>

          <div className={styles.infoPanel}>
            <h1 className={styles.title}>{title}</h1>
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}

            <dl className={styles.meta}>
              <div className={styles.metaRow}>
                <dt className={styles.metaLabel}>
                  <FileCode size={14} />
                  ID
                </dt>
                <dd className={styles.metaValue}>
                  <code>{id}</code>
                </dd>
              </div>

              {downloadMeta && (
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <Download size={14} />
                    File
                  </dt>
                  <dd className={styles.metaValue}>{downloadMeta.fileName}</dd>
                </div>
              )}

              {(width || height) && (
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <Ruler size={14} />
                    Size
                  </dt>
                  <dd className={styles.metaValue}>
                    {width ?? '—'} × {height ?? '—'}
                  </dd>
                </div>
              )}

              <div className={styles.metaRow}>
                <dt className={styles.metaLabel}>
                  <FileCode size={14} />
                  MIME
                </dt>
                <dd className={styles.metaValue}>
                  {downloadMeta?.mimeType ?? 'image/svg+xml'}
                </dd>
              </div>
            </dl>

            {tags && tags.length > 0 && (
              <div className={styles.tagsSection}>
                <h2 className={styles.tagsTitle}>
                  <Tag size={14} />
                  Tags
                </h2>
                <div className={styles.tags}>
                  {tags.map((tag) => (
                    <Link
                      key={tag}
                      to={`/search?q=${encodeURIComponent(tag)}`}
                      className={styles.tag}
                    >
                      {tag}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
