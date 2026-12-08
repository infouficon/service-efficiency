import type { Role } from '../types/session';

/**
 * D204: which branches the session lists (shop floor, stock queue, cancel notices, history, header badges) cover.
 *
 * The API gives an ADMIN every branch when the request names none, and everybody else only their own branch. An ADMIN
 * who also has a home branch (a hand-made account that is ADMIN + STAFF/STOCK, for example the test team's) used to get
 * every branch while the header still showed only the home branch name. Now such an ADMIN opens on the home branch and
 * can switch to "ทุกสาขา"; an ADMIN with no home branch always sees every branch; nobody else can ever see more than their
 * own branch (the server enforces that too). Every web filter reads this one answer instead of testing `ADMIN` itself.
 */
export interface BranchScopeUser {
  roles: Role[];
  branchCode?: string | null;
}

/** Whether the person may switch between their home branch and every branch: ADMIN with a home branch. */
export function canSwitchBranchScope(user: BranchScopeUser): boolean {
  return user.roles.includes('ADMIN') && Boolean(user.branchCode);
}

/** Whether the lists cover every branch right now. `viewAllBranches` is the switch, it only matters to ADMIN with a home branch. */
export function seesAllBranches(user: BranchScopeUser, viewAllBranches: boolean): boolean {
  if (!user.roles.includes('ADMIN')) return false;
  return !user.branchCode || viewAllBranches;
}

/** The branch to name in `GET /sessions`; `undefined` asks for every branch (the API only grants that to ADMIN). */
export function sessionListBranch(user: BranchScopeUser, allBranches: boolean): string | undefined {
  return allBranches ? undefined : (user.branchCode ?? undefined);
}

/** Whether a session belongs in the lists for this scope. */
export function inBranchScope(
  session: { branchCode: string },
  allBranches: boolean,
  branchCode: string | null | undefined,
): boolean {
  return allBranches || (Boolean(branchCode) && session.branchCode === branchCode);
}
