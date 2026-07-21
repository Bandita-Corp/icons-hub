import {
  Controller,
  Get,
  Query,
  Param,
  Body,
  Post,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { IconsService } from './icons.service';
import { SearchIconsDto } from './dto/search-icons.dto';
import { Icon } from './interfaces/icon.interface';

@Controller('icons')
export class IconsController {
  constructor(private readonly iconsService: IconsService) {}

  /**
   * GET /api/icons/search?word=home&page=1&type=icon&style=flat
   * Main search endpoint — proxies to Flaticon and returns parsed results
   */
  @Get('search')
  async search(@Query() dto: SearchIconsDto) {
    return this.iconsService.search(dto);
  }

  /**
   * GET /api/icons/history
   * Returns recent search history from DB
   */
  @Get('history')
  async getHistory() {
    return this.iconsService.getSearchHistory();
  }

  /**
   * GET /api/icons/saved
   * Returns all saved/bookmarked icons
   */
  @Get('saved')
  async getSaved() {
    return this.iconsService.getSavedIcons();
  }

  /**
   * POST /api/icons/save
   * Save an icon to the local DB
   */
  @Post('save')
  @HttpCode(HttpStatus.CREATED)
  async saveIcon(@Body() icon: Icon) {
    return this.iconsService.saveIcon(icon);
  }

  /**
   * GET /api/icons/:id
   * Get single icon detail by Flaticon ID
   */
  @Get(':id')
  async getIcon(@Param('id') id: string) {
    return this.iconsService.getIconById(id);
  }
}
