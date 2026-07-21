import axios from 'axios'

export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
})

/** Catalog API (`/api/v1`) — consumer contract for admin LOGO picker */

export const SVG_ICON_MIME = 'image/svg+xml' as const

export type SvgIconItem = {
  id: string
  title: string
  subtitle?: string | null
  previewUrl: string
  tags?: string[] | null
  mimeType: typeof SVG_ICON_MIME
  width?: number | null
  height?: number | null
}

export type OffsetPaginationMeta = {
  offset: number
  limit: number
  total: number
  hasMore: boolean
}

export type SvgIconSearchResult = {
  items: SvgIconItem[]
  page: OffsetPaginationMeta
}

export type SvgIconDownloadResult = {
  id: string
  title: string
  fileName: string
  mimeType: typeof SVG_ICON_MIME
  downloadUrl: string
}

export type CatalogErrorBody = {
  message: string
  code?: string
}

export type CatalogSearchParams = {
  q: string
  offset?: number
  limit?: number
}

export const CATALOG_DEFAULT_LIMIT = 24
export const CATALOG_MAX_LIMIT = 48

function catalogErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as CatalogErrorBody | undefined
    if (body?.message) {
      return body.code ? `${body.message} (${body.code})` : body.message
    }
    if (err.message) return err.message
  }
  return err instanceof Error ? err.message : 'Request failed'
}

export type CachedIconListItem = SvgIconItem & {
  hasSvg: boolean
  source: string
  createdAt: string
  updatedAt: string
}

export type CachedPageListItem = {
  id: string
  query: string
  offset: number
  limit: number
  total: number
  hasMore: boolean
  itemCount: number
  source: string
  createdAt: string
  updatedAt: string
}

export type CachedPageDetail = CachedPageListItem & {
  items: CachedIconListItem[]
  page: OffsetPaginationMeta
}

export type CacheStats = {
  icons: number
  iconsWithSvg: number
  pages: number
  distinctQueries: number
}

export type CacheListParams = {
  offset?: number
  limit?: number
  q?: string
}

export type CacheListResult<T> = {
  items: T[]
  page: OffsetPaginationMeta
}

export const catalogApi = {
  search: async (params: CatalogSearchParams): Promise<SvgIconSearchResult> => {
    try {
      const { data } = await apiClient.get<SvgIconSearchResult>('/v1/icons/search', {
        params: {
          q: params.q,
          offset: params.offset ?? 0,
          limit: params.limit ?? CATALOG_DEFAULT_LIMIT,
        },
      })
      return data
    } catch (err) {
      throw new Error(catalogErrorMessage(err))
    }
  },

  resolveDownload: async (id: string): Promise<SvgIconDownloadResult> => {
    try {
      const { data } = await apiClient.get<SvgIconDownloadResult>(
        `/v1/icons/${encodeURIComponent(id)}/download`,
      )
      return data
    } catch (err) {
      throw new Error(catalogErrorMessage(err))
    }
  },

  /** Proxied path suitable for <img src> / <a href download> */
  fileUrl: (id: string) => `/api/v1/icons/${encodeURIComponent(id)}/file`,

  downloadSvg: async (id: string) => {
    const meta = await catalogApi.resolveDownload(id)
    const a = document.createElement('a')
    // Prefer same-origin proxy path over absolute PUBLIC_BASE_URL
    a.href = catalogApi.fileUrl(id)
    a.download = meta.fileName
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    return meta
  },
}

export const cacheApi = {
  stats: async (): Promise<CacheStats> => {
    try {
      const { data } = await apiClient.get<CacheStats>('/v1/cache/stats')
      return data
    } catch (err) {
      throw new Error(catalogErrorMessage(err))
    }
  },

  listPages: async (
    params: CacheListParams = {},
  ): Promise<CacheListResult<CachedPageListItem>> => {
    try {
      const { data } = await apiClient.get<CacheListResult<CachedPageListItem>>(
        '/v1/cache/pages',
        {
          params: {
            offset: params.offset ?? 0,
            limit: params.limit ?? CATALOG_DEFAULT_LIMIT,
            q: params.q || undefined,
          },
        },
      )
      return data
    } catch (err) {
      throw new Error(catalogErrorMessage(err))
    }
  },

  getPage: async (id: string): Promise<CachedPageDetail> => {
    try {
      const { data } = await apiClient.get<CachedPageDetail>(
        `/v1/cache/pages/${encodeURIComponent(id)}`,
      )
      return data
    } catch (err) {
      throw new Error(catalogErrorMessage(err))
    }
  },

  listIcons: async (
    params: CacheListParams = {},
  ): Promise<CacheListResult<CachedIconListItem>> => {
    try {
      const { data } = await apiClient.get<CacheListResult<CachedIconListItem>>(
        '/v1/cache/icons',
        {
          params: {
            offset: params.offset ?? 0,
            limit: params.limit ?? CATALOG_DEFAULT_LIMIT,
            q: params.q || undefined,
          },
        },
      )
      return data
    } catch (err) {
      throw new Error(catalogErrorMessage(err))
    }
  },
}
