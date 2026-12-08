import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canSwitchBranchScope,
  inBranchScope,
  seesAllBranches,
  sessionListBranch,
} from '../src/utils/branchScope.ts';

const adminWithBranch = { roles: ['ADMIN', 'MANAGER', 'STAFF', 'STOCK'], branchCode: 'ISTA' };
const adminNoBranch = { roles: ['ADMIN'], branchCode: null };
const staff = { roles: ['STAFF', 'STOCK'], branchCode: 'ISTA' };
const manager = { roles: ['MANAGER'], branchCode: 'ISFI' };

test('ADMIN with a home branch opens on that branch and may switch to every branch (D204)', () => {
  assert.equal(canSwitchBranchScope(adminWithBranch), true);
  assert.equal(seesAllBranches(adminWithBranch, false), false, 'the header and the lists both start on ISTA');
  assert.equal(seesAllBranches(adminWithBranch, true), true);
  assert.equal(sessionListBranch(adminWithBranch, false), 'ISTA', 'the 4 s refresh asks for the home branch only');
  assert.equal(sessionListBranch(adminWithBranch, true), undefined, 'and for every branch once switched');
});

test('ADMIN without a home branch always sees every branch and has nothing to switch', () => {
  assert.equal(canSwitchBranchScope(adminNoBranch), false);
  assert.equal(seesAllBranches(adminNoBranch, false), true);
  assert.equal(sessionListBranch(adminNoBranch, true), undefined);
});

test('nobody but ADMIN can see more than their own branch, whatever the switch says', () => {
  for (const u of [staff, manager]) {
    assert.equal(canSwitchBranchScope(u), false);
    assert.equal(seesAllBranches(u, true), false);
    assert.equal(sessionListBranch(u, false), u.branchCode);
  }
});

test('inBranchScope: every session for "all branches", only the home branch otherwise', () => {
  const ista = { branchCode: 'ISTA' };
  const istm = { branchCode: 'ISTM' };
  assert.deepEqual([ista, istm].filter((s) => inBranchScope(s, false, 'ISTA')), [ista]);
  assert.deepEqual([ista, istm].filter((s) => inBranchScope(s, true, 'ISTA')), [ista, istm]);
  assert.deepEqual([ista, istm].filter((s) => inBranchScope(s, false, undefined)), [], 'no branch and not ADMIN: nothing');
});

test('the 4 Dec 13:41 case: 5 sessions over two branches, an ADMIN on ISTA sees 4 until the switch is on, STAFF always 4', () => {
  const sessions = [
    ...['A', 'B', 'C', 'D'].map((r) => ({ ref: r, branchCode: 'ISTA' })),
    { ref: 'M', branchCode: 'ISTM' },
  ];
  const count = (u, viewAll) => sessions.filter((s) => inBranchScope(s, seesAllBranches(u, viewAll), u.branchCode)).length;
  assert.equal(count(adminWithBranch, false), 4);
  assert.equal(count(adminWithBranch, true), 5);
  assert.equal(count(staff, true), 4);
  assert.equal(count(adminNoBranch, false), 5);
});
