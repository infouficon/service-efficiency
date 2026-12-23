import { Controller, Get, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccountsService } from '../accounts/accounts.service';
import { RecommendationsService } from './recommendations.service';

@Controller('sessions')
export class RecommendationsController {
  constructor(
    private readonly recommendations: RecommendationsService,
    private readonly accounts: AccountsService,
  ) {}

  /** D216: Step 3 cards from Floor Assist, for the products and the customer's devices this session already holds. */
  @Get(':id/recommendations')
  async get(@Req() req: Request, @Param('id') id: string) {
    const user = await this.accounts.authenticate(req);
    return this.recommendations.forSession(user, id);
  }
}
