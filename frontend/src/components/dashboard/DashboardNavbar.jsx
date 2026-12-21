import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { formatMonthYear, getInitials } from "../../lib/format";
import BrandMark from "../ui/BrandMark";
import {
  ChevronDownIcon,
  CloseIcon,
  CubeIcon,
  FolderIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
  SofaIcon,
} from "../ui/Icons";

function navLinkClass(active) {
  return `inline-flex items-center rounded-full px-3 py-2 font-sans text-[0.82rem] font-medium transition-colors duration-200 ${
    active
      ? "bg-espresso text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.8)]"
      : "text-taupe hover:bg-parchment/80 hover:text-charcoal"
  }`;
}

const MOBILE_LINKS = [
  { to: "/dashboard", label: "Dashboard", key: "dashboard", icon: HomeIcon },
  { to: "/dashboard#designs", label: "My Designs", key: "designs", icon: FolderIcon },
  { to: "/models", label: "My Models", key: "models", icon: SofaIcon },
  { to: "/floor-plans", label: "Floor Plans", key: "floor", icon: CubeIcon },
];

export default function DashboardNavbar() {
  const { user, logout } = useAuth();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const profileRef = useRef(null);

  const isDashboard = location.pathname === "/dashboard" && location.hash !== "#designs";
  const isMyDesigns =
    (location.pathname === "/dashboard" && location.hash === "#designs") ||
    location.pathname.startsWith("/designs/");
  const isMyModels = location.pathname === "/models";
  const isFloorPlans =
    location.pathname === "/floor-plans" || location.pathname.startsWith("/floor-plans/");

  const activeKey = isMyModels
    ? "models"
    : isFloorPlans
      ? "floor"
      : isMyDesigns
        ? "designs"
        : "dashboard";

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.hash, location.key]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setProfileOpen(false);
      }
    };

    const desktopQuery = window.matchMedia("(min-width: 768px)");
    const handleDesktopChange = (event) => {
      if (event.matches) setMenuOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    desktopQuery.addEventListener("change", handleDesktopChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      desktopQuery.removeEventListener("change", handleDesktopChange);
    };
  }, []);

  useEffect(() => {
    if (!profileOpen) return undefined;

    const handlePointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [profileOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
    } catch (error) {
      setLogoutError(error?.message || "We couldn't log you out just now. Please try again.");
      setLoggingOut(false);
      setMenuOpen(false);
    }
  };

  const initial = getInitials(user?.name);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-charcoal/10 bg-ivory/92 backdrop-blur-md">
        <div className="mx-auto flex h-[4.5rem] max-w-[90rem] items-center justify-between gap-3 px-5 sm:px-8 lg:gap-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-4 lg:gap-8">
            <Link
              to="/dashboard"
              className="flex w-fit shrink-0 items-center gap-2.5"
              aria-label="SpaceCraft — dashboard"
            >
              <BrandMark className="h-8 w-8" />
              <span className="font-display text-[1.3rem] font-medium tracking-[-0.03em] text-charcoal">
                SpaceCraft
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Dashboard">
              <Link
                to="/dashboard"
                className={navLinkClass(isDashboard)}
                aria-current={isDashboard ? "page" : undefined}
              >
                Dashboard
              </Link>
              <Link
                to="/dashboard#designs"
                className={navLinkClass(isMyDesigns)}
                aria-current={isMyDesigns ? "page" : undefined}
              >
                My Designs
              </Link>
              <Link
                to="/floor-plans"
                className={navLinkClass(isFloorPlans)}
                aria-current={isFloorPlans ? "page" : undefined}
              >
                Floor Plans
              </Link>
              <Link
                to="/models"
                className={navLinkClass(isMyModels)}
                aria-current={isMyModels ? "page" : undefined}
              >
                My Models
              </Link>
            </nav>
          </div>

          <div className="hidden items-center gap-2 md:flex lg:gap-4">
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                aria-expanded={profileOpen}
                aria-haspopup="true"
                aria-controls="profile-panel"
                aria-label={`Profile menu for ${user?.name ?? "your account"}`}
                className="flex items-center gap-2 rounded-full border border-charcoal/12 bg-cream py-1 pl-1 pr-2 text-left transition-colors duration-200 hover:border-charcoal/30"
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand font-sans text-[0.72rem] font-bold text-espresso"
                  aria-hidden="true"
                >
                  {initial}
                </span>
                <span className="hidden max-w-[8rem] truncate font-sans text-[0.8rem] font-semibold text-charcoal xl:inline">
                  {user?.name}
                </span>
                <ChevronDownIcon
                  className={`h-3.5 w-3.5 shrink-0 text-taupe transition-transform duration-200 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {profileOpen && (
                <div
                  id="profile-panel"
                  className="absolute right-0 top-[calc(100%+0.65rem)] w-72 rounded-2xl border border-charcoal/10 bg-cream p-5 shadow-lift"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand font-sans text-sm font-bold text-espresso"
                      aria-hidden="true"
                    >
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words font-display text-lg leading-tight tracking-[-0.01em] text-charcoal">
                        {user?.name}
                      </p>
                      <p className="mt-0.5 truncate font-sans text-[0.76rem] text-taupe">
                        {user?.email}
                      </p>
                    </div>
                  </div>
                  {user?.createdAt && (
                    <p className="mt-4 border-t border-charcoal/10 pt-3 font-sans text-[0.76rem] text-taupe">
                      In the studio since {formatMonthYear(user.createdAt)}
                    </p>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex h-10 items-center gap-2 rounded-full px-2.5 font-sans text-[0.8rem] font-medium text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-50 xl:px-3"
            >
              <LogOutIcon className="h-4 w-4" />
              <span className="hidden xl:inline">{loggingOut ? "Logging out…" : "Log out"}</span>
              <span className="sr-only xl:hidden">{loggingOut ? "Logging out…" : "Log out"}</span>
            </button>
          </div>

          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-charcoal/15 bg-cream text-charcoal transition-colors duration-200 hover:border-espresso hover:bg-espresso hover:text-ivory md:hidden"
            aria-expanded={menuOpen}
            aria-controls="dashboard-mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {logoutError && (
        <div role="alert" className="border-b border-terracotta/25 bg-terracotta/[0.07]">
          <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-5 py-3 sm:px-8 lg:px-10">
            <p className="text-sm leading-relaxed text-charcoal">{logoutError}</p>
            <button
              type="button"
              onClick={() => setLogoutError("")}
              className="shrink-0 rounded-lg px-2 py-1 font-sans text-[0.78rem] font-semibold text-terracotta underline-offset-4 transition-colors hover:bg-terracotta/10 hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {menuOpen && (
        <div
          id="dashboard-mobile-menu"
          className="mobile-menu fixed inset-x-0 bottom-0 top-[4.5rem] z-30 overflow-y-auto border-t border-charcoal/10 bg-ivory px-5 pb-12 pt-6 md:hidden"
        >
          <div className="flex items-center gap-3.5 rounded-2xl border border-charcoal/10 bg-cream p-4">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand font-sans text-sm font-bold text-espresso"
              aria-hidden="true"
            >
              {initial}
            </span>
            <div className="min-w-0">
              <p className="break-words font-display text-xl leading-tight tracking-[-0.02em] text-charcoal">
                {user?.name}
              </p>
              <p className="mt-0.5 break-all font-sans text-[0.78rem] text-taupe">{user?.email}</p>
            </div>
          </div>

          <nav aria-label="Dashboard mobile" className="mt-5">
            <ul className="space-y-2">
              {MOBILE_LINKS.map((entry, index) => {
                const Icon = entry.icon;
                const active = activeKey === entry.key;
                return (
                  <li key={entry.key}>
                    <Link
                      to={entry.to}
                      onClick={() => setMenuOpen(false)}
                      aria-current={
                        (entry.key === "dashboard" && isDashboard) ||
                        (entry.key === "designs" && isMyDesigns) ||
                        (entry.key === "floor" && isFloorPlans) ||
                        (entry.key === "models" && isMyModels)
                          ? "page"
                          : undefined
                      }
                      className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 transition-colors ${
                        active
                          ? "border-espresso bg-espresso text-ivory"
                          : "border-charcoal/10 bg-cream text-charcoal hover:border-charcoal/25"
                      }`}
                    >
                      <span className="inline-flex items-center gap-3 font-display text-[1.35rem] leading-tight tracking-[-0.015em]">
                        <Icon
                          className={`h-4.5 w-4.5 ${active ? "text-sand" : "text-terracotta"}`}
                        />
                        {entry.label}
                      </span>
                      <span
                        className={`font-sans text-[0.72rem] font-semibold tabular-nums ${
                          active ? "text-sand" : "text-taupe/70"
                        }`}
                        aria-hidden="true"
                      >
                        0{index + 1}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-colors duration-200 hover:border-terracotta hover:bg-terracotta hover:text-ivory disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOutIcon className="h-4 w-4" />
            <span>{loggingOut ? "Logging out…" : "Log out"}</span>
          </button>
        </div>
      )}
    </>
  );
}
