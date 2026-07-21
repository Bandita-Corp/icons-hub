import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { IconsModule } from './icons/icons.module';
import { CatalogModule } from './catalog/catalog.module';
import { ConvertModule } from './convert/convert.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    IconsModule,
    CatalogModule,
    ConvertModule,
  ],
})
export class AppModule {}
