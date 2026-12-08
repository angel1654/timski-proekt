import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Flame,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getInitials, getTeamAvatarClass } from '../lib/formatters';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    toast.info('Logged out — see you on the pitch!');
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `comic-btn inline-flex items-center gap-2 px-3.5 py-2 text-sm ${
      isActive ? 'bg-[#FFD43B] text-slate-900' : 'bg-white text-slate-900 hover:bg-[#FFF8DC]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-slate-900 bg-[#FFFBF0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="group inline-flex items-center gap-2.5"
          onClick={() => setMenuOpen(false)}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-[3px] border-slate-900 bg-[#FFD43B] shadow-[3px_3px_0px_0px_#0f172a] transition-transform group-hover:-rotate-6">
            <Trophy className="h-6 w-6 stroke-[2.5] text-slate-900" />
          </div>
          <div className="leading-none">
            <span className="font-display block text-xl font-bold tracking-tight text-slate-900">
              Tourney<span className="text-[#FF4D6D]">Pop!</span>
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
              Live Match Center
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-2.5 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            <Flame className="h-4 w-4 stroke-[2.5] text-[#FF4D6D]" />
            Match Center
          </NavLink>
          <Link
            to="/#public-leagues"
            className="comic-btn inline-flex items-center gap-2 bg-white px-3.5 py-2 text-sm text-slate-900 hover:bg-[#E0F2FE]"
          >
            <Trophy className="h-4 w-4 stroke-[2.5] text-[#0284C7]" />
            Public Leagues
          </Link>
          {isAuthenticated && (
            <NavLink to="/dashboard" className={navLinkClass}>
              <LayoutDashboard className="h-4 w-4 stroke-[2.5] text-[#16A34A]" />
              Dashboard
            </NavLink>
          )}
        </nav>

        {/* Desktop auth area */}
        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated && user ? (
            <>
              <Link
                to="/dashboard"
                className="comic-pill inline-flex items-center gap-2 bg-white py-1 pl-1.5 pr-3.5 text-sm text-slate-900 hover:bg-[#F3E8FF]"
              >
                <span
                  className={`font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-900 text-xs font-bold ${getTeamAvatarClass(
                    user.username
                  )}`}
                >
                  {getInitials(user.username)}
                </span>
                <span>{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="comic-btn inline-flex items-center gap-1.5 bg-[#FFE4E6] px-3.5 py-2 text-sm text-slate-900 hover:bg-[#FF4D6D] hover:text-white"
              >
                <LogOut className="h-4 w-4 stroke-[2.5]" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="comic-btn inline-flex items-center gap-1.5 bg-white px-4 py-2 text-sm text-slate-900"
              >
                <LogIn className="h-4 w-4 stroke-[2.5]" />
                Login
              </Link>
              <Link
                to="/register"
                className="comic-btn inline-flex items-center gap-1.5 bg-[#22C55E] px-4 py-2 text-sm text-slate-900"
              >
                <UserPlus className="h-4 w-4 stroke-[2.5]" />
                Register
              </Link>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="comic-btn flex h-10 w-10 items-center justify-center bg-[#FFD43B] md:hidden"
          aria-label="Toggle navigation menu"
        >
          {menuOpen ? <X className="h-5 w-5 stroke-[2.5]" /> : <Menu className="h-5 w-5 stroke-[2.5]" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="border-t-[3px] border-slate-900 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2.5">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <Flame className="h-4 w-4 stroke-[2.5] text-[#FF4D6D]" />
              Match Center
            </NavLink>
            <Link
              to="/#public-leagues"
              className="comic-btn inline-flex items-center gap-2 bg-white px-3.5 py-2 text-sm text-slate-900"
              onClick={() => setMenuOpen(false)}
            >
              <Trophy className="h-4 w-4 stroke-[2.5] text-[#0284C7]" />
              Public Leagues
            </Link>
            {isAuthenticated && user ? (
              <>
                <NavLink
                  to="/dashboard"
                  className={navLinkClass}
                  onClick={() => setMenuOpen(false)}
                >
                  <LayoutDashboard className="h-4 w-4 stroke-[2.5] text-[#16A34A]" />
                  Dashboard ({user.username})
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#FF4D6D] px-4 py-2 text-sm text-white"
                >
                  <LogOut className="h-4 w-4 stroke-[2.5]" />
                  Logout
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Link
                  to="/login"
                  className="comic-btn inline-flex items-center justify-center gap-1.5 bg-white px-4 py-2 text-sm text-slate-900"
                  onClick={() => setMenuOpen(false)}
                >
                  <LogIn className="h-4 w-4 stroke-[2.5]" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#22C55E] px-4 py-2 text-sm text-slate-900"
                  onClick={() => setMenuOpen(false)}
                >
                  <UserPlus className="h-4 w-4 stroke-[2.5]" />
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
