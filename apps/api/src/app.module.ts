import { AccountsModule } from './accounts/accounts.module';
import { ErpModule } from './erp/erp.module';
import { WarroomModule } from './warroom/warroom.module';
import { CategoriesModule } from './categories/categories.module';
import { FmpModule } from './fmp/fmp.module';
import { PaymentsModule } from './payments/payments.module';
import { PosModule } from './pos/pos.module';
import { ProductsModule } from './products/products.module';
import { ColorsModule } from './colors/colors.module';
import { QueueModule } from './queue/queue.module';
import { SettingsModule } from './settings/settings.module';
import { SessionsModule } from './sessions/sessions.module';
import { SurveysModule } from './surveys/surveys.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { PreInterestModule } from './pre-interest/pre-interest.module';
import { StockCheckModule } from './stock-check/stock-check.module';
import { RealtimeModule } from './realtime/realtime.module';
import { ReportsModule } from './reports/reports.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './config/environment';
import { HealthController } from './health.controller';

@Module({
  imports: [
    AccountsModule,
    ErpModule,
    WarroomModule,
    ProductsModule,
    ColorsModule,
    CategoriesModule,
    FmpModule,
    PaymentsModule,
    PosModule,
    QueueModule,
    SettingsModule,
    SessionsModule,
    SurveysModule,
    RecommendationsModule,
    StockCheckModule,
    PreInterestModule,
    RealtimeModule,
    ReportsModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath:
        process.env.NODE_ENV === 'production'
          ? '.env'
          : ['.env.development', '.env'],
      validate: validateEnvironment,
    }),
  ],
  controllers: [HealthController],
})
export class AppModule {}
