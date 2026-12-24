import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccountsService } from '../accounts/accounts.service';
import { CreatePreInterestDto, SetPreInterestStatusDto } from './dto';
import { PreInterestService } from './pre-interest.service';

@Controller()
export class PreInterestController {
  constructor(
    private readonly preInterest: PreInterestService,
    private readonly accounts: AccountsService,
  ) {}

  @Get('sessions/:id/pre-interest')
  async forSession(@Req() req: Request, @Param('id') id: string) {
    return this.preInterest.forSession(await this.accounts.authenticate(req), id);
  }

  @Post('sessions/:id/pre-interest')
  async create(@Req() req: Request, @Param('id') id: string, @Body() body: CreatePreInterestDto) {
    return this.preInterest.create(await this.accounts.authenticate(req), id, body);
  }

  @Get('pre-interests')
  async list(@Req() req: Request, @Query('status') status?: string, @Query('branchId') branchId?: string) {
    return this.preInterest.list(await this.accounts.authenticate(req), status, branchId);
  }

  @Patch('pre-interests/:id/status')
  async setStatus(@Req() req: Request, @Param('id') id: string, @Body() body: SetPreInterestStatusDto) {
    return this.preInterest.setStatus(await this.accounts.authenticate(req), id, body.status);
  }
}
