import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PreInterestController } from './pre-interest.controller';
import { PreInterestService } from './pre-interest.service';

@Module({
  imports: [AccountsModule, PrismaModule],
  controllers: [PreInterestController],
  providers: [PreInterestService],
})
export class PreInterestModule {}
