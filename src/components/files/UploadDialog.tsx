import { useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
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

const MAX_BYTES = 25 * 1024 * 1024;

type Uploaded = { name: string; size: number; sha256: string };

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { message?: string; statusMessage?: string } | null;
  return body?.message ?? body?.statusMessage ?? "The upload failed. Please try again.";
}

export function UploadDialog({ roomId, open, onOpenChange }: { roomId: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<Uploaded | null>(null);

  function reset() {
    setFile(null);
    setError(null);
    setResult(null);
  }

  function handleOpenChange(next: boolean) {
    if (uploading) return;
    if (!next) reset();
    onOpenChange(next);
  }

  function handlePick(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setError(null);
    setResult(null);
    if (picked && picked.size > MAX_BYTES) {
      setFile(null);
      setError("Files must be 25 MB or smaller.");
      return;
    }
    setFile(picked);
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ name: file.name, type: file.type || "application/octet-stream" });
      const res = await fetch(`/api/rooms/${roomId}/files?${params.toString()}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      });
      if (!res.ok) throw new Error(await readError(res));
      const data = (await res.json()) as Uploaded;
      setResult(data);
      toast.success(`${data.name} uploaded.`);
      void queryClient.invalidateQueries({ queryKey: ["room-files", roomId] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload a file</DialogTitle>
          <DialogDescription>
            Any file type up to 25 MB. It is stored privately and fingerprinted with SHA-256.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-600">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Upload complete
            </div>
            <p className="break-all text-sm font-medium">{result.name}</p>
            <div>
              <p className="text-xs text-muted-foreground">SHA-256 fingerprint</p>
              <p className="break-all font-mono text-xs">{result.sha256}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="file-input">File</Label>
            <Input id="file-input" type="file" onChange={handlePick} disabled={uploading} />
            {file ? (
              <p className="text-xs text-muted-foreground">
                {file.name} · {(file.size / 1024).toFixed(1)} KB
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <Button onClick={() => handleOpenChange(false)}>Done</Button>
          ) : (
            <>
              <Button variant="outline" disabled={uploading} onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button disabled={!file || uploading} onClick={() => void handleUpload()}>
                {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                {uploading ? "Uploading…" : "Upload"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
