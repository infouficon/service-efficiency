import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccountsService } from '../accounts/accounts.service';
import { CustomerHistoryService } from './customer-history.service';
import { RecommendationsService } from './recommendations.service';

@Controller('sessions')
export class RecommendationsController {
  constructor(
    private readonly recommendations: RecommendationsService,
    private readonly accounts: AccountsService,
  ) {}

  /** D218: Step 3 cards from Floor Assist, for the products and the customer's devices this session already holds. */
  @Get(':id/recommendations')
  async get(@Req() req: Request, @Param('id') id: string) {
    const user = await this.accounts.authenticate(req);
    return this.recommendations.forSession(user, id);
  }
}

/** Its own path: `sessions/:id` would swallow `sessions/customer-lookup`. */
@Controller('customer-lookup')
export class CustomerLookupController {
  constructor(
    private readonly customerHistory: CustomerHistoryService,
    private readonly accounts: AccountsService,
  ) {}

  /** D220: Step 2 history lookup by phone: Floor Assist first, merged with what SES already knows. */
  @Get()
  async lookup(@Req() req: Request, @Query('phone') phone?: string) {
    await this.accounts.authenticate(req);
    return this.customerHistory.lookup(phone);
  }
}
