import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { ErpModule } from '../erp/erp.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SettingsModule } from '../settings/settings.module';
import { StockSerialController, WarroomController } from './warroom.controller';
import { SerialCheckService } from './serial-check.service';
import { StockDeltaService } from './stock-delta.service';
import { WarroomSyncService } from './warroom-sync.service';

@Module({
  imports: [PrismaModule, AccountsModule, ErpModule, SettingsModule],
  controllers: [WarroomController, StockSerialController],
  providers: [WarroomSyncService, SerialCheckService, StockDeltaService],
  exports: [WarroomSyncService, SerialCheckService],
})
export class WarroomModule {}
