import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { navigation } from "../../data/siteContent";
import { useAuth } from "../../context/AuthContext";
import BrandMark from "../ui/BrandMark";
import ButtonLink from "../ui/ButtonLink";
import { CloseIcon, MenuIcon } from "../ui/Icons";

export default function Navbar() {
  const { status } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAuthenticated = status === "authenticated";

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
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

  return (
    <header
      id="top"
      className="sticky top-0 z-50 border-b border-charcoal/8 bg-ivory/90 backdrop-blur-md"
    >
      <div className="mx-auto grid h-20 max-w-[90rem] grid-cols-[auto_1fr_auto] items-center px-6 lg:px-10">
        <a
          href="#top"
          className="flex w-fit items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terracotta"
          aria-label="SpaceCraft — back to top"
        >
          <BrandMark />
          <span className="font-display text-[1.35rem] font-medium tracking-[-0.03em] text-charcoal">
            SpaceCraft
          </span>
        </a>

        <nav className="hidden items-center justify-center gap-1 lg:flex" aria-label="Primary">
          {navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="nav-link rounded-full px-4 py-2 font-sans text-[0.8rem] font-semibold text-charcoal/70 transition-colors duration-200 hover:bg-parchment hover:text-charcoal"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-3">
          <div className="hidden items-center gap-3 lg:flex">
            {status === "loading" ? (
              <span className="h-10 w-36 animate-pulse rounded-xl bg-charcoal/10" aria-hidden="true" />
            ) : isAuthenticated ? (
              <ButtonLink to="/dashboard" compact>
                Dashboard
              </ButtonLink>
            ) : (
              <>
                <Link
                  to="/login"
                  className="link-line rounded-lg px-1 py-2 font-sans text-[0.82rem] font-semibold text-charcoal/70 transition-colors duration-200 hover:text-charcoal"
                >
                  Log in
                </Link>
                <ButtonLink to="/register" compact>
                  Get Started
                </ButtonLink>
              </>
            )}
          </div>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream text-charcoal transition-colors duration-200 hover:border-charcoal/35 hover:bg-parchment lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-menu"
          className="mobile-menu fixed inset-x-0 bottom-0 top-20 z-40 overflow-y-auto border-t border-charcoal/8 bg-ivory px-6 pb-12 pt-8 lg:hidden"
        >
          <nav aria-label="Mobile">
            <ul>
              {navigation.map((item, index) => (
                <li key={item.href} className="border-b border-charcoal/8">
                  <a
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-baseline justify-between gap-6 py-5"
                  >
                    <span className="font-display text-[2rem] leading-tight tracking-[-0.02em] text-charcoal">
                      {item.label}
                    </span>
                    <span
                      className="font-sans text-[0.7rem] font-semibold text-taupe/70"
                      aria-hidden="true"
                    >
                      0{index + 1}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-8 space-y-3">
            {status === "loading" ? null : isAuthenticated ? (
              <ButtonLink
                to="/dashboard"
                className="w-full"
                onClick={() => setMenuOpen(false)}
              >
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink
                  to="/register"
                  className="w-full"
                  onClick={() => setMenuOpen(false)}
                >
                  Get Started
                </ButtonLink>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-12 w-full items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.84rem] font-semibold text-charcoal transition-colors duration-200 hover:border-charcoal/35 hover:bg-parchment"
                >
                  Log in
                </Link>
              </>
            )}
          </div>

          <p className="mt-10 font-sans text-[0.72rem] font-medium text-taupe">
            Virtual interior design &amp; collaboration
          </p>
        </div>
      )}
    </header>
  );
}
