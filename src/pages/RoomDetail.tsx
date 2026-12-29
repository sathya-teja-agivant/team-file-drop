import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, UserMinus, UserPlus, Users } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { FileList } from "@/components/files/FileList";
import { useUser, type Role } from "@/lib/auth";

type Member = { id: number; name: string; email: string; role: Role; addedAt: string };
type Candidate = { id: number; name: string; email: string; role: Role };
type RoomDetailData = {
  id: number;
  name: string;
  description: string;
  adminId: number | null;
  adminName: string | null;
  createdAt: string;
  canManage: boolean;
  members: Member[];
  candidates: Candidate[];
};
type ManagedUser = { id: number; name: string; role: Role; status: string };

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  room_admin: "Room Admin",
  member: "Member",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { message?: string; statusMessage?: string } | null;
  return body?.message ?? body?.statusMessage ?? "Something went wrong. Please try again.";
}

async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as T;
}

async function fetchUsers(): Promise<ManagedUser[]> {
  return send<ManagedUser[]>("/api/users", "GET");
}

export default function RoomPage() {
  const { id } = useParams();
  const roomId = Number(id);
  const user = useUser();
  const queryClient = useQueryClient();
  const isSuper = user?.role === "super_admin";
  const [addOpen, setAddOpen] = useState(false);
  const [pickedId, setPickedId] = useState("");
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);

  const roomKey = ["room", roomId];
  const { data: room, isLoading, isError, error, refetch } = useQuery({
    queryKey: roomKey,
    queryFn: () => send<RoomDetailData>(`/api/rooms/${roomId}`, "GET"),
    enabled: Number.isInteger(roomId) && roomId > 0,
  });

  const { data: users } = useQuery({ queryKey: ["users"], queryFn: fetchUsers, enabled: isSuper });
  const admins = (users ?? []).filter((u) => u.role === "room_admin" && u.status === "active");

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: roomKey });
    void queryClient.invalidateQueries({ queryKey: ["rooms"] });
  }

  const addMember = useMutation({
    mutationFn: (userId: number) => send(`/api/rooms/${roomId}/members`, "POST", { userId }),
    onSuccess: () => {
      toast.success("Member added to the room.");
      setAddOpen(false);
      setPickedId("");
    },
    onError: (err) => toast.error(err.message),
    onSettled: refresh,
  });

  const removeMember = useMutation({
    mutationFn: (member: Member) => send(`/api/rooms/${roomId}/members/${member.id}`, "DELETE"),
    onSuccess: (_data, member) => toast.success(`${member.name} was removed from the room.`),
    onError: (err) => toast.error(err.message),
    onSettled: refresh,
  });

  const assignAdmin = useMutation({
    mutationFn: (adminId: number) => send(`/api/rooms/${roomId}`, "PATCH", { adminId }),
    onSuccess: () => toast.success("Room Admin updated."),
    onError: (err) => toast.error(err.message),
    onSettled: refresh,
  });

  if (!user) return null;

  if (isLoading) {
    return (
      <PageContainer>
        <PageHeader title="Loading room" />
        <LoadingState variant="table" count={4} />
      </PageContainer>
    );
  }

  if (isError || !room) {
    return (
      <PageContainer>
        <PageHeader title="Project room" />
        <ErrorState
          title="Room unavailable"
          message={
            error instanceof Error
              ? error.message
              : "We could not load this room. Check your connection and try again."
          }
          onRetry={() => void refetch()}
        />
      </PageContainer>
    );
  }

  const canManage = room.canManage;

  return (
    <PageContainer>
      <PageHeader title={room.name} description={room.description || "No description yet."} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="space-y-3 p-5">
            <p className="text-sm text-muted-foreground">Room Admin</p>
            {isSuper ? (
              <Select
                value={room.adminId ? String(room.adminId) : ""}
                disabled={assignAdmin.isPending || admins.length === 0}
                onValueChange={(value) => assignAdmin.mutate(Number(value))}
              >
                <SelectTrigger aria-label="Room Admin for this room">
                  <SelectValue placeholder="No Room Admins yet" />
                </SelectTrigger>
                <SelectContent>
                  {admins.map((admin) => (
                    <SelectItem key={admin.id} value={String(admin.id)}>
                      {admin.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="font-semibold">{room.adminName ?? "Unassigned"}</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Members</p>
              <p className="text-xl font-semibold">{room.members.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CalendarDays className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Created</p>
              <p className="text-xl font-semibold">{formatDate(room.createdAt)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Section
        title="Members"
        description="People who can see this room's files. Only the Room Admin and the Super Admin can change who is in it."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserPlus className="size-4" aria-hidden="true" />
              Add member
            </Button>
          ) : null
        }
      >
        {room.members.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No members yet"
            description="Add approved people to this room so they can upload and download its files."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Account role</TableHead>
                      <TableHead className="hidden md:table-cell">Added</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {room.members.map((member) => {
                      const isRoomAdmin = member.id === room.adminId;
                      const busy = removeMember.isPending && removeMember.variables?.id === member.id;
                      return (
                        <TableRow key={member.id}>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{member.name}</span>
                              {isRoomAdmin ? <Badge>Room Admin</Badge> : null}
                            </div>
                            <p className="text-xs text-muted-foreground">{member.email}</p>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground md:table-cell">
                            {formatDate(member.addedAt)}
                          </TableCell>
                          <TableCell className="text-right">
                            {canManage && !isRoomAdmin ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => setRemoveTarget(member)}
                              >
                                <UserMinus className="size-4" aria-hidden="true" />
                                Remove
                              </Button>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </Section>

      <FileList roomId={roomId} />

      <Dialog
        open={addOpen}
        onOpenChange={(next) => {
          if (addMember.isPending) return;
          setAddOpen(next);
          if (!next) setPickedId("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a member</DialogTitle>
            <DialogDescription>Only approved accounts that are not yet in this room are listed.</DialogDescription>
          </DialogHeader>
          {room.candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground">Every approved account is already in this room.</p>
          ) : (
            <Select value={pickedId} onValueChange={setPickedId}>
              <SelectTrigger aria-label="Person to add">
                <SelectValue placeholder="Choose a person" />
              </SelectTrigger>
              <SelectContent>
                {room.candidates.map((candidate) => (
                  <SelectItem key={candidate.id} value={String(candidate.id)}>
                    {candidate.name} · {ROLE_LABELS[candidate.role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={addMember.isPending} onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!pickedId || addMember.isPending}
              onClick={() => addMember.mutate(Number(pickedId))}
            >
              {addMember.isPending ? "Adding…" : "Add to room"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={removeTarget !== null} onOpenChange={(open) => !open && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removeTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will lose access to this room's files. They can be added back at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removeTarget) removeMember.mutate(removeTarget);
                setRemoveTarget(null);
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
