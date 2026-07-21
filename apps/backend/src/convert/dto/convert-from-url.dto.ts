import { IsOptional, IsString, IsUrl, MinLength } from 'class-validator';

export class ConvertFromUrlDto {
  @IsString()
  @IsUrl({ require_tld: false })
  url!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  iconId?: string;
}
