import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { safeMessage, withWarroom } from '../warroom/warroom-sync.service';
import { buildCoverage, type CoverageReport } from './coverage';
import { buildUsage, type UsageLine, type UsageReport, type UsageSession } from './usage';

/** The longest range one request may ask for (a quarter); the bill side is one scan of warroom per request. */
export const MAX_DAYS = 92;
/** A report is kept this long per (range, branches): opening the page again or switching tabs does not hit warroom again. */
const CACHE_MS = 5 * 60_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export type CoverageResponse = CoverageReport & {
  /** null when the bill side could not be read; the SES side is still there */
  billsError: string | null;
  /** D215: time per sale and per-person use */
  usage: UsageReport;
};

/** Bangkok calendar day of a UTC instant. */
const bangkokDay = (at: Date) => new Date(at.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

@Injectable()
export class ReportsService {
  private readonly log = new Logger('Reports');
  private readonly cache = new Map<string, { at: number; value: CoverageResponse }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Checks `from`/`to` (Bangkok days, both included). */
  static range(from?: string, to?: string): { from: string; to: string } {
    // a real calendar day: Date.parse('2026-02-30') rolls over to 2 March instead of failing
    const real = (d?: string) => Boolean(d && DAY.test(d) && !Number.isNaN(Date.parse(d)) && new Date(Date.parse(d)).toISOString().slice(0, 10) === d);
    if (!real(from) || !real(to) || !from || !to)
      throw new BadRequestException('ต้องระบุ from และ to เป็นวันที่ (YYYY-MM-DD)');
    if (from > to) throw new BadRequestException('from ต้องไม่หลัง to');
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
    if (days > MAX_DAYS) throw new BadRequestException(`ช่วงวันที่ยาวได้ไม่เกิน ${MAX_DAYS} วัน`);
    return { from, to };
  }

  /**
   * D214: SES sessions against the real bills, per branch and per day. `branchCodes` null = every ERP branch that has used SES.
   * Hand-made branches (no ERP id, e.g. head office test accounts) are left out: they have no bills of their own.
   */
  async coverage(from: string, to: string, branchCodes: string[] | null): Promise<CoverageResponse> {
    const key = `${from}|${to}|${branchCodes?.join(',') ?? '*'}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

    const branches = await this.prisma.branch.findMany({
      where: { erpBranchId: { not: null }, ...(branchCodes ? { code: { in: branchCodes } } : {}) },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    });
    // the first day each branch used SES (ever, not only in the range): days before it are not counted
    const firsts = await this.prisma.customerSession.groupBy({
      by: ['branchId'],
      where: { branchId: { in: branches.map((b) => b.id) } },
      _min: { customerWalkInAt: true },
    });
    const startedOn = new Map(firsts.map((f) => [f.branchId, f._min.customerWalkInAt ? bangkokDay(f._min.customerWalkInAt) : null]));
    const used = branches.filter((b) => startedOn.get(b.id));
    const code = new Map(used.map((b) => [b.id, b.code]));

    // Bangkok days -> UTC instants: from 00:00 of `from` to 00:00 of the day after `to`
    const fromAt = new Date(Date.parse(`${from}T00:00:00+07:00`));
    const toAt = new Date(Date.parse(`${to}T00:00:00+07:00`) + 86_400_000);
    const rows = await this.prisma.customerSession.findMany({
      where: { branchId: { in: used.map((b) => b.id) }, customerWalkInAt: { gte: fromAt, lt: toAt } },
      select: {
        branchId: true,
        customerWalkInAt: true,
        state: true,
        outcome: true,
        posBillNo: true,
        staffId: true,
        productSelectionConfirmedAt: true,
        stockFoundAt: true,
        posBillOpenedAt: true,
        billOpenedAt: true,
        checkOrderSignedAt: true,
        staff: { select: { firstName: true, lastName: true, erpStaffId: true } },
      },
    });
    const sessions: UsageSession[] = rows.map((s) => ({
      branch: code.get(s.branchId) ?? '',
      date: bangkokDay(s.customerWalkInAt),
      state: s.state,
      outcome: s.outcome,
      posBillNo: s.posBillNo?.trim() || null,
      // bills name the salesperson by ERP staff id; an account made by hand keeps its SES id
      staff: s.staff.erpStaffId !== null ? String(s.staff.erpStaffId) : s.staffId,
      staffName: [s.staff.firstName, s.staff.lastName].filter(Boolean).join(' ') || s.staffId,
      walkInAt: s.customerWalkInAt,
      selectedAt: s.productSelectionConfirmedAt,
      foundAt: s.stockFoundAt,
      billAt: s.posBillOpenedAt ?? s.billOpenedAt,
      signedAt: s.checkOrderSignedAt,
    }));

    let lines: UsageLine[] = [];
    let billsError: string | null = null;
    const url = (this.config.get<string>('WARROOM_DATABASE_URL') ?? '').trim();
    if (!url) billsError = 'ยังไม่ได้ตั้ง WARROOM_DATABASE_URL: อ่านบิลจริงไม่ได้';
    else if (used.length) {
      try {
        lines = await this.readBills(url, from, to, used.map((b) => b.code), [
          ...new Set(sessions.map((s) => s.posBillNo).filter((b): b is string => Boolean(b))),
        ]);
      } catch (error) {
        billsError = `อ่านบิลจาก warroom ไม่ได้: ${safeMessage(error)}`;
        this.log.warn(billsError);
      }
    }

    const report = buildCoverage({
      from,
      to,
      branches: used.map((b) => ({ code: b.code, name: b.name, startedOn: startedOn.get(b.id) ?? null })),
      sessions,
      lines,
    });
    const usage = buildUsage({
      to,
      countedFrom: Object.fromEntries(report.branches.map((b) => [b.code, b.countedFrom])),
      sessions,
      lines,
    });
    const value: CoverageResponse = { ...report, billsError, usage };
    // an error is not kept: the next request tries warroom again
    if (!billsError) {
      this.cache.set(key, { at: Date.now(), value });
      for (const [k, v] of this.cache) if (Date.now() - v.at >= CACHE_MS) this.cache.delete(k);
    }
    return value;
  }

  /**
   * Lines of complete bills from warroom (read-only): the branches' bills in the range, plus every bill a session points at
   * (it may be another branch's, or fall outside the range). `mart.bill_clean` already leaves out cancelled bills.
   */
  private readBills(url: string, from: string, to: string, branches: string[], billNos: string[]): Promise<UsageLine[]> {
    return withWarroom(
      url,
      async (client) => {
        const result = await client.query<{
          bill: string;
          date: string;
          at: string | null;
          branch: string | null;
          category: string | null;
          subcat: string | null;
          model: string | null;
          name: string | null;
          staff: string | null;
          staffName: string | null;
        }>(
          `SELECT inv_bill AS bill, bill_date::text AS date, created_at::text AS at, branch_sell_code AS branch,
                  store_category AS category, store_subcat AS subcat, store_model AS model, product_name AS name,
                  staff_id AS staff, staff_name AS "staffName"
             FROM mart.bill_clean
            WHERE inv_bill IS NOT NULL AND bill_date IS NOT NULL
              AND ((branch_sell_code = ANY($1::text[]) AND bill_date BETWEEN $2::date AND $3::date)
                   OR inv_bill = ANY($4::text[]))`,
          [branches, from, to, billNos],
        );
        return result.rows;
      },
      { statementMs: 30_000, name: 'ses-reports' },
    );
  }
}
