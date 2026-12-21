import { Link } from "react-router-dom";
import { navigation } from "../../data/siteContent";
import { useAuth } from "../../context/AuthContext";
import BrandMark from "../ui/BrandMark";
import { ArrowUpRight } from "../ui/Icons";

export default function Footer() {
  const year = new Date().getFullYear();
  const { status } = useAuth();
  const isAuthenticated = status === "authenticated";

  return (
    <footer className="border-t border-ivory/10 bg-charcoal text-ivory">
      <div className="mx-auto max-w-[90rem] px-6 py-14 lg:px-10 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <a href="#top" className="flex w-fit items-center gap-3" aria-label="SpaceCraft — back to top">
              <BrandMark inverted />
              <span className="font-display text-[1.35rem] font-medium tracking-[-0.03em]">
                SpaceCraft
              </span>
            </a>
            <p className="mt-6 max-w-sm text-[0.9rem] leading-relaxed text-ivory/60">
              A virtual studio for the rooms we live in — plan the layout, choose the pieces and
              shape it together.
            </p>
          </div>

          <nav className="lg:col-span-3 lg:col-start-7" aria-label="Footer">
            <p className="footer-label">Explore</p>
            <ul className="mt-5 space-y-3">
              {navigation.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="text-[0.88rem] text-ivory/65 transition-colors duration-200 hover:text-ivory"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>

            <p className="footer-label mt-8">Your studio</p>
            <ul className="mt-5 space-y-3">
              {isAuthenticated ? (
                <li>
                  <Link
                    to="/dashboard"
                    className="text-[0.88rem] text-ivory/65 transition-colors duration-200 hover:text-ivory"
                  >
                    Dashboard
                  </Link>
                </li>
              ) : (
                <>
                  <li>
                    <Link
                      to="/login"
                      className="text-[0.88rem] text-ivory/65 transition-colors duration-200 hover:text-ivory"
                    >
                      Log in
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/register"
                      className="text-[0.88rem] text-ivory/65 transition-colors duration-200 hover:text-ivory"
                    >
                      Create account
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>

          <div className="lg:col-span-3 lg:col-start-10">
            <p className="footer-label">Availability</p>
            <p className="mt-5 max-w-xs text-[0.88rem] leading-relaxed text-ivory/60">
              SpaceCraft accounts are now open. The room editor and collaboration tools are coming
              soon.
            </p>
            <a
              href="#top"
              className="group mt-6 inline-flex items-center gap-2 rounded-full border border-ivory/20 px-4 py-2 font-sans text-[0.76rem] font-semibold text-ivory/75 transition-colors duration-200 hover:border-ivory/50 hover:text-ivory"
            >
              Back to top
              <ArrowUpRight className="h-3.5 w-3.5 -rotate-45 transition-transform duration-300 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-ivory/10 pt-6 font-sans text-[0.76rem] text-ivory/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} SpaceCraft</p>
          <p>Designed for rooms worth living in.</p>
        </div>
      </div>
    </footer>
  );
}
