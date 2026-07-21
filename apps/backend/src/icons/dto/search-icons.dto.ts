import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  IsIn,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum IconType {
  ICON = 'icon',
  STICKER = 'sticker',
  ANIMATED_ICON = 'animated-icon',
}

export enum IconOrder {
  PRIORITY = 'priority',
  RECENT = 'recent',
  POPULAR = 'popular',
}

export enum IconLicense {
  FREE = 'free',
  PREMIUM = 'premium',
}

export class SearchIconsDto {
  @IsString()
  word: string = '';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsEnum(IconType)
  type?: IconType = IconType.ICON;

  @IsOptional()
  @IsString()
  style?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsEnum(IconOrder)
  order_by?: IconOrder;

  @IsOptional()
  @IsString()
  family_id?: string;

  @IsOptional()
  @IsEnum(IconLicense)
  license?: IconLicense;

  @IsOptional()
  @IsString()
  style_id?: string;

  @IsOptional()
  @IsString()
  author_id?: string;
}
