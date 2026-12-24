import { useEffect, useRef, useState, useMemo } from 'react';
import {
  User as UserIcon,
  Package,
  ShoppingBag,
  ClipboardList,
  ShieldCheck,
  Building2,
  Database,
  LogOut,
  Layers,
  Palette,
  Menu,
  X,
  AlertTriangle,
  Users,
  Activity,
  RefreshCw,
  Ticket,
  Wallet,
  BookOpen,
  MessageSquare,
  Send,
  PanelLeftClose,
  PanelLeftOpen,
  ClipboardCheck,
  BarChart3,
  ScanBarcode,
  UserCheck,
} from 'lucide-react';
import { Button, Notice } from '../components/ui';
import { PreInterestPage } from '../features/preinterest/PreInterestPage';
import { StockCheckPage } from '../features/stockcheck/StockCheckPage';
import type { AppView, MockSession, MockUser } from '../types/session';
import type { Account } from '../types/accounts';
import { StaffWorkspace } from '../features/session/StaffWorkspace';
import { APP_VERSION } from '../version';
import { StockWorkspace } from '../features/stock/StockWorkspace';
import { SurveyWorkspace } from '../features/survey/SurveyWorkspace';
import { ProductWorkspace } from '../features/products/ProductWorkspace';
import { SessionLogsWorkspace } from '../features/logs/SessionLogsWorkspace';
import { AdminHub, type AdminSubView } from '../features/admin/AdminHub';
import { CoverageDashboard } from '../features/dashboard/CoverageDashboard';
import {
  fetchSessionsApi,
  acknowledgeManagerAlertApi,
} from '../services/sessionApi';
import { openChangeStream } from '../services/changeStream';
import {
  isToday,
  getSessionMissingDescription,
  getSurveyCompletionStatus,
  goodsToReturn,
  itemChangeNotice,
  needsStockAck,
} from '../features/session/workflow';
import { playAlertBeep } from '../utils/beep';
import {
  canSwitchBranchScope,
  inBranchScope,
  seesAllBranches,
  sessionListBranch,
} from '../utils/branchScope';

function parseHashView(hash: string): AppView | null {
  const clean = hash.replace(/^#\/?/, '');
  if (!clean) return null;
  const [pathPart] = clean.split('?');
  const mainView = pathPart.split('/')[0] as AppView;
  const validViews: AppView[] = [
    'staff',
    'stock',
    'surveys',
    'logs',
    'dashboard',
    'stockcheck',
    'preinterest',
    'products',
    'admin',
  ];
  return validViews.includes(mainView) ? mainView : null;
}

function isViewAllowed(v: AppView, u: MockUser): boolean {
  if (v === 'staff') return u.roles.includes('STAFF');
  if (v === 'stock') return u.roles.includes('STOCK');
  if (v === 'surveys')
    return (
      u.roles.includes('STAFF') ||
      u.roles.includes('ADMIN') ||
      u.roles.includes('MANAGER')
    );
  if (v === 'preinterest')
    return (
      u.roles.includes('STAFF') ||
      u.roles.includes('ADMIN') ||
      u.roles.includes('MANAGER')
    );
  if (v === 'products')
    return u.roles.includes('ADMIN') || u.roles.includes('MANAGER');
  if (v === 'admin' || v === 'dashboard')
    return u.roles.includes('ADMIN') || u.roles.includes('MANAGER');
  return true; // 'logs' is accessible
}

function getDefaultView(u: MockUser): AppView {
  if (u.roles.includes('ADMIN') || u.roles.includes('MANAGER')) return 'logs';
  if (u.roles.includes('STAFF')) return 'staff';
  if (u.roles.includes('STOCK')) return 'stock';
  return 'logs';
}

function getInitialView(u: MockUser): AppView {
  if (typeof window !== 'undefined') {
    const parsed = parseHashView(window.location.hash);
    if (parsed && isViewAllowed(parsed, u)) {
      return parsed;
    }
  }
  return getDefaultView(u);
}

export function App({
  account,
  onLogout,
  onAccountChange,
}: {
  account: Account;
  onLogout: () => void;
  onAccountChange: (user: Account) => void;
}) {
  const user: MockUser = {
    ...account,
    branchCode: account.branchCode ?? account.branchId ?? undefined,
  };
  const [productSubView, setProductSubView] = useState<'MAIN' | 'STOCK'>(
    'MAIN',
  );
  const [adminSubView, setAdminSubView] = useState<AdminSubView>('users');
  const [sessions, setSessions] = useState<MockSession[]>([]);
  // D204: ADMIN with a home branch opens on that branch and can switch to every branch (see utils/branchScope.ts)
  const [viewAllBranches, setViewAllBranches] = useState(false);
  const allBranches = seesAllBranches(user, viewAllBranches);
  const [view, setView] = useState<AppView>(() => getInitialView(user));
  const [notice, setNotice] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [dismissedAlertRefs, setDismissedAlertRefs] = useState<string[]>([]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ses_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ses_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Sync view state with browser hash routing (Back/Forward buttons)
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = parseHashView(window.location.hash);
      if (parsed && isViewAllowed(parsed, user)) {
        setView(parsed);
      } else {
        const def = getDefaultView(user);
        setView(def);
        if (window.location.hash !== `#/${def}`) {
          window.history.replaceState(null, '', `#/${def}`);
        }
      }
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [user]);

  useEffect(() => {
    let mounted = true;
    const loadSessions = async () => {
      const isAdmin = user.roles.includes('ADMIN');
      if (!isAdmin && !user.branchCode) {
        if (mounted) setSessions([]);
        return;
      }
      try {
        const data = await fetchSessionsApi(sessionListBranch(user, allBranches));
        if (mounted) {
          setSessions((prev) => {
            return data.map((serverS) => {
              const local = prev.find((p) => p.reference === serverS.reference);
              const merged: MockSession = {
                ...serverS,
              };

              if (local) {
                merged.recommendationsReviewed =
                  local.recommendationsReviewed ??
                  serverS.recommendationsReviewed;
                merged.recommendationRecords =
                  local.recommendationRecords ?? serverS.recommendationRecords;
                merged.currentAppleDevices =
                  local.currentAppleDevices ?? serverS.currentAppleDevices;

                if (!local.confirmed && !local.outcome) {
                  merged.phone = local.phone || serverS.phone;
                  merged.selection =
                    local.selection &&
                    (local.selection.items.length > 0 ||
                      Object.keys(local.selection.accessories).length > 0)
                      ? {
                          ...serverS.selection,
                          ...local.selection,
                          accessories: {
                            ...serverS.selection.accessories,
                            ...local.selection.accessories,
                          },
                        }
                      : serverS.selection;
                }
              }
              return merged;
            });
          });
        }
      } catch {
        // Fallback or ignore network error during polling
      }
    };

    // SES-60: refresh the moment the server says something changed; the poll is a safety net (4 s while the line is down,
    // 15 s while it is up). A change that arrives during a load asks for one more load right after it, never a pile of them.
    let loading = false;
    let again = false;
    const refresh = async () => {
      if (loading) {
        again = true;
        return;
      }
      loading = true;
      try {
        await loadSessions();
      } finally {
        loading = false;
      }
      if (again && mounted) {
        again = false;
        void refresh();
      }
    };
    let timer: ReturnType<typeof setInterval>;
    const poll = (open: boolean) => {
      clearInterval(timer);
      timer = setInterval(refresh, open ? 15000 : 4000);
    };
    poll(false);
    const closeStream = openChangeStream(refresh, poll);
    void refresh();
    return () => {
      mounted = false;
      clearInterval(timer);
      closeStream();
    };
  }, [user.branchCode, user.roles, allBranches]);

  // Permission checks
  const canAccessStaff = user.roles.includes('STAFF');
  const canAccessStock = user.roles.includes('STOCK');
  const canAccessAdmin =
    user.roles.includes('ADMIN') || user.roles.includes('MANAGER');
  const canAccessProducts =
    user.roles.includes('ADMIN') || user.roles.includes('MANAGER');

  // Queue counts for badges
  const currentBranchCode = user.branchCode ?? '';
  const branchSessions = sessions.filter((s) =>
    inBranchScope(s, allBranches, currentBranchCode),
  );

  const stockPendingCount = branchSessions.filter(
    (s) =>
      !s.outcome &&
      !s.stockPendingReview &&
      isToday(s.timestamps.customer_walk_in_at) &&
      ['STOCK_REQUESTED', 'SEARCHING'].includes(s.state),
  ).length;

  // D141, D144 & D198: Count of pending customer surveys for today in this branch
  const pendingSurveysCount = useMemo(() => {
    return branchSessions.filter((s) => {
      if (!isToday(s.timestamps.customer_walk_in_at)) return false;
      const isCancelled =
        s.outcome === 'CUSTOMER_CANCELLED' ||
        Boolean(s.timestamps.cancelled_at);
      const isBought =
        s.confirmed ||
        Boolean(s.timestamps.product_selection_confirmed_at) ||
        s.state === 'COMPLETED';
      if (!isCancelled && !isBought) return false;

      const status = getSurveyCompletionStatus(s);
      return !status.allDone;
    }).length;
  }, [branchSessions]);

  const isManagerOrAdmin =
    user.roles.includes('MANAGER') || user.roles.includes('ADMIN');
  const managerAlertSessions = useMemo(() => {
    if (!isManagerOrAdmin) return [];
    return branchSessions.filter(
      (s) =>
        !dismissedAlertRefs.includes(s.reference) &&
        !s.stockPendingReview?.acknowledgedAt &&
        (Boolean(s.stockPendingReview) ||
          (s.outcome === 'OUT_OF_STOCK' &&
            isToday(s.timestamps.customer_walk_in_at))),
    );
  }, [isManagerOrAdmin, branchSessions, dismissedAlertRefs]);

  // F12: cancels after the stock request that stock has not acknowledged yet, on every page for stock users, with a beep
  // when a new one arrives. The notice itself is stored on the server, so every device shows it until stock acknowledges.
  const stockNotices = useMemo(
    () => (canAccessStock ? branchSessions.filter(needsStockAck) : []),
    [canAccessStock, branchSessions],
  );
  const seenStockNotices = useRef(0);
  useEffect(() => {
    if (stockNotices.length > seenStockNotices.current) playAlertBeep();
    seenStockNotices.current = stockNotices.length;
  }, [stockNotices.length]);

  // D78: alert sound when an item change notice arrives for stock
  const itemChangeNotices = useMemo(
    () =>
      canAccessStock
        ? branchSessions.filter((s) => Boolean(itemChangeNotice(s)))
        : [],
    [canAccessStock, branchSessions],
  );
  const seenItemChanges = useRef(0);
  useEffect(() => {
    if (itemChangeNotices.length > seenItemChanges.current) playAlertBeep();
    seenItemChanges.current = itemChangeNotices.length;
  }, [itemChangeNotices.length]);

  const handleDismissAlerts = () => {
    const targets = [...managerAlertSessions];
    const currentRefs = targets.map((s) => s.reference);
    setDismissedAlertRefs((prev) =>
      Array.from(new Set([...prev, ...currentRefs])),
    );

    for (const s of targets) {
      if (s.id) {
        acknowledgeManagerAlertApi(s.id)
          .then((updated) => {
            handleUpdateSession(updated);
          })
          .catch(() => {
            // Keep dismissed in local state
          });
      }
    }
  };

  const handleUpdateSession = (updated: MockSession) => {
    setSessions((prev) =>
      prev.map((s) => (s.reference === updated.reference ? updated : s)),
    );
  };

  const handleAddSession = (newSession: MockSession) => {
    setSessions((prev) => [newSession, ...prev]);
  };

  const handleSelectView = (newView: AppView) => {
    if (window.location.hash !== `#/${newView}`) {
      window.location.hash = `#/${newView}`;
    } else {
      setView(newView);
    }
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="app-shell">
      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div
          className="mobile-drawer-overlay"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isMobileMenuOpen ? 'sidebar-open' : ''} ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}
      >
        <div className="sidebar-header-row">
          <a
            className="brand"
            href={`#/${getDefaultView(user)}`}
            onClick={(e) => {
              e.preventDefault();
              handleSelectView(getDefaultView(user));
            }}
            title="Service Efficiency"
          >
            <img
              src="/Uficon-ses-logo.png"
              alt="Service Efficiency"
              className="brand-logo"
              width={36}
              height={36}
            />
            <span className="brand-text">
              Service
              <br />
              <strong>Efficiency</strong>
            </span>
          </a>
          <button
            type="button"
            className="sidebar-toggle-btn only-desktop"
            onClick={toggleSidebar}
            aria-label={isSidebarCollapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
            title={isSidebarCollapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>
          <button
            className="sidebar-close-btn"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <p className="nav-label"></p>
        <nav>
          {canAccessStaff && (
            <button
              className={view === 'staff' ? 'nav-active' : ''}
              onClick={() => handleSelectView('staff')}
              title="หน้าร้าน(Staff Service)"
            >
              <UserIcon size={18} /> <span>หน้าร้าน</span>
            </button>
          )}

          {canAccessStock && (
            <button
              className={view === 'stock' ? 'nav-active' : ''}
              onClick={() => handleSelectView('stock')}
              title="คลังสินค้า"
            >
              <Package size={18} /> <span>คลังสินค้า</span>
              {stockPendingCount > 0 && (
                <span className="nav-counter">{stockPendingCount}</span>
              )}
            </button>
          )}

          <button
            className={view === 'stockcheck' ? 'nav-active' : ''}
            onClick={() => handleSelectView('stockcheck')}
            title="ตรวจราคา/สต็อก"
          >
            <ScanBarcode size={18} /> <span>ตรวจราคา/สต็อก</span>
          </button>

          {(canAccessStaff || canAccessAdmin) && (
            <button
              className={view === 'preinterest' ? 'nav-active' : ''}
              onClick={() => handleSelectView('preinterest')}
              title="ลูกค้ารอสินค้า"
            >
              <UserCheck size={18} /> <span>ลูกค้ารอสินค้า</span>
            </button>
          )}

          {canAccessStaff && (
            <button
              className={view === 'surveys' ? 'nav-active' : ''}
              onClick={() => handleSelectView('surveys')}
              title="แบบสำรวจ"
            >
              <ClipboardCheck size={18} /> <span>แบบสำรวจ</span>
              {pendingSurveysCount > 0 && (
                <span className="nav-counter">{pendingSurveysCount}</span>
              )}
            </button>
          )}

          <button
            className={view === 'logs' ? 'nav-active' : ''}
            onClick={() => handleSelectView('logs')}
            title="ประวัติการทำรายการ"
          >
            <ClipboardList size={18} /> <span>ประวัติการทำรายการ</span>
          </button>

          {canAccessAdmin && (
            <button
              className={view === 'dashboard' ? 'nav-active' : ''}
              onClick={() => handleSelectView('dashboard')}
              title="Dashboard การใช้งาน SES"
            >
              <BarChart3 size={18} /> <span>Dashboard</span>
            </button>
          )}

          {canAccessProducts && (
            <div>
              <button
                className={view === 'products' ? 'nav-active' : ''}
                onClick={() => handleSelectView('products')}
                title="จัดการสินค้า"
              >
                <ShoppingBag size={18} /> <span>จัดการสินค้า</span>
              </button>

              {view === 'products' && (
                <div className="nav-submenu">
                  <button
                    type="button"
                    className={`nav-subitem ${productSubView === 'MAIN' ? 'nav-subitem-active' : ''}`}
                    onClick={() => {
                      setProductSubView('MAIN');
                      setIsMobileMenuOpen(false);
                    }}
                    title="รายการสินค้า"
                  >
                    <ShoppingBag size={14} /> <span>รายการสินค้า</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${productSubView === 'STOCK' ? 'nav-subitem-active' : ''}`}
                    onClick={() => {
                      setProductSubView('STOCK');
                      setIsMobileMenuOpen(false);
                    }}
                    title="Stock สินค้า"
                  >
                    <Package size={14} /> <span>Stock สินค้า</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {canAccessAdmin && (
            <div>
              <button
                className={view === 'admin' ? 'nav-active' : ''}
                onClick={() => handleSelectView('admin')}
                title="จัดการระบบ"
              >
                <ShieldCheck size={18} /> <span>จัดการระบบ</span>
              </button>

              {view === 'admin' && (
                <div className="nav-submenu">
                  <button
                    type="button"
                    className={`nav-subitem ${adminSubView === 'users' ? 'nav-subitem-active' : ''}`}
                    onClick={() => {
                      setAdminSubView('users');
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    <Users size={14} /> <span>จัดการผู้ใช้</span>
                  </button>

                  {user.roles.includes('ADMIN') && (
                    <>
                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'branches' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('branches');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Building2 size={14} /> <span>จัดการสาขา</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'audit' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('audit');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Activity size={14} /> <span>ประวัติ</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'erp' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('erp');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <RefreshCw size={14} /> <span>ซิงก์ ERP</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'queue' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('queue');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Ticket size={14} /> <span>ประเภทลูกค้า / คิว</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'payments' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('payments');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Wallet size={14} /> <span>ช่องทางชำระเงิน</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'categories' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('categories');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Layers size={14} /> <span>หมวดหมู่สินค้า</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'colors' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('colors');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Palette size={14} /> <span>จัดการสีสินค้า</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'otp' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('otp');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <MessageSquare size={14} />{' '}
                        <span>เข้าสู่ระบบด้วย OTP</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'fmp' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('fmp');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Send size={14} /> <span>ส่งไป FileMaker</span>
                      </button>

                      <button
                        type="button"
                        className={`nav-subitem ${adminSubView === 'surveys' ? 'nav-subitem-active' : ''}`}
                        onClick={() => {
                          setAdminSubView('surveys');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <ClipboardList size={14} /> <span>จัดการแบบสำรวจ</span>
                      </button>

                      <a
                        className="nav-subitem"
                        href="/api/docs"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <BookOpen size={14} /> <span>เอกสาร API</span>
                      </a>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          <div
            className="sidebar-user-card"
            title={`${user.name || user.staffId} (${user.roles.join(' · ')})`}
          >
            <span className="avatar">{user.staffId}</span>
            <div className="sidebar-user-details">
              <strong>{user.name || user.staffId}</strong>
              <small>{user.roles.join(' · ')}</small>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={onLogout}
            title="ออกจากระบบ"
            aria-label="ออกจากระบบ"
          >
            <LogOut size={16} />
            <span>ออกจากระบบ</span>
          </button>
          <div className="sidebar-version-tag">v{APP_VERSION.replace(/^v/, '')}</div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="hamburger-btn"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            {canAccessStaff && canAccessStock && (
              // a phone switches between the floor and the stock room in one tap (every ERP account has both, D106)
              <div
                className="mobile-view-switch only-mobile"
                role="tablist"
                aria-label="สลับหน้า"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'staff'}
                  className={view === 'staff' ? 'active' : ''}
                  onClick={() => handleSelectView('staff')}
                >
                  <UserIcon size={15} /> หน้าร้าน
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'stock'}
                  className={view === 'stock' ? 'active' : ''}
                  onClick={() => handleSelectView('stock')}
                >
                  <Package size={15} /> คลัง
                  {stockPendingCount > 0 && (
                    <span className="nav-counter">{stockPendingCount}</span>
                  )}
                </button>
              </div>
            )}
            <span className="branch-tag">
              <Building2 size={15} />
              <span>{allBranches ? 'ทุกสาขา' : user.branch}</span>
            </span>
            {canSwitchBranchScope(user) && (
              <label className="branch-scope-switch">
                <input
                  type="checkbox"
                  checked={viewAllBranches}
                  onChange={(e) => setViewAllBranches(e.target.checked)}
                />
                <span>ดูทุกสาขา</span>
              </label>
            )}
          </div>

          <div className="user">
            <span className="avatar">{user.staffId}</span>
            <div className="user-details">
              <strong>{user.name || user.staffId}</strong>
              <small>{user.roles.join(' · ')}</small>
            </div>
          </div>
        </header>

        {isManagerOrAdmin && managerAlertSessions.length > 0 && (
          <div
            className="manager-alert-banner"
            style={{
              background: '#fef2f2',
              borderBottom: '1px solid #fecaca',
              padding: '10px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                color: '#991b1b',
                fontSize: '13px',
                flex: '1 1 auto',
                minWidth: '280px',
              }}
            >
              <AlertTriangle
                size={18}
                color="#dc2626"
                style={{ marginTop: '2px', flexShrink: 0 }}
              />
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
              >
                <div className="manager-alert-text">
                  <strong>แจ้งเตือน :</strong> มี{' '}
                  <strong>{managerAlertSessions.length}</strong>{' '}
                  รายการที่คลังรายงานสินค้าไม่พบ / สินค้าหมดสต็อก
                  เพื่อตรวจสอบสินค้าสูญหายหรือวางผิดที่:
                </div>
                <div
                  className="manager-alert-items"
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}
                >
                  {managerAlertSessions.map((s) => {
                    const missingText = getSessionMissingDescription(s);
                    const note = s.stockPendingReview?.stockNote;
                    return (
                      <span
                        key={s.reference}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          background: '#fee2e2',
                          border: '1px solid #fca5a5',
                          borderRadius: '6px',
                          padding: '3px 8px',
                          fontSize: '12px',
                          color: '#7f1d1d',
                          lineHeight: 1.4,
                        }}
                      >
                        <strong>คิว {s.queue}:</strong>
                        <span>{missingText}</span>
                        {note && (
                          <span
                            style={{
                              color: '#991b1b',
                              fontStyle: 'italic',
                              fontSize: '11px',
                            }}
                          >
                            ({note})
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                className="text-button"
                style={{
                  background: '#fee2e2',
                  color: '#991b1b',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  border: '1px solid #fca5a5',
                  cursor: 'pointer',
                }}
                onClick={() => handleSelectView('products')}
              >
                ตรวจสอบ Stock สินค้า →
              </button>
              <button
                type="button"
                className="text-button"
                style={{
                  background: '#ffffff',
                  color: '#991b1b',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  border: '1px solid #fca5a5',
                  cursor: 'pointer',
                }}
                onClick={() => handleSelectView('logs')}
              >
                ดูประวัติรายการ →
              </button>
              <button
                type="button"
                className="text-button"
                style={{
                  background: 'transparent',
                  color: '#991b1b',
                  padding: '4px',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={handleDismissAlerts}
                title="ปิดการแจ้งเตือนนี้"
                aria-label="Close manager notification"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        {stockNotices.length > 0 && view !== 'stock' && (
          <div className="stock-cancel-banner" role="alert">
            <span>
              <AlertTriangle size={18} />{' '}
              <strong>
                มี {stockNotices.length} คิวที่ถูกยกเลิก — Stock ต้องดำเนินการ:
              </strong>{' '}
              {stockNotices
                .slice(0, 6)
                .map(
                  (s) =>
                    `คิว ${s.queue}${goodsToReturn(s) ? ' (คืนสินค้าเข้าชั้น)' : ' (หยุดค้นหา)'}`,
                )
                .join(', ')}
              {stockNotices.length > 6 ? ' …' : ''}
            </span>
            <Button size="sm" onClick={() => handleSelectView('stock')}>
              ไปที่คลังสินค้า →
            </Button>
          </div>
        )}

        <main id="main">
          {view === 'staff' && canAccessStaff && (
            <StaffWorkspace
              user={user}
              sessions={sessions}
              allBranches={allBranches}
              onAddSession={handleAddSession}
              onUpdateSession={handleUpdateSession}
            />
          )}

          {view === 'stock' && canAccessStock && (
            <StockWorkspace
              user={user}
              sessions={sessions}
              allBranches={allBranches}
              onUpdateSession={handleUpdateSession}
            />
          )}

          {view === 'surveys' && canAccessStaff && (
            <SurveyWorkspace
              user={user}
              sessions={sessions}
              onUpdateSession={handleUpdateSession}
            />
          )}

          {view === 'products' && canAccessProducts && (
            <ProductWorkspace
              user={user}
              subView={productSubView}
              onSubViewChange={setProductSubView}
            />
          )}

          {view === 'logs' && (
            <SessionLogsWorkspace
              user={user}
              sessions={sessions}
              allBranches={allBranches}
              onUpdateSession={handleUpdateSession}
            />
          )}

          {view === 'dashboard' && canAccessAdmin && <CoverageDashboard user={user} />}

          {view === 'stockcheck' && <StockCheckPage />}

          {view === 'preinterest' && (canAccessStaff || canAccessAdmin) && <PreInterestPage />}

          {view === 'admin' && canAccessAdmin && (
            <AdminHub
              user={account}
              onAccountChange={onAccountChange}
              subView={adminSubView}
              onSubViewChange={setAdminSubView}
            />
          )}

          {/* <details className="preview-controls">
            <summary style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Layers size={15} />
              <span>เครื่องมือทดสอบ UI states</span>
            </summary>
            <p className="fine">ไม่เปลี่ยน workflow หรือข้อมูล Session</p>
            <div className="actions">
              <Button variant="secondary" onClick={() => setNotice('loading')}>
                Loading
              </Button>
              <Button variant="secondary" onClick={() => setNotice('error')}>
                Error
              </Button>
              <Button variant="secondary" onClick={() => setNotice('')}>
                ล้างตัวอย่าง
              </Button>
            </div>
            {notice === 'loading' && (
              <Notice>
                <span className="spinner" /> กำลังโหลดข้อมูลจำลอง…
              </Notice>
            )}
            {notice === 'error' && (
              <Notice error>
                ตัวอย่าง: โหลดข้อมูลไม่สำเร็จ{' '}
                <Button variant="secondary" onClick={() => setNotice('')}>
                  ลองอีกครั้ง
                </Button>
              </Notice>
            )}
          </details> */}
        </main>
      </div>
    </div>
  );
}
