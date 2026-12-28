import Link from "next/link";
import { accueil } from "@/content/pages";
import { LOGO_NOM, SITE_NOM } from "@/content/site";
import { Logo } from "@/components/ui/Logo";
import { bouton } from "@/components/ui/styles";
import { MobileMenu } from "./MobileMenu";
import { NavLiens } from "./NavLiens";
import { ThemeToggle } from "./ThemeToggle";

// En-tête fixe de 64 px (design.md §4.1). Bouton masqué quand la place manque : sous 640 px (il est dans le menu mobile) et de 768 à 1 023 px.
export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="conteneur relative flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 text-[18px] font-bold tracking-tight no-underline"
        >
          <Logo id="logo-entete" />
          <span className="text-[17px] font-bold uppercase tracking-[0.14em]">{LOGO_NOM}</span>
          <span className="sr-only">{SITE_NOM.replace(LOGO_NOM, "")}</span>
        </Link>
        <NavLiens />
        <div className="flex items-center gap-2">
          <div className="hidden sm:block md:hidden lg:block">
            <Link href="/contact/" className={bouton.principal}>
              {accueil.cta}
            </Link>
          </div>
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          <div className="md:hidden">
            <MobileMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
