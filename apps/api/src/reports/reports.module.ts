import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CheckOrderService } from './check-order.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [PrismaModule, AccountsModule],
  controllers: [ReportsController],
  providers: [ReportsService, CheckOrderService],
})
export class ReportsModule {}
