import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CatalogService } from './catalog.service';
import { CatalogSearchDto } from './dto/catalog-search.dto';

@Controller('v1/icons')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  /**
   * GET /api/v1/icons/search?q=&offset=&limit=
   * Consumer contract — see docs/svg-icon-catalog-api.md
   */
  @Get('search')
  async search(@Query() dto: CatalogSearchDto) {
    return this.catalogService.search(dto);
  }

  /**
   * GET /api/v1/icons/:id/download
   * Returns JSON with downloadUrl (not inline SVG).
   */
  @Get(':id/download')
  async download(@Param('id') id: string, @Req() req: Request) {
    const publicBase =
      process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host')}`;
    return this.catalogService.resolveDownload(id, publicBase);
  }

  /**
   * GET /api/v1/icons/:id/file
   * Serves SVG bytes for the downloadUrl returned above.
   */
  @Get(':id/file')
  @Header('Cache-Control', 'public, max-age=3600')
  async file(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { bytes, fileName } = await this.catalogService.getSvgBytes(id);
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${fileName.replace(/"/g, '')}"`,
    );
    res.send(bytes);
  }
}
