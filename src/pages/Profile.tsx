import { Mail, ShieldCheck, UserRound } from "lucide-react";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser, type Role } from "@/lib/auth";

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  room_admin: "Room Admin",
  member: "Member",
};

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  super_admin: "Manages users, rooms and room admins across the whole app.",
  room_admin: "Manages the members and files of the rooms they are assigned to.",
  member: "Uploads and downloads files in the rooms they belong to.",
};

export default function Profile() {
  const user = useUser();
  if (!user) return null;

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <PageContainer>
      <PageHeader title="Profile" description="Your account details. Ask a Super Admin to change them." />
      <FadeIn>
        <Card className="overflow-hidden">
          <div className="brand-edge h-1.5 w-full" aria-hidden="true" />
          <CardHeader className="flex-row items-center gap-4 space-y-0">
            <div
              className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground shadow-[inset_0_-1px_0_0_rgba(14,14,44,0.4)]"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-xl">{user.name}</CardTitle>
              <p className="text-sm text-muted-foreground">{ROLE_LABELS[user.role]}</p>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border bg-secondary/50 p-4">
              <UserRound className="mt-0.5 size-5 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Full name</p>
                <p className="truncate font-medium">{user.name}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border bg-secondary/50 p-4">
              <Mail className="mt-0.5 size-5 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email</p>
                <p className="truncate font-medium">{user.email}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border bg-secondary/50 p-4 sm:col-span-2">
              <ShieldCheck className="mt-0.5 size-5 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Role</p>
                <p className="font-medium">{ROLE_LABELS[user.role]}</p>
                <p className="text-sm text-muted-foreground">{ROLE_DESCRIPTIONS[user.role]}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </FadeIn>
    </PageContainer>
  );
}
