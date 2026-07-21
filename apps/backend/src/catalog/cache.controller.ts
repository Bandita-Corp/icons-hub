import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CacheListDto } from './dto/cache-list.dto';

@Controller('v1/cache')
export class CacheController {
  constructor(private readonly catalogService: CatalogService) {}

  /**
   * GET /api/v1/cache/pages?offset=&limit=&q=
   * Lists cached search result pages.
   */
  @Get('pages')
  async listPages(@Query() dto: CacheListDto) {
    return this.catalogService.listCachedPages(dto);
  }

  /**
   * GET /api/v1/cache/pages/:id
   * Returns one cached page with hydrated icon items.
   */
  @Get('pages/:id')
  async getPage(@Param('id') id: string) {
    return this.catalogService.getCachedPage(id);
  }

  /**
   * GET /api/v1/cache/icons?offset=&limit=&q=
   * Lists icons stored in IconCache.
   */
  @Get('icons')
  async listIcons(@Query() dto: CacheListDto) {
    return this.catalogService.listCachedIcons(dto);
  }

  /**
   * GET /api/v1/cache/stats
   * Aggregate counts for the cache UI.
   */
  @Get('stats')
  async stats() {
    return this.catalogService.getCacheStats();
  }
}
