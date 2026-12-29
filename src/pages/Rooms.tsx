import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronRight, FileText, FolderKanban, Plus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/layout/StatCard";
import { FadeIn, Pressable, Stagger, StaggerItem } from "@/components/motion";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useUser, type Role } from "@/lib/auth";

type RoomSummary = {
  id: number;
  name: string;
  description: string;
  adminName: string | null;
  memberCount: number;
  fileCount: number;
  canManage: boolean;
  isAdmin: boolean;
};
type ManagedUser = { id: number; name: string; role: Role; status: string };

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { message?: string; statusMessage?: string } | null;
  return body?.message ?? body?.statusMessage ?? "Something went wrong. Please try again.";
}

async function fetchRooms(): Promise<RoomSummary[]> {
  const res = await fetch("/api/rooms", { credentials: "same-origin" });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as RoomSummary[];
}

async function fetchUsers(): Promise<ManagedUser[]> {
  const res = await fetch("/api/users", { credentials: "same-origin" });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as ManagedUser[];
}

function roomColor(index: number) {
  return `hsl(var(--chart-${(index % 5) + 1}))`;
}

function roomBadge(room: RoomSummary) {
  if (room.isAdmin) return <Badge>Room Admin</Badge>;
  if (room.canManage) return <Badge variant="secondary">Super Admin</Badge>;
  return <Badge variant="secondary">Member</Badge>;
}

function RoomCard({ room, index }: { room: RoomSummary; index: number }) {
  return (
    <Pressable className="h-full">
      <Link
        to={`/rooms/${room.id}`}
        className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="relative h-full overflow-hidden transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-md">
          <div
            aria-hidden="true"
            className="h-1.5"
            style={{ backgroundColor: roomColor(index) }}
          />
          <CardContent className="flex h-full flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary shadow-[inset_0_-1px_0_0_rgba(14,14,44,0.08)] transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <FolderKanban className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{room.name}</h2>
                  <p className="truncate text-xs text-muted-foreground">Admin: {room.adminName ?? "Unassigned"}</p>
                </div>
              </div>
              {roomBadge(room)}
            </div>
            <p className="line-clamp-2 min-h-10 flex-1 text-sm text-muted-foreground">
              {room.description || "No description yet."}
            </p>
            <div className="mt-auto flex items-center justify-between border-t pt-3 text-sm text-muted-foreground">
              <span>
                {room.memberCount} {room.memberCount === 1 ? "member" : "members"} ·{" "}
                {room.fileCount} {room.fileCount === 1 ? "file" : "files"}
              </span>
              <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                Open
                <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </CardContent>
        </Card>
      </Link>
    </Pressable>
  );
}

function CreateRoomDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [adminId, setAdminId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: users } = useQuery({ queryKey: ["users"], queryFn: fetchUsers, enabled: open });
  const admins = (users ?? []).filter((u) => u.role === "room_admin" && u.status === "active");

  const create = useMutation({
    mutationFn: async (input: { name: string; description: string; adminId: number }) => {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error(await readError(res));
      return (await res.json()) as { id: number };
    },
    onSuccess: (room) => {
      toast.success("Room created.");
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
      onOpenChange(false);
      navigate(`/rooms/${room.id}`);
    },
    onError: (err) => setError(err.message),
  });

  function close(next: boolean) {
    if (create.isPending) return;
    if (!next) {
      setName("");
      setDescription("");
      setAdminId("");
      setError(null);
    }
    onOpenChange(next);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Give the room a name.");
      return;
    }
    if (!adminId) {
      setError("Choose a Room Admin for this room.");
      return;
    }
    setError(null);
    create.mutate({ name: name.trim(), description: description.trim(), adminId: Number(adminId) });
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New project room</DialogTitle>
          <DialogDescription>
            Name the room and choose the Room Admin who manages its members and files.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="room-name">Room name</Label>
            <Input
              id="room-name"
              value={name}
              maxLength={80}
              placeholder="e.g. Website Redesign"
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-description">
              Description <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="room-description"
              value={description}
              maxLength={280}
              rows={3}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Room Admin</Label>
            <Select value={adminId} onValueChange={setAdminId}>
              <SelectTrigger aria-label="Room Admin">
                <SelectValue placeholder={admins.length ? "Choose a Room Admin" : "No Room Admins yet"} />
              </SelectTrigger>
              <SelectContent>
                {admins.map((admin) => (
                  <SelectItem key={admin.id} value={String(admin.id)}>
                    {admin.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Only approved Room Admins appear here. Change roles on the Users page.
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={create.isPending} onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create room"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Rooms() {
  const user = useUser();
  const isSuper = user?.role === "super_admin";
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["rooms"], queryFn: fetchRooms });

  if (!user) return null;

  const createButton = isSuper ? (
    <Button className="btn-press" onClick={() => setCreateOpen(true)}>
      <Plus className="size-4" aria-hidden="true" />
      New room
    </Button>
  ) : null;

  const totalMembers = (data ?? []).reduce((sum, room) => sum + room.memberCount, 0);
  const totalFiles = (data ?? []).reduce((sum, room) => sum + room.fileCount, 0);

  return (
    <PageContainer>
      <FadeIn>
        <PageHeader
          title="Project rooms"
          description={
            isSuper
              ? "Create rooms, assign Room Admins and open any room."
              : "The rooms you belong to, and the rooms you administer."
          }
          actions={createButton}
        />
      </FadeIn>

      {isLoading ? (
        <LoadingState variant="cards" count={3} />
      ) : isError || !data ? (
        <ErrorState
          title="Rooms unavailable"
          message="We could not load the project rooms. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      ) : data.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No rooms yet"
          description={
            isSuper
              ? "Create the first project room and name its Room Admin."
              : "Ask a Room Admin or the Super Admin to add you to a project room."
          }
          action={createButton}
        />
      ) : (
        <>
          <Stagger className="grid gap-4 sm:grid-cols-3">
            <StaggerItem>
              <StatCard label="Project rooms" value={data.length} icon={FolderKanban} />
            </StaggerItem>
            <StaggerItem>
              <StatCard label="Total files" value={totalFiles} icon={FileText} />
            </StaggerItem>
            <StaggerItem>
              <StatCard label="Room memberships" value={totalMembers} icon={Users} />
            </StaggerItem>
          </Stagger>

          <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((room, index) => (
              <StaggerItem key={room.id}>
                <RoomCard room={room} index={index} />
              </StaggerItem>
            ))}
          </Stagger>
        </>
      )}

      {isSuper ? <CreateRoomDialog open={createOpen} onOpenChange={setCreateOpen} /> : null}
    </PageContainer>
  );
}
