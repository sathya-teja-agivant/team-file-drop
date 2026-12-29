import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, Link } from "react-router-dom";
import {
  Activity,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { AuthProvider, RequireSignIn, useAuth, useUser, type Role } from "@/lib/auth";
import ActivityPage from "./pages/Activity";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Register from "./pages/Register";
import RoomDetail from "./pages/RoomDetail";
import Rooms from "./pages/Rooms";
import SignIn from "./pages/SignIn";
import Profile from "./pages/Profile";
import UsersPage from "./pages/Users";

const queryClient = new QueryClient();

const NAV: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Rooms", href: "/rooms", icon: FolderKanban },
  { label: "Activity", href: "/activity", icon: Activity },
];
const SUPER_ADMIN_NAV: NavItem[] = [{ label: "Users", href: "/users", icon: Users }];

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  room_admin: "Room Admin",
  member: "Member",
};

function AppLogo() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#31439b] text-white shadow-sm">
      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
    </div>
  );
}

function AccountFooter() {
  const { user, signOut } = useAuth();
  if (!user) return null;
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-sidebar-border bg-white px-2.5 py-2 shadow-[0_1px_2px_rgba(14,14,44,0.03)]">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary">
        {initials}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-medium text-foreground">{user.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">{ROLE_LABELS[user.role]}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Sign out"
        onClick={() => void signOut()}
        className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

function ProfileButton() {
  const user = useUser();
  if (!user) return null;
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <Button
      asChild
      variant="ghost"
      className="h-10 gap-2 rounded-full px-1.5 pr-3 transition-transform duration-200 hover:scale-[1.02]"
    >
      <Link to="/profile" aria-label="Open your profile">
        <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground shadow-[inset_0_-1px_0_0_rgba(14,14,44,0.4)]">
          {initials}
        </span>
        <span className="hidden text-sm font-medium sm:inline">{user.name}</span>
      </Link>
    </Button>
  );
}

function ProtectedLayout() {
  const user = useUser();
  const nav = user?.role === "super_admin" ? [...NAV, ...SUPER_ADMIN_NAV] : NAV;
  return (
    <RequireSignIn>
      <AppShell
        appName="Team File Drop"
        logo={<AppLogo />}
        nav={nav}
        footer={<AccountFooter />}
        topBar={<ProfileButton />}
      >
        <Outlet />
      </AppShell>
    </RequireSignIn>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/register" element={<Register />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<Index />} />
              <Route path="/rooms" element={<Rooms />} />
              <Route path="/rooms/:id" element={<RoomDetail />} />
              <Route path="/activity" element={<ActivityPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
