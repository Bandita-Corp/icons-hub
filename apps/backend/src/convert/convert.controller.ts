import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CatalogException } from '../catalog/catalog.exception';
import { SVG_ICON_MIME } from '../catalog/catalog.types';
import { ConvertService } from './convert.service';
import { ConvertFromUrlDto } from './dto/convert-from-url.dto';
import { CONVERT_LIMITS, type PngToSvgResult } from './convert.types';

@Controller('v1/convert')
export class ConvertController {
  constructor(private readonly convert: ConvertService) {}

  /**
   * POST /api/v1/convert/png-to-svg
   * Multipart field `file` — raw PNG → SVG bytes.
   */
  @Post('png-to-svg')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: CONVERT_LIMITS.maxPngBytes },
    }),
  )
  async fromUpload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Res() res: Response,
  ) {
    this.assertEnabled();
    if (!file?.buffer?.length) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'multipart field "file" with a PNG is required',
      );
    }
    const result = this.convert.fromPngBuffer(file.buffer);
    this.sendSvg(res, result);
  }

  /**
   * POST /api/v1/convert/png-to-svg/from-url
   * Body: { url, iconId? } — fetch PNG (upgrade Flaticon CDN when possible) → SVG.
   */
  @Post('png-to-svg/from-url')
  async fromUrl(@Body() dto: ConvertFromUrlDto, @Res() res: Response) {
    this.assertEnabled();
    const result = await this.convert.fromPngUrl(dto.url, dto.iconId);
    this.sendSvg(res, result);
  }

  /**
   * GET /api/v1/convert/icons/:id/png-to-svg
   * Best Flaticon CDN PNG (default peak 512) → SVG for icon id.
   */
  @Get('icons/:id/png-to-svg')
  async fromIconId(@Param('id') id: string, @Res() res: Response) {
    this.assertEnabled();
    const result = await this.convert.fromFlaticonIconId(id);
    this.sendSvg(res, result, `${id}-traced.svg`);
  }

  private assertEnabled() {
    if (!this.convert.isPngToSvgEnabled()) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'PNG→SVG is disabled (PNG_TO_SVG_ENABLED=false)',
      );
    }
  }

  private sendSvg(
    res: Response,
    result: PngToSvgResult,
    fileName?: string,
  ) {
    res.setHeader('Content-Type', SVG_ICON_MIME);
    if (fileName) {
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${fileName.replace(/"/g, '')}"`,
      );
    }
    if (result.cdnSize != null) {
      res.setHeader('X-Png-Cdn-Size', String(result.cdnSize));
    }
    if (result.sourceWidth != null && result.sourceHeight != null) {
      res.setHeader(
        'X-Png-Source-Size',
        `${result.sourceWidth}x${result.sourceHeight}`,
      );
    }
    if (result.sourceUrl) {
      res.setHeader('X-Png-Source-Url', result.sourceUrl);
    }
    res.send(result.bytes);
  }
}
