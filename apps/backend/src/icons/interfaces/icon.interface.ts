export interface Icon {
  id: string;
  title: string;
  slug: string;
  previewUrl: string;
  previewUrlPng?: string;
  downloadUrl?: string;
  author?: string;
  authorUrl?: string;
  pack?: string;
  packUrl?: string;
  tags?: string[];
  isPremium: boolean;
  style?: string;
  familyId?: string;
}

export interface SearchResult {
  icons: Icon[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  query: string;
  filters: Record<string, string | number | undefined>;
}

export interface FilterOption {
  id: string;
  label: string;
  count?: number;
}

export interface AvailableFilters {
  styles: FilterOption[];
  licenses: FilterOption[];
  orders: FilterOption[];
}
