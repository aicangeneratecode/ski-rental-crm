"use client";
import TopRideLogo from "@/components/common/topride-logo";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button, buttonVariants } from "@/components/ui/button";
import { useTheme } from "@/context/theme-context";
import { MoonIcon, SunIcon, PlusIcon } from "@/icons";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import Search from "./search";

export default function AppHeader() {
  const t = useTranslations("crm");
  const path = usePathname();
  const { theme, toggleTheme } = useTheme();
  return (
    <header className="topride-header sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b px-3 py-3 sm:gap-4 sm:px-6">
      <SidebarTrigger
        aria-label={t("toggleMenu")}
        className="topride-icon-button"
      />
      <Link
        href="/"
        aria-label={t("brand")}
        className="me-auto flex min-h-11 shrink-0 items-center gap-2 xl:hidden"
      >
        <TopRideLogo size={40} />
        <span className="hidden text-base font-extrabold tracking-tight 2xsm:inline sm:hidden">
          Top<span className="text-brand-500">Ride</span>
        </span>
      </Link>
      <Search />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        aria-label={t("toggleTheme")}
        title={t("toggleTheme")}
        className="sm:ms-auto"
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      </Button>
      {path !== "/bookings" && (
        <Link
          href="/bookings?new=1"
          prefetch={false}
          className={buttonVariants({ className: "max-sm:min-h-11" })}
          aria-label={t("newBooking")}
        >
          <PlusIcon />
          <span className="hidden sm:inline">{t("newBooking")}</span>
        </Link>
      )}
    </header>
  );
}
