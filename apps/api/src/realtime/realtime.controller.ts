import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AccountsService } from '../accounts/accounts.service';
import { RealtimeService } from './realtime.service';

@Controller('realtime')
export class RealtimeController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly realtime: RealtimeService,
  ) {}

  /** The pages' line: says `changed` after any write anywhere (they then refetch their own scope). Needs a login. */
  @Get('events')
  async events(@Req() req: Request, @Res() res: Response) {
    await this.accounts.authenticate(req);
    this.realtime.stream(res);
  }
}
