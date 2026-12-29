import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileText, Search, ShieldAlert, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Section } from "@/components/layout/Section";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { UploadDialog } from "@/components/files/UploadDialog";

type RoomFile = {
  id: number;
  name: string;
  size: number;
  mimeType: string;
  sha256: string;
  integrityStatus: "unchecked" | "verified" | "failed";
  uploadedAt: string;
  uploaderId: number | null;
  uploaderName: string | null;
};
type RoomFiles = { files: RoomFile[]; isMember: boolean; canManage: boolean; currentUserId: number };

const INTEGRITY_LABELS: Record<RoomFile["integrityStatus"], string> = {
  unchecked: "Not yet checked",
  verified: "Verified",
  failed: "Failed check",
};

const EMPTY_FILTERS = { search: "", uploader: "all", from: "", to: "", integrity: "all" };

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function IntegrityBadge({ status }: { status: RoomFile["integrityStatus"] }) {
  if (status === "verified") {
    return (
      <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
        <ShieldCheck className="size-3" aria-hidden="true" />
        {INTEGRITY_LABELS[status]}
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge variant="destructive" className="gap-1">
        <ShieldAlert className="size-3" aria-hidden="true" />
        {INTEGRITY_LABELS[status]}
      </Badge>
    );
  }
  return <Badge variant="secondary">{INTEGRITY_LABELS[status]}</Badge>;
}

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { message?: string; statusMessage?: string } | null;
  return body?.message ?? body?.statusMessage ?? "Something went wrong. Please try again.";
}

async function fetchRoomFiles(roomId: number): Promise<RoomFiles> {
  const res = await fetch(`/api/rooms/${roomId}/files`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as RoomFiles;
}

export function FileList({ roomId }: { roomId: number }) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RoomFile | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const queryKey = ["room-files", roomId];
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchRoomFiles(roomId),
    enabled: Number.isInteger(roomId) && roomId > 0,
  });

  const uploaders = useMemo(() => {
    const map = new Map<number, string>();
    for (const f of data?.files ?? []) {
      if (f.uploaderId !== null) map.set(f.uploaderId, f.uploaderName ?? "Former member");
    }
    return [...map.entries()];
  }, [data]);

  const visibleFiles = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    return (data?.files ?? []).filter((f) => {
      if (term && !f.name.toLowerCase().includes(term)) return false;
      if (filters.uploader !== "all" && String(f.uploaderId) !== filters.uploader) return false;
      const day = f.uploadedAt.slice(0, 10);
      if (filters.from && day < filters.from) return false;
      if (filters.to && day > filters.to) return false;
      if (filters.integrity !== "all" && f.integrityStatus !== filters.integrity) return false;
      return true;
    });
  }, [data, filters]);

  const filtersActive = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const deleteFile = useMutation({
    mutationFn: async (file: RoomFile) => {
      const res = await fetch(`/api/files/${file.id}`, { method: "DELETE", credentials: "same-origin" });
      if (!res.ok) throw new Error(await readError(res));
    },
    onSuccess: (_data, file) => toast.success(`${file.name} was deleted.`),
    onError: (err) => toast.error(err.message),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  async function download(file: RoomFile) {
    setDownloadingId(file.id);
    try {
      const res = await fetch(`/api/files/${file.id}/download`, { credentials: "same-origin" });
      if (!res.ok) throw new Error(await readError(res));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`${file.name} verified and downloaded.`);
      void queryClient.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The download failed. Please try again.");
      void queryClient.invalidateQueries({ queryKey });
    } finally {
      setDownloadingId(null);
    }
  }

  const uploadButton = data?.isMember ? (
    <Button size="sm" onClick={() => setUploadOpen(true)}>
      <Upload className="size-4" aria-hidden="true" />
      Upload file
    </Button>
  ) : null;

  let body;
  if (isLoading) {
    body = <LoadingState variant="table" count={4} />;
  } else if (isError || !data) {
    body = (
      <ErrorState
        title="Files unavailable"
        message={error instanceof Error ? error.message : "We could not load the files. Try again."}
        onRetry={() => void refetch()}
      />
    );
  } else if (data.files.length === 0) {
    body = (
      <EmptyState
        icon={FileText}
        title="No files in this room yet"
        description={
          data.isMember
            ? "Upload the first file to share it with everyone in this room."
            : "Files added by room members will appear here."
        }
      />
    );
  } else {
    body = (
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div className="relative xl:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                aria-label="Search files by name"
                placeholder="Search by file name"
                className="pl-9"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              />
            </div>
            <Select value={filters.uploader} onValueChange={(v) => setFilters((f) => ({ ...f, uploader: v }))}>
              <SelectTrigger aria-label="Filter by uploader">
                <SelectValue placeholder="Uploader" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All uploaders</SelectItem>
                {uploaders.map(([id, name]) => (
                  <SelectItem key={id} value={String(id)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.integrity} onValueChange={(v) => setFilters((f) => ({ ...f, integrity: v }))}>
              <SelectTrigger aria-label="Filter by integrity status">
                <SelectValue placeholder="Integrity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any integrity status</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="failed">Failed check</SelectItem>
                <SelectItem value="unchecked">Not yet checked</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <div className="grid flex-1 gap-1">
                <Label htmlFor="file-from" className="text-xs text-muted-foreground">From</Label>
                <Input id="file-from" type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
              </div>
              <div className="grid flex-1 gap-1">
                <Label htmlFor="file-to" className="text-xs text-muted-foreground">To</Label>
                <Input id="file-to" type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
              </div>
            </div>
          </div>

          {visibleFiles.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p className="font-medium">No files match these filters.</p>
              <Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
                <X className="size-4" aria-hidden="true" />
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead className="hidden md:table-cell">Uploaded by</TableHead>
                    <TableHead className="hidden lg:table-cell">Uploaded</TableHead>
                    <TableHead>Integrity</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleFiles.map((file) => {
                    const canDelete = data.canManage || file.uploaderId === data.currentUserId;
                    return (
                      <TableRow key={file.id} className="transition-colors hover:bg-accent/40">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                              <FileText className="size-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <p className="break-all font-medium">{file.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {formatBytes(file.size)} · <span title={file.sha256} className="font-mono">SHA-256 {file.sha256.slice(0, 12)}…</span>
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground md:table-cell">{file.uploaderName ?? "Former member"}</TableCell>
                        <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(file.uploadedAt)}</TableCell>
                        <TableCell>
                          <IntegrityBadge status={file.integrityStatus} />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Download ${file.name}`}
                              disabled={downloadingId === file.id}
                              onClick={() => void download(file)}
                            >
                              <Download className="size-4" aria-hidden="true" />
                              <span className="hidden sm:inline">Download</span>
                            </Button>
                            {canDelete ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Delete ${file.name}`}
                                onClick={() => setDeleteTarget(file)}
                              >
                                <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {filtersActive && visibleFiles.length > 0 ? (
            <Button variant="link" size="sm" className="px-0" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </Button>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Section
        title="Files"
        description="Everything shared in this room. Each download is checked against its SHA-256 fingerprint."
        actions={uploadButton}
      >
        {body}
      </Section>

      <UploadDialog roomId={roomId} open={uploadOpen} onOpenChange={setUploadOpen} />

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The file is removed from the room and from storage. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) deleteFile.mutate(deleteTarget);
                setDeleteTarget(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
