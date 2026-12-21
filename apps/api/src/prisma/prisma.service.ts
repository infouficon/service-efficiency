import {
  Injectable,
  type OnModuleInit,
  type OnModuleDestroy,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    // D216: Prisma's default interactive transaction limit is 5 s (and 2 s to get a connection). A transaction past its limit is
    // closed while its query may still be running on the MySQL connection; on 2026-12-19/20 that left connections reading other
    // queries' rows (P2032, engine panics) until the API fell over. Transactions that name their own limits keep them.
    super({ transactionOptions: { maxWait: 10_000, timeout: 15_000 } });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
