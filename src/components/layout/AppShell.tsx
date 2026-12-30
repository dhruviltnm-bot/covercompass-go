import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Dialog } from "radix-ui";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  BarChart3,
  FileBarChart,
  SlidersHorizontal,
  Building2,
  Landmark,
  ChevronDown,
  FileCheck2,
  FolderOpen,
  Gauge,
  GitCompareArrows,
  Inbox,
  LayoutDashboard,
  Mail,
  Send,
  Menu as MenuIcon,
  Plus,
  Presentation,
  Radar,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Umbrella,
  UserLock,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { isInsideSubmission, lastSubmissionList, rememberSubmissionList } from "@/lib/lastSubmissionList";
import { FACT_FINDER_CHECKER_PATH } from "@/features/fact-finder-checker/comparisonModel";
import { IconButton } from "@/components/Button";
import { Menu } from "@/components/Overlay";
import { COVER_PATH } from "@/features/cover-adequacy/coverModel";
import { PRESENTATION_PATH } from "@/features/presentation-builder/presentationModel";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { usePlacements } from "@/features/quote-comparison/usePlacements";
import { QUOTE_COMPARISON_PATH } from "@/features/quote-comparison/placementModel";
import { FACT_FINDER_PATH, FEATURE_NAME } from "@/features/fact-finder-autofill/factFinderModel";
import { resetDemo } from "@/api/endpoints/demo";
import { useToast } from "@/components/toastContext";
import { cn } from "@/lib/cn";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useReturnFocus } from "@/lib/useReturnFocus";
import { Alert } from "@/components/Alert";
import { useMyAccess } from "@/auth/useAccess";
import { AREA_LABEL, areaForScreen, canEdit, canView, type AccessArea } from "@/lib/access";
import {
  ADMIN_ACCOUNTS_PATH,
  ADMIN_OVERVIEW_PATH,
  ADMIN_REPORTS_PATH,
  ADMIN_SETTINGS_PATH,
  ADMIN_UNDERWRITER_ACCOUNTS_PATH,
} from "@/features/admin/adminModel";
import { useMyProfile } from "@/features/profile/useProfile";
import { ChangePasswordModal } from "@/features/profile/ChangePasswordModal";

/**
 * Shared shell for every signed-in screen (2026-11-10, from the project owner's Cover Compass
 * dashboard design): a white 256px sidebar from `lg` (a slide-over drawer below that) with the
 * "Workspace" and "People & Access" groups, the active item as a dark pill, and the signed-in broker
 * at the foot; a 64px white header with client search, an optional page toolbar (the dashboard's
 * date range), the bell and "+ Quote Comparison".
 *
 * Insurer Matching, Attack and Market Intelligence, Manage Brokers and Teams & Permissions were
 * greyed out until 2026-11-13, when they were rebuilt from the original Cover Compass on the mock API.
 * `comingSoon` still greys out any future item with no screen.
 */
/** Full width up to 1920px, like the haulage platform (project owner, 2026-11-11): the side gutter is the only margin. */
export const PAGE_CONTAINER = "mx-auto w-full max-w-[1920px]";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Extra paths that also light this item up. */
  match?: string[];
  /** Lit on this exact path only. */
  exact?: boolean;
  comingSoon?: boolean;
  badge?: number;
  /** Shown only to someone who can view this area (2026-11-17). */
  area?: AccessArea;
  /** Shown only to the account owner (of a brokerage or an underwriter organisation). */
  ownerOnly?: boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

function navItemClass(active: boolean) {
  return cn(
    "flex min-h-9 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors",
    active
      ? "bg-slate-900 font-semibold text-white shadow-sm"
      : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
  );
}

function isActive(item: NavItem, pathname: string): boolean {
  if (item.exact)
    return pathname === item.to || (item.match ?? []).some((p) => pathname.startsWith(p));
  return pathname.startsWith(item.to) || (item.match ?? []).some((p) => pathname.startsWith(p));
}

function SidebarNav({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1 p-3">
      {groups.map((group, index) => (
        <div key={group.heading} className="flex flex-col gap-1">
          <p
            className={cn(
              "px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400",
              index === 0 ? "pt-3" : "pt-5",
            )}
          >
            {group.heading}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon;
            if (item.comingSoon) {
              return (
                <span
                  key={item.label}
                  aria-disabled="true"
                  title="Coming soon"
                  className={cn(
                    navItemClass(false),
                    "cursor-default text-slate-400 hover:bg-transparent hover:text-slate-400",
                  )}
                >
                  <Icon className="size-[18px] text-slate-300" strokeWidth={1.75} aria-hidden />
                  {/* The full label stays on its row; "Soon" sits as a small green tag above its end. */}
                  <span className="relative min-w-0 flex-1 pt-1.5">
                    <span className="block whitespace-nowrap">{item.label}</span>
                    <span className="absolute -top-1 left-0 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 text-[9px] font-semibold uppercase leading-[14px] tracking-wide text-emerald-700">
                      Soon
                    </span>
                  </span>
                </span>
              );
            }
            const active = isActive(item, pathname);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={navItemClass(active)}
              >
                <Icon
                  className={cn("size-[18px]", active ? "text-white" : "text-slate-400")}
                  strokeWidth={1.75}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-xs font-medium",
                      active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function initials(name: string): string {
  return (
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

/**
 * The signed-in person, named from their profile (2026-11-17), with what they are and their
 * organisation; the chevron opens My profile, Change password, "View as" (broker or placement desk;
 * brokerages only, since an underwriter organisation is always on the desk), Reset demo data
 * (platform admin and account owners only, since it resets every organisation) and Log out.
 */
function AccountFooter({
  onReset,
  onLogout,
  onSwitchView,
}: {
  onReset: () => void;
  onLogout: () => void;
  onSwitchView: (view: "broker" | "desk") => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const me = useMyAccess().data;
  const isAdmin = Boolean(user?.roles.includes("super_admin"));
  const isDesk = Boolean(user?.roles.includes("underwriter"));
  const profile = useMyProfile(Boolean(user) && !isAdmin);
  const [changingPassword, setChangingPassword] = useState(false);
  if (!user) return null;
  const name = profile.data?.full_name || user.full_name || user.email;
  const underwriterFirm = me?.firm_type === "underwriter";
  const owner = me?.kind === "account_owner";
  const kind = isAdmin
    ? "Platform admin"
    : underwriterFirm
      ? owner
        ? "Underwriter Account Owner"
        : "Underwriter"
      : isDesk
        ? "Placement Desk"
        : owner
          ? "Account owner"
          : me
            ? "Standard"
            : "";
  const title = [kind, me?.firm_name].filter(Boolean).join(" · ") || profile.data?.job_title || "";
  return (
    <>
      {me?.firm_logo && (
        <div className="mb-2 flex h-12 items-center px-2">
          <img
            src={me.firm_logo}
            alt={me.firm_name ? `${me.firm_name} logo` : "Organisation logo"}
            className="max-h-full max-w-[180px] object-contain"
          />
        </div>
      )}
      <Menu
        align="start"
        trigger={
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-slate-50"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-white">
              {initials(name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-slate-800">{name}</span>
              <span className="block truncate text-[11px] text-slate-400">{title}</span>
            </span>
            <ChevronDown className="size-[18px] text-slate-400" aria-hidden />
          </button>
        }
        items={[
          ...(isAdmin ? [] : [{ key: "profile", label: "My profile", onSelect: () => navigate("/profile") }]),
          ...(isAdmin || underwriterFirm || !me
            ? []
            : [
                {
                  key: "view",
                  label: isDesk ? "View as broker" : "View Underwriter Desk",
                  onSelect: () => onSwitchView(isDesk ? "broker" : "desk"),
                },
                // The client's own view (2026-11-17, project owner): shown, but goes nowhere until
                // the Client Desk is built.
                {
                  key: "client-desk",
                  label: "View Client Desk (coming soon)",
                  disabled: true,
                  onSelect: () => undefined,
                },
              ]),
          { key: "password", label: "Change password", onSelect: () => setChangingPassword(true) },
          ...(isAdmin || me?.kind === "account_owner"
            ? [{ key: "reset", label: "Reset demo data", onSelect: onReset }]
            : []),
          { key: "logout", label: "Log out", destructive: true, onSelect: onLogout },
        ]}
      />
      <ChangePasswordModal open={changingPassword} onClose={() => setChangingPassword(false)} />
    </>
  );
}

function HeaderSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = value.trim();
    navigate(query ? `/submissions-quotes?q=${encodeURIComponent(query)}` : "/submissions-quotes");
  };
  return (
    <form role="search" onSubmit={submit} className="relative w-full max-w-80">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-slate-400"
        aria-hidden
      />
      <label className="sr-only" htmlFor="header-search">
        Search clients, slips, policies
      </label>
      <input
        id="header-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search clients, slips, policies…"
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 transition-all focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-400"
      />
    </form>
  );
}

export function AppShell({
  children,
  toolbar,
}: {
  children: ReactNode;
  title?: string;
  toolbar?: ReactNode;
}) {
  const { user, logout, switchView } = useAuth();
  // "View as" (2026-11-17): the placement desk (underwriting side) has its own sidebar.
  const isDesk = Boolean(user?.roles.includes("underwriter"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const showToast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const returnFocus = useReturnFocus();
  const { pathname } = useLocation();
  // Remember which list a submission is opened from (as on the live platform). A broker's
  // `/risk-scoring` is their own risk scores, not a submissions list, so it isn't remembered.
  useEffect(() => {
    if (isDesk || pathname !== "/risk-scoring") rememberSubmissionList(pathname);
  }, [isDesk, pathname]);
  // Inside a submission, light up the list it was opened from.
  const openedFrom = isInsideSubmission(pathname) ? lastSubmissionList(!isDesk).to : null;
  const me = useMyAccess().data;
  const isAdmin = Boolean(user?.roles.includes("super_admin"));
  const access = me?.access;
  const isOwner = me?.kind === "account_owner";
  // An underwriter organisation (2026-11-18): always on the desk, with access per desk area.
  const underwriterFirm = me?.firm_type === "underwriter";
  const placements = usePlacements(canView(access, "quote_comparison"));

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const handleSwitchView = async (view: "broker" | "desk") => {
    setMenuOpen(false);
    await switchView(view);
    // Each view sees different data, so nothing cached from the other one is reused.
    queryClient.removeQueries();
    showToast(view === "desk" ? "Now viewing as the placement desk" : "Now viewing as a broker");
    navigate(view === "desk" ? "/desk" : "/dashboard");
  };

  const handleReset = async () => {
    setMenuOpen(false);
    await resetDemo();
    await queryClient.invalidateQueries();
    showToast("Demo data reset to the starting examples");
    navigate("/");
  };

  const submissionsItem: NavItem = {
    to: "/submissions",
    label: isDesk ? "Submissions" : "Placement Submissions",
    icon: isDesk ? Inbox : Send,
    exact: true,
    match: ["/submissions/new", ...(openedFrom === "/submissions" ? ["/submissions/"] : [])],
    ...(underwriterFirm ? { area: "submissions" as const } : {}),
  };
  const allowed = (item: NavItem) =>
    (!item.area || canView(access, item.area)) && (!item.ownerOnly || isOwner);
  const deskGroups: NavGroup[] = [
    {
      heading: "Placement Desk",
      items: [
        {
          to: "/desk",
          label: "Desk Dashboard",
          icon: LayoutDashboard,
          exact: true,
          match: openedFrom === "/desk" ? ["/submissions/"] : [],
        },
        // The live platform's order (2026-11-20): Risk Scoring Workspace, Fact Finder Checker, Submissions.
        {
          to: "/risk-scoring",
          label: "Risk Scoring Workspace",
          icon: Gauge,
          area: "risk_scoring",
          match: openedFrom === "/risk-scoring" ? ["/submissions/"] : [],
        },
        {
          to: FACT_FINDER_CHECKER_PATH,
          label: "Fact Finder Checker",
          icon: GitCompareArrows,
          area: "risk_scoring",
        },
        submissionsItem,
        {
          to: "/insurer-matching",
          label: "Insurer Matching",
          icon: Radar,
          area: "insurer_matching",
        },
        {
          to: "/market-intelligence",
          label: "Market Intelligence",
          icon: TrendingUp,
          area: "market_intelligence",
        },
      ],
    },
    ...(underwriterFirm
      ? [
          {
            heading: "People & Access",
            items: [
              // One list for everyone (Dev, 2026-11-18); only the account owner changes anything.
              { to: "/team-management", label: "Team and Permissions", icon: UserLock },
            ],
          },
        ]
      : []),
    {
      heading: "Setup",
      items: [{ to: "/settings", label: "Settings", icon: Settings, area: "settings" }],
    },
  ];
  const brokerGroups: NavGroup[] = user
    ? ([
        {
          heading: "Workspace",
          items: [
            { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
                {
              to: QUOTE_COMPARISON_PATH,
              label: "Quote Comparison",
              icon: ArrowLeftRight,
              area: "quote_comparison",
            },
            {
              to: PRESENTATION_PATH,
              label: "Presentation Builder",
              icon: Presentation,
              area: "presentation_builder",
            },
            // The broker's, in place of Risk Scoring (2026-11-25); the desk keeps Risk Scoring.
            {
              to: COVER_PATH,
              label: "Cover Adequacy Checker",
              icon: Umbrella,
              area: "cover_adequacy",
            },
            { to: FACT_FINDER_PATH, label: FEATURE_NAME, icon: FileCheck2, area: "fact_finder" },
            { to: "/clients", label: "Client Management", icon: Users, area: "clients" },
            {
              to: "/insurer-matching",
              label: "Insurer Matching",
              icon: Radar,
              area: "insurer_matching",
            },
            {
              to: "/attack-intelligence",
              label: "Attack Intelligence",
              icon: ShieldCheck,
              area: "attack_intelligence",
            },
            {
              to: "/market-intelligence",
              label: "Market Intelligence",
              icon: TrendingUp,
              area: "market_intelligence",
            },
            { to: "/documents", label: "Documents", icon: FolderOpen, area: "documents" },
            { to: "/emails", label: "Emails", icon: Mail, area: "emails" },
            {
              to: "/submissions-quotes",
              label: "Submissions & Quotes",
              icon: ReceiptText,
              badge: placements.data?.total,
              area: "quote_comparison",
            },
            submissionsItem,
          ],
        },
        {
          heading: "People & Access",
          items: [
            { to: "/team-management", label: "Team and Permissions", icon: UserLock },
            { to: "/settings", label: "Settings", icon: Settings, area: "settings" },
          ],
        },
      ] satisfies NavGroup[] as NavGroup[])
    : [];
  const firmGroups = (isDesk ? deskGroups : brokerGroups)
    .map((group) => ({ ...group, items: group.items.filter(allowed) }))
    .filter((group) => group.items.length > 0);
  const groups: NavGroup[] = isAdmin
    ? [
        {
          heading: "Platform",
          items: [
            { to: ADMIN_OVERVIEW_PATH, label: "Overview", icon: BarChart3 },
                { to: ADMIN_ACCOUNTS_PATH, label: "Broker Account Owners", icon: Building2 },
            {
              to: ADMIN_UNDERWRITER_ACCOUNTS_PATH,
              label: "Underwriter Account Owners",
              icon: Landmark,
            },
            { to: ADMIN_REPORTS_PATH, label: "Reports", icon: FileBarChart },
            { to: ADMIN_SETTINGS_PATH, label: "System settings", icon: SlidersHorizontal },
          ],
        },
      ]
    : firmGroups;

  // A broker or underwriter with View only for the screen's area is told so once, above the page.
  const screenArea = areaForScreen(pathname, me?.firm_type ?? "broker");
  const viewOnly = Boolean(
    screenArea &&
    (me?.kind === "broker" || me?.kind === "underwriter") &&
    canView(access, screenArea) &&
    !canEdit(access, screenArea),
  );

  const footer = user ? (
    <div className="border-t border-slate-100 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <AccountFooter
        onReset={() => void handleReset()}
        onLogout={() => void handleLogout()}
        onSwitchView={(view) => void handleSwitchView(view)}
      />
    </div>
  ) : null;

  // The header shortcut is secondary (2026-11-24): each page's own primary button stays the one
  // solid accent action on screen. Hidden where the page already shows the same action.
  const pageHasSameAction = isDesk
    ? pathname === "/desk" || pathname === "/submissions"
    : pathname === QUOTE_COMPARISON_PATH;

  const newComparisonButton = (
    <button
      type="button"
      onClick={() =>
        navigate(isDesk ? "/submissions/new-submission" : `${QUOTE_COMPARISON_PATH}/new`)
      }
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-accent-text transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2"
    >
      <Plus className="size-4" aria-hidden />
      <span>{isDesk ? "New Submission" : "Quote Comparison"}</span>
    </button>
  );

  return (
    <div className="min-h-dvh bg-bg-grouped lg:grid lg:grid-cols-[256px_1fr] print:block">
      <aside className="sticky top-0 hidden h-dvh flex-col justify-between overflow-y-auto border-r border-slate-200 bg-white lg:flex print:hidden">
        <div className="flex flex-col">
          <div className="flex h-16 items-center border-b border-slate-100 px-6">
            <NavLink to="/" aria-label="Cover Compass Go, home">
              <BrandLogo compact />
            </NavLink>
          </div>
          <SidebarNav groups={groups} />
        </div>
        {footer}
      </aside>

      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-[rgb(15_23_42/0.4)] backdrop-blur-[4px] lg:hidden" />
          <Dialog.Content
            {...returnFocus}
            className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] animate-slide-in-left flex-col justify-between overflow-y-auto bg-white shadow-float outline-none lg:hidden"
          >
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <Dialog.Description className="sr-only">Main navigation and account</Dialog.Description>
            <div>
              <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-100 px-5">
                <BrandLogo compact />
                <Dialog.Close asChild>
                  <IconButton label="Hide menu" icon={<X aria-hidden />} />
                </Dialog.Close>
              </div>
              <SidebarNav groups={groups} onNavigate={() => setMenuOpen(false)} />
            </div>
            {footer}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 md:px-6 lg:px-8 xl:px-10 print:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <IconButton
              label="Show menu"
              icon={<MenuIcon aria-hidden />}
              onClick={() => setMenuOpen(true)}
              className="lg:hidden"
            />
            <div className="hidden min-w-0 flex-1 sm:block">
              {canView(access, "quote_comparison") && <HeaderSearch />}
            </div>
            <div className="sm:hidden">
              <BrandLogo compact />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 md:gap-4">
            {toolbar && (
              <>
                <div className="hidden xl:block">{toolbar}</div>
                <div className="hidden h-4 w-px bg-slate-200 xl:block" />
              </>
            )}
            {user ? <NotificationBell /> : null}
            {(isDesk
              ? !underwriterFirm || canEdit(access, "submissions")
              : canEdit(access, "quote_comparison")) && !pageHasSameAction && (
              <span className="hidden sm:inline-flex">{newComparisonButton}</span>
            )}
          </div>
        </header>
        <main
          id="main"
          className={cn(
            PAGE_CONTAINER,
            "flex-1 px-4 py-6 md:px-6 lg:px-8 xl:px-10 md:py-8 print:p-0",
            "[--shell-head:4rem] [--shell-pt:2rem] [--shell-px:1rem] md:[--shell-px:1.5rem] lg:[--shell-px:2rem] xl:[--shell-px:2.5rem]",
          )}
        >
          {viewOnly && screenArea && (
            <Alert tone="info" className="mb-6 print:hidden" title="View only">
              You can look at {AREA_LABEL[screenArea]} but not change anything. Ask your account
              owner if you need Full access.
            </Alert>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
