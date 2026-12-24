import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProductsModule } from '../products/products.module';
import { RecommendationsModule } from '../recommendations/recommendations.module';
import { WarroomModule } from '../warroom/warroom.module';
import { StockCheckController } from './stock-check.controller';
import { StockCheckService } from './stock-check.service';

@Module({
  imports: [AccountsModule, PrismaModule, ProductsModule, RecommendationsModule, WarroomModule],
  controllers: [StockCheckController],
  providers: [StockCheckService],
})
export class StockCheckModule {}
