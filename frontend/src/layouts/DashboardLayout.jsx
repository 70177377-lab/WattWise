import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Calculator,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import LogReadingModal from '../components/LogReadingModal';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/analytics', label: 'Energy Analytics', icon: Activity },
  { to: '/detective', label: 'AI Energy Detective', icon: Search },
  { to: '/planner', label: 'Smart Saving Planner', icon: CalendarCheck2 },
  { to: '/simulator', label: 'Future Bill Simulator', icon: TrendingUp },
  { to: '/appliance-health', label: 'Appliance Health', icon: ShieldCheck },
  { to: '/coach', label: 'AI Energy Coach', icon: MessageSquareHeart },
  { to: '/calculator', label: 'Bill Calculator', icon: Calculator },
  { to: '/assistant', label: 'AI Energy Assistant', icon: Bot },
  { to: '/appliances', label: 'Appliance Monitoring', icon: Cpu },
  { to: '/recommendations', label: 'Saving Recommendations', icon: Lightbulb },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/profile', label: 'User Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function DashboardLayout() {
  const { user, settings, toggleTheme, unreadCount, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const currentNav = NAV_ITEMS.find((n) => location.pathname.startsWith(n.to));
  const pageTitle = currentNav?.label || 'WattWise';

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleReadingSaved = () => {
    window.dispatchEvent(new Event('wattwise-data-updated'));
  };

  return (
    <div className="flex min-h-screen bg-[#F5F0E3] text-[#182E2B] dark:bg-navy-950 dark:text-[#F4EFE0]">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0C1917]/70 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#DFD4B7] bg-[#FFFDF7] transition-all duration-300 dark:border-[#355E58]/50 dark:bg-navy-900 lg:static ${
          collapsed ? 'w-20' : 'w-68'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        style={!collapsed ? { width: '17rem' } : undefined}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#DFD4B7] px-4 dark:border-[#355E58]/50">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#B89D47] to-[#355E58] text-[#FFFDF7] shadow-glow">
              <Zap className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <span className="font-display block text-lg font-bold tracking-tight text-[#182E2B] dark:text-[#F4EFE0]">
                  Watt<span className="text-[#B89D47] dark:text-[#CFB97E]">Wise</span>
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#355E58] dark:text-[#8ABBB2]">
                  Smart Energy AI
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800 dark:hover:text-white lg:block"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>

          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isNotif = item.to === '/notifications';
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500/15 to-teal-500/5 text-emerald-600 shadow-xs ring-1 ring-emerald-500/30 dark:text-emerald-400'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800/80 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!collapsed && isNotif && unreadCount > 0 && (
                  <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="border-t border-[#DFD4B7] p-3 dark:border-[#355E58]/50">
          {!collapsed && (
            <div className="mb-2.5 flex items-center gap-3 rounded-xl bg-[#EFE6CC]/70 p-2.5 dark:bg-navy-850">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-bold text-emerald-500">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {user?.full_name}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {user?.email}
                </p>
              </div>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/10"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#DFD4B7] bg-[#FFFDF7]/90 px-4 backdrop-blur-md dark:border-[#355E58]/50 dark:bg-navy-900/90 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-[#182E2B] dark:text-[#F4EFE0] sm:text-xl">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setLogModalOpen(true)}
              className="saas-btn-primary hidden px-3.5 py-2 text-xs sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Reading
            </button>

            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD4B7] bg-[#F5F0E3] text-[#355E58] transition hover:border-[#B89D47] hover:text-[#B89D47] dark:border-[#355E58]/60 dark:bg-navy-850 dark:text-[#CFB97E]"
              aria-label="Toggle color theme"
              title={`Switch to ${settings.theme === 'dark' ? 'Light' : 'Dark'} mode`}
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NavLink
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD4B7] bg-[#F5F0E3] text-[#355E58] transition hover:border-[#B89D47] hover:text-[#B89D47] dark:border-[#355E58]/60 dark:bg-navy-850 dark:text-[#CFB97E]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-slate-950">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-xs font-bold text-emerald-500 ring-1 ring-emerald-500/30"
              title={user?.full_name}
            >
              {initials}
            </NavLink>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-7">
          <Outlet context={{ openLogModal: () => setLogModalOpen(true) }} />
        </main>
      </div>

      <LogReadingModal
        isOpen={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        onSaved={handleReadingSaved}
      />
    </div>
  );
}
