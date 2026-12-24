import { Controller, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccountsService } from '../accounts/accounts.service';
import { StockCheckService } from './stock-check.service';

@Controller('stock-check')
export class StockCheckController {
  constructor(
    private readonly stockCheck: StockCheckService,
    private readonly accounts: AccountsService,
  ) {}

  /** D221: price, promotion and every branch's stock (own branch first, then nearest) for a scanned barcode. Any signed-in role. */
  @Get()
  async check(@Req() req: Request, @Query('code') code?: string) {
    const user = await this.accounts.authenticate(req);
    return this.stockCheck.check(user.branchId ?? null, code ?? '');
  }
}
