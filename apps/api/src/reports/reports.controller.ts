import { BadRequestException, Controller, ForbiddenException, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { OriginGuard } from '../accounts/accounts.controller';
import { AccountsService } from '../accounts/accounts.service';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(OriginGuard)
export class ReportsController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly reports: ReportsService,
  ) {}

  /**
   * D214: SES usage against the real bills. `GET /api/reports/ses-coverage?from=2026-12-11&to=2026-12-17[&branch=ISTM]`
   * (Bangkok days, both included, at most 92). ADMIN sees every branch or the one named; a MANAGER only their own branch.
   */
  @Get('ses-coverage')
  async coverage(
    @Req() req: Request,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branch') branch?: string,
  ) {
    const user = await this.accounts.authenticate(req);
    const range = ReportsService.range(from, to);
    const wanted = branch?.trim() || null;
    if (wanted && (wanted.length > 64 || !/^[A-Za-z0-9-]+$/.test(wanted))) throw new BadRequestException('branch ไม่ถูกต้อง');
    let codes: string[] | null;
    if (user.roles.includes('ADMIN')) codes = wanted ? [wanted] : null;
    else if (user.roles.includes('MANAGER')) {
      if (!user.branchCode) throw new ForbiddenException('บัญชีนี้ไม่มีสาขา');
      if (wanted && wanted !== user.branchCode) throw new ForbiddenException('ดูได้เฉพาะสาขาของตัวเอง');
      codes = [user.branchCode];
    } else throw new ForbiddenException('สำหรับ ADMIN และ MANAGER');
    return this.reports.coverage(range.from, range.to, codes);
  }
}
