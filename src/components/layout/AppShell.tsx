/**
 * The frame of the whole app. Three layouts, chosen with the `layout` prop:
 *
 *   "sidebar"  a side menu with the app's pages, and a top bar with a button that
 *              opens the menu on small screens. For apps with several screens.
 *   "topbar"   the pages as links along the top. For a few screens and wide content.
 *   "focused"  one centered column and no menu. For a single-purpose tool or form.
 *
 * Use the layout named in the approved blueprint. With none named, use "sidebar".
 * Use AppShell ONCE, in src/App.tsx, around the routes:
 *
 *   <AppShell layout="sidebar" appName="Consultant Hub" nav={[
 *     { label: "Dashboard", href: "/", icon: LayoutDashboard },
 *     { label: "Consultants", href: "/consultants", icon: Users },
 *   ]}>
 *     <Routes>...</Routes>
 *   </AppShell>
 *
 * Every page inside it starts with <PageHeader> inside <PageContainer>. Add a page
 * by adding one entry to `nav` and one <Route>. Icons come from "@/lib/icons".
 * `nav` is not used by "focused".
 */
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { PageTransition } from "@/components/motion";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export type AppLayout = "sidebar" | "topbar" | "focused";

interface ShellProps {
  appName: string;
  /** A small mark beside the name, such as <img src="/logo.svg" className="size-6" />. */
  logo?: ReactNode;
  nav?: NavItem[];
  /** Shown at the bottom of the sidebar ("sidebar" only), such as the signed-in user. */
  footer?: ReactNode;
  /** Shown at the right of the top bar, such as a search box or an account menu. */
  topBar?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  layout = "sidebar",
  ...props
}: ShellProps & { layout?: AppLayout }) {
  if (layout === "topbar") return <TopBarLayout {...props} />;
  if (layout === "focused") return <FocusedLayout {...props} />;
  return <SidebarLayout {...props} />;
}

function useActive() {
  const { pathname } = useLocation();
  return (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarLayout({
  appName,
  logo,
  nav = [],
  footer,
  topBar,
  children,
}: ShellProps) {
  const isActive = useActive();
  const { pathname } = useLocation();
  return (
    <SidebarProvider>
      <Sidebar className="sidebar-surface border-r border-sidebar-border">
        <SidebarHeader className="flex h-14 justify-center border-b border-sidebar-border px-4">
          <div className="flex items-center gap-3 text-sidebar-foreground">
            {logo ?? <span className="brand-edge size-8 rounded-lg shadow-sm" />}
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                {appName}
              </p>
              <p className="truncate text-[11px] font-normal text-muted-foreground">
                Secure workspace
              </p>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent className="px-3 py-4">
          <SidebarGroup className="p-0">
            <SidebarGroupLabel className="mb-1.5 h-auto px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground/80">
              Navigation
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {nav.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.href)}
                      className="h-10 gap-3 rounded-lg pl-3.5 pr-3 text-[13.5px] font-medium"
                    >
                      <Link to={item.href}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        {footer ? (
          <SidebarFooter className="border-t border-sidebar-border/80 p-3">{footer}</SidebarFooter>
        ) : null}
      </Sidebar>
      <SidebarInset className="app-canvas">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/85 px-4 shadow-[0_1px_0_0_rgba(14,14,44,0.02)] backdrop-blur-md">
          <SidebarTrigger className="transition-colors" />
          <Separator orientation="vertical" className="h-5" />
          <div className="ml-auto flex items-center gap-2">{topBar}</div>
        </header>
        <PageTransition key={pathname}>{children}</PageTransition>
      </SidebarInset>
    </SidebarProvider>
  );
}

function TopBarLayout({
  appName,
  logo,
  nav = [],
  topBar,
  children,
}: ShellProps) {
  const isActive = useActive();
  const links = nav.map((item) => (
    <Link
      key={item.href}
      to={item.href}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
        isActive(item.href) && "bg-accent text-accent-foreground",
      )}
    >
      <item.icon className="size-4" />
      {item.label}
    </Link>
  ));
  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold">
            {logo}
            <span className="truncate">{appName}</span>
          </div>
          <nav className="hidden items-center gap-1 md:flex">{links}</nav>
          <div className="ml-auto flex items-center gap-2">{topBar}</div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
          {links}
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}

function FocusedLayout({ appName, logo, topBar, children }: ShellProps) {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 font-semibold">
            {logo}
            <span className="truncate">{appName}</span>
          </div>
          <div className="flex items-center gap-2">{topBar}</div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl">{children}</main>
    </div>
  );
}
