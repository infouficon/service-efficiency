import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PublicAccount } from '../accounts/accounts.service';
import { normalizePhone } from '../common/phone.util';
import { PrismaService } from '../prisma/prisma.service';
import type { CreatePreInterestDto } from './dto';

/** The reason staff pick when the customer leaves because the product is not there (also in the web's cancel reasons). */
export const OUT_OF_STOCK_REASON = 'ไม่มีสินค้า/สินค้าหมด';

type Status = 'WAITING' | 'CONTACTED' | 'CLOSED';

export interface PreInterestView {
  id: string;
  sessionId: string;
  sessionReference: string;
  branchId: string;
  branchCode: string;
  branchName: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  note: string | null;
  items: { sku: string; name: string }[];
  status: Status;
  consentAt: Date;
  createdAt: Date;
  createdBy: string;
  statusBy: string | null;
  statusAt: Date | null;
}

const include = {
  branch: { select: { code: true, name: true } },
  session: { select: { reference: true } },
} satisfies Prisma.PreInterestInclude;

type Row = Prisma.PreInterestGetPayload<{ include: typeof include }>;

function view(row: Row): PreInterestView {
  return {
    id: row.id,
    sessionId: row.sessionId,
    sessionReference: row.session.reference,
    branchId: row.branchId,
    branchCode: row.branch.code,
    branchName: row.branch.name,
    firstName: row.firstName,
    lastName: row.lastName,
    phone: row.phone,
    email: row.email,
    note: row.note,
    items: Array.isArray(row.items) ? (row.items as { sku: string; name: string }[]) : [],
    status: row.status,
    consentAt: row.consentAt,
    createdAt: row.createdAt,
    createdBy: row.createdBy,
    statusBy: row.statusBy,
    statusAt: row.statusAt,
  };
}

/**
 * D224: customers who did not buy because the product was missing and asked to be contacted when it is back. The data is
 * personal (name, phone, email): a branch's STAFF see their own branch, ADMIN/MANAGER all; it is never logged or exported.
 */
@Injectable()
export class PreInterestService {
  constructor(private readonly prisma: PrismaService) {}

  private seesAll(user: PublicAccount) {
    return user.roles.includes('ADMIN') || user.roles.includes('MANAGER');
  }

  private assertReader(user: PublicAccount) {
    if (!this.seesAll(user) && !user.roles.includes('STAFF'))
      throw new ForbiddenException('Access restricted to STAFF, MANAGER or ADMIN');
  }

  private async sessionFor(user: PublicAccount, idOrRef: string) {
    const session = await this.prisma.customerSession.findFirst({
      where: { OR: [{ id: idOrRef }, { reference: idOrRef }] },
      include: { items: { include: { sku: true } } },
    });
    if (!session) throw new NotFoundException('Session not found');
    if (!user.roles.includes('ADMIN') && session.branchId !== user.branchId)
      throw new ForbiddenException('Session is in another branch');
    return session;
  }

  /** The record of this session (null when none) and whether one may be made: used by the screen to show the card. */
  async forSession(user: PublicAccount, idOrRef: string): Promise<{ eligible: boolean; record: PreInterestView | null }> {
    this.assertReader(user);
    const session = await this.sessionFor(user, idOrRef);
    const row = await this.prisma.preInterest.findUnique({ where: { sessionId: session.id }, include });
    return { eligible: this.eligible(session), record: row ? view(row) : null };
  }

  private eligible(session: { outcome: string | null; reason: string | null; items: unknown[] }): boolean {
    if (session.items.length === 0) return false;
    if (session.outcome === 'OUT_OF_STOCK') return true;
    return (session.outcome === 'CUSTOMER_CANCELLED' || session.outcome === 'NOT_BUY') && session.reason === OUT_OF_STOCK_REASON;
  }

  async create(user: PublicAccount, idOrRef: string, dto: CreatePreInterestDto): Promise<PreInterestView> {
    if (!user.roles.includes('STAFF') && !user.roles.includes('ADMIN'))
      throw new ForbiddenException('Missing required role: STAFF');
    const session = await this.sessionFor(user, idOrRef);
    if (!this.eligible(session))
      throw new BadRequestException('บันทึกได้เฉพาะออเดอร์ที่ลูกค้าไม่ซื้อเพราะไม่มีสินค้า/สินค้าหมด');
    const phone = normalizePhone(dto.phone);
    if (!phone) throw new BadRequestException('เบอร์โทรไม่ถูกต้อง');
    const firstName = dto.firstName.trim();
    const lastName = dto.lastName.trim();
    if (!firstName || !lastName) throw new BadRequestException('กรอกชื่อและนามสกุล');
    if (await this.prisma.preInterest.findUnique({ where: { sessionId: session.id } }))
      throw new BadRequestException('ออเดอร์นี้บันทึกลูกค้ารอสินค้าไว้แล้ว');

    const now = new Date();
    const row = await this.prisma.preInterest.create({
      data: {
        sessionId: session.id,
        branchId: session.branchId,
        firstName,
        lastName,
        phone,
        email: dto.email?.trim() || null,
        note: dto.note?.trim() || null,
        items: session.items.map((item) => ({ sku: item.sku.sku, name: item.sku.name })),
        consentAt: now,
        createdBy: user.staffId,
      },
      include,
    });
    return view(row);
  }

  async list(user: PublicAccount, status?: string, branchId?: string): Promise<PreInterestView[]> {
    this.assertReader(user);
    const where: Prisma.PreInterestWhereInput = {
      ...(this.seesAll(user) ? (branchId ? { branchId } : {}) : { branchId: user.branchId ?? '' }),
      ...(status === 'WAITING' || status === 'CONTACTED' || status === 'CLOSED' ? { status } : {}),
    };
    const rows = await this.prisma.preInterest.findMany({ where, include, orderBy: { createdAt: 'desc' }, take: 500 });
    return rows.map(view);
  }

  async setStatus(user: PublicAccount, id: string, status: Status): Promise<PreInterestView> {
    this.assertReader(user);
    const row = await this.prisma.preInterest.findUnique({ where: { id }, include });
    if (!row) throw new NotFoundException('ไม่พบรายการ');
    if (!this.seesAll(user) && row.branchId !== user.branchId) throw new ForbiddenException('Record is in another branch');
    const updated = await this.prisma.preInterest.update({
      where: { id },
      data: { status, statusBy: user.staffId, statusAt: new Date() },
      include,
    });
    return view(updated);
  }
}
