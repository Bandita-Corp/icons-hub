import {
  CATALOG_LIMITS,
  SVG_ICON_MIME,
  SvgIconItem,
  buildPageMeta,
  type SvgIconSearchResult,
} from '../catalog.types';

type MockIcon = SvgIconItem & { svg: string };

const MOCK_ICONS: MockIcon[] = [
  {
    id: 'mock_tomato_01',
    title: 'Tomato outline',
    subtitle: 'Vegetables / Free',
    previewUrl: '',
    tags: ['tomato', 'vegetable', 'outline'],
    mimeType: SVG_ICON_MIME,
    width: 24,
    height: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#c62828" stroke-width="1.5"><circle cx="12" cy="14" r="6"/><path d="M12 8c0-2 1.5-3.5 3-4M10 8c.5-1.5 0-3-1.5-4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'mock_carrot_01',
    title: 'Carrot',
    subtitle: 'Vegetables / Free',
    previewUrl: '',
    tags: ['carrot', 'vegetable'],
    mimeType: SVG_ICON_MIME,
    width: 24,
    height: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="#ef6c00"><path d="M12 3l2 4h-4l2-4zm-1 5h2l5 13H6l5-13z"/></svg>`,
  },
  {
    id: 'mock_leaf_01',
    title: 'Leaf',
    subtitle: 'Nature / Free',
    previewUrl: '',
    tags: ['leaf', 'nature', 'eco'],
    mimeType: SVG_ICON_MIME,
    width: 24,
    height: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="#2e7d32"><path d="M17 8C8 10 5 16 5 21c6 0 12-4 14-12-1.5 1-3 1.5-5 1.5V8z"/></svg>`,
  },
  {
    id: 'mock_home_01',
    title: 'Home',
    subtitle: 'UI / Free',
    previewUrl: '',
    tags: ['home', 'house', 'ui'],
    mimeType: SVG_ICON_MIME,
    width: 24,
    height: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1565c0" stroke-width="1.5"><path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z"/></svg>`,
  },
  {
    id: 'mock_user_01',
    title: 'User',
    subtitle: 'UI / Free',
    previewUrl: '',
    tags: ['user', 'person', 'avatar'],
    mimeType: SVG_ICON_MIME,
    width: 24,
    height: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#455a64" stroke-width="1.5"><circle cx="12" cy="8" r="3.5"/><path d="M5 19c1.5-3.5 4-5 7-5s5.5 1.5 7 5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'mock_search_01',
    title: 'Search',
    subtitle: 'UI / Free',
    previewUrl: '',
    tags: ['search', 'magnifier', 'ui'],
    mimeType: SVG_ICON_MIME,
    width: 24,
    height: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#37474f" stroke-width="1.5"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4" stroke-linecap="round"/></svg>`,
  },
];

function dataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function withPreview(icon: MockIcon): SvgIconItem {
  const { svg: _svg, ...rest } = icon;
  return { ...rest, previewUrl: dataUri(icon.svg) };
}

export class MockCatalogProvider {
  search(q: string, offset: number, limit: number): SvgIconSearchResult {
    const needle = q.trim().toLowerCase();
    const matched = MOCK_ICONS.filter((icon) => {
      const hay = [icon.title, icon.subtitle, ...(icon.tags ?? [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });

    const slice = matched.slice(offset, offset + limit).map(withPreview);
    return {
      items: slice,
      page: buildPageMeta({
        offset,
        limit,
        total: matched.length,
        itemCount: slice.length,
      }),
    };
  }

  getById(id: string): MockIcon | null {
    return MOCK_ICONS.find((i) => i.id === id) ?? null;
  }

  getSvg(id: string): string | null {
    return this.getById(id)?.svg ?? null;
  }

  /** Expand mock set so pagination checklist can be exercised. */
  searchExpanded(q: string, offset: number, limit: number): SvgIconSearchResult {
    const base = this.search(q, 0, CATALOG_LIMITS.maxLimit);
    if (base.page.total >= 3) return this.search(q, offset, limit);

    // fallback: return all icons when query is broad
    const all = MOCK_ICONS.map(withPreview);
    const slice = all.slice(offset, offset + limit);
    return {
      items: slice,
      page: buildPageMeta({
        offset,
        limit,
        total: all.length,
        itemCount: slice.length,
      }),
    };
  }
}
