import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, UserCheck, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useUser, type Role } from "@/lib/auth";

type AccountStatus = "pending" | "active" | "deactivated";
type ManagedUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  createdAt: string;
};
type Changes = { role?: Role; status?: "active" | "deactivated" };

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  room_admin: "Room Admin",
  member: "Member",
};

const STATUS_BADGES: Record<AccountStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending", variant: "outline" },
  active: { label: "Active", variant: "secondary" },
  deactivated: { label: "Deactivated", variant: "destructive" },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { message?: string; statusMessage?: string } | null;
  return body?.message ?? body?.statusMessage ?? "Something went wrong. Please try again.";
}

async function fetchUsers(): Promise<ManagedUser[]> {
  const res = await fetch("/api/users", { credentials: "same-origin" });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as ManagedUser[];
}

async function updateUser(id: number, changes: Changes) {
  const res = await fetch(`/api/users/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(changes),
  });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as ManagedUser;
}

export default function Users() {
  const me = useUser();
  const queryClient = useQueryClient();
  const [confirmTarget, setConfirmTarget] = useState<ManagedUser | null>(null);
  const isSuperAdmin = me?.role === "super_admin";

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["users"],
    queryFn: fetchUsers,
    enabled: isSuperAdmin,
  });

  const mutation = useMutation({
    mutationFn: ({ id, changes }: { id: number; changes: Changes; success: string }) => updateUser(id, changes),
    onSuccess: (_user, vars) => toast.success(vars.success),
    onError: (err) => toast.error(err.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["users"] }),
  });

  if (!me) return null;

  if (!isSuperAdmin) {
    return (
      <PageContainer>
        <PageHeader title="Users" />
        <EmptyState
          title="Super Admins only"
          description="Only a Super Admin can approve accounts and manage roles."
        />
      </PageContainer>
    );
  }

  const busyId = mutation.isPending ? mutation.variables?.id : undefined;
  const pending = (data ?? []).filter((u) => u.status === "pending");
  const others = (data ?? []).filter((u) => u.status !== "pending");

  return (
    <PageContainer>
      <PageHeader
        title="Users"
        description="Approve new accounts, set roles and deactivate access for everyone on Team File Drop."
      />

      {isLoading ? (
        <LoadingState variant="table" count={5} />
      ) : isError || !data ? (
        <ErrorState
          title="Users unavailable"
          message="We could not load the user list. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <Section title="Pending approval" description="New accounts that cannot sign in until you approve them.">
            {pending.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title="No accounts waiting"
                description="When someone registers, their request will appear here for approval."
              />
            ) : (
              <Card>
                <CardContent className="divide-y p-0">
                  {pending.map((u) => (
                    <div key={u.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{u.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {u.email} · Registered {formatDate(u.createdAt)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="w-full sm:w-auto"
                        disabled={busyId === u.id}
                        onClick={() =>
                          mutation.mutate({
                            id: u.id,
                            changes: { status: "active" },
                            success: `${u.name} can now sign in.`,
                          })
                        }
                      >
                        <Check className="size-4" aria-hidden="true" />
                        Approve
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </Section>

          <Section title="All users" description="Change roles, or deactivate and reactivate accounts.">
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden md:table-cell">Joined</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {others.map((u) => {
                        const isSelf = u.id === me.id;
                        const busy = busyId === u.id;
                        const badge = STATUS_BADGES[u.status];
                        return (
                          <TableRow key={u.id}>
                            <TableCell>
                              <p className="font-medium">
                                {u.name}
                                {isSelf ? <span className="ml-2 text-xs text-muted-foreground">(you)</span> : null}
                              </p>
                              <p className="text-xs text-muted-foreground">{u.email}</p>
                            </TableCell>
                            <TableCell>
                              <Select
                                value={u.role}
                                disabled={isSelf || busy}
                                onValueChange={(value) =>
                                  mutation.mutate({
                                    id: u.id,
                                    changes: { role: value as Role },
                                    success: `${u.name} is now ${ROLE_LABELS[value as Role]}.`,
                                  })
                                }
                              >
                                <SelectTrigger className="w-[150px]" aria-label={`Role for ${u.name}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {(Object.keys(ROLE_LABELS) as Role[]).map((role) => (
                                    <SelectItem key={role} value={role}>
                                      {ROLE_LABELS[role]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Badge variant={badge.variant}>{badge.label}</Badge>
                            </TableCell>
                            <TableCell className="hidden text-muted-foreground md:table-cell">
                              {formatDate(u.createdAt)}
                            </TableCell>
                            <TableCell className="text-right">
                              {isSelf ? null : u.status === "active" ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => setConfirmTarget(u)}
                                >
                                  <UserX className="size-4" aria-hidden="true" />
                                  Deactivate
                                </Button>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() =>
                                    mutation.mutate({
                                      id: u.id,
                                      changes: { status: "active" },
                                      success: `${u.name} can sign in again.`,
                                    })
                                  }
                                >
                                  <UserCheck className="size-4" aria-hidden="true" />
                                  Reactivate
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </Section>
        </>
      )}

      <AlertDialog open={confirmTarget !== null} onOpenChange={(open) => !open && setConfirmTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {confirmTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be signed out and blocked from the app until you reactivate the account. Their files and
              room memberships are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmTarget) return;
                mutation.mutate({
                  id: confirmTarget.id,
                  changes: { status: "deactivated" },
                  success: `${confirmTarget.name} has been deactivated.`,
                });
                setConfirmTarget(null);
              }}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
