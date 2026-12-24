import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { SessionsModule } from '../sessions/sessions.module';
import { CustomerHistoryService } from './customer-history.service';
import { FloorAssistClient } from './floor-assist.client';
import { CustomerLookupController, RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [AccountsModule, SessionsModule],
  controllers: [RecommendationsController, CustomerLookupController],
  exports: [FloorAssistClient],
  providers: [FloorAssistClient, RecommendationsService, CustomerHistoryService],
})
export class RecommendationsModule {}
