import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { SessionsModule } from '../sessions/sessions.module';
import { FloorAssistClient } from './floor-assist.client';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [AccountsModule, SessionsModule],
  controllers: [RecommendationsController],
  providers: [FloorAssistClient, RecommendationsService],
})
export class RecommendationsModule {}
