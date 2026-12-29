import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { CheckCircle2, Copy, FileText, Loader2, RotateCcw, ShieldAlert, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const MAX_BYTES = 25 * 1024 * 1024;
const FALLBACK_ERROR = "The upload failed. Please try again.";

type Uploaded = { name: string; size: number; sha256: string };

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseErrorBody(text: string) {
  try {
    const body = JSON.parse(text) as { message?: string; statusMessage?: string } | null;
    return body?.message ?? body?.statusMessage ?? FALLBACK_ERROR;
  } catch {
    return FALLBACK_ERROR;
  }
}

function sendFile(url: string, file: File, onProgress: (fraction: number) => void) {
  return new Promise<Uploaded>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText) as Uploaded);
      } else {
        reject(new Error(parseErrorBody(xhr.responseText)));
      }
    };
    xhr.onerror = () => reject(new Error("Network error. Check your connection and try again."));
    xhr.send(file);
  });
}

const swap = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.2 },
};

export function UploadDialog({
  roomId,
  open,
  onOpenChange,
}: {
  roomId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<Uploaded | null>(null);

  function reset() {
    setFile(null);
    setError(null);
    setResult(null);
    setProgress(0);
    setDragging(false);
  }

  function handleOpenChange(next: boolean) {
    if (uploading) return;
    if (!next) reset();
    onOpenChange(next);
  }

  function choose(picked: File | null) {
    setError(null);
    setResult(null);
    setProgress(0);
    if (picked && picked.size > MAX_BYTES) {
      setFile(null);
      setError("Files must be 25 MB or smaller.");
      return;
    }
    setFile(picked);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    choose(event.dataTransfer.files[0] ?? null);
  }

  function handleZoneKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setError(null);
    setProgress(0);
    try {
      const params = new URLSearchParams({ name: file.name, type: file.type || "application/octet-stream" });
      const data = await sendFile(`/api/rooms/${roomId}/files?${params.toString()}`, file, setProgress);
      setProgress(1);
      setResult(data);
      toast.success(`${data.name} uploaded.`);
      void queryClient.invalidateQueries({ queryKey: ["room-files", roomId] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : FALLBACK_ERROR);
    } finally {
      setUploading(false);
    }
  }

  async function copyFingerprint() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.sha256);
      toast.success("Fingerprint copied.");
    } catch {
      toast.error("Could not copy the fingerprint.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg overflow-hidden p-0">
        <div className="border-b bg-gradient-to-b from-accent/60 to-background px-6 pb-5 pt-6">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Upload className="size-5" aria-hidden="true" />
            </div>
            <DialogTitle className="pt-1 text-xl">Upload a file</DialogTitle>
            <DialogDescription>
              Any file type up to 25 MB. It is stored privately and fingerprinted with SHA-256.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="px-6 py-5">
          <AnimatePresence mode="wait" initial={false}>
            {result ? (
              <motion.div key="success" className="space-y-4" {...swap}>
                <div className="flex flex-col items-center gap-3 text-center">
                  <motion.div
                    className="flex size-14 items-center justify-center rounded-full bg-[var(--feedback-success)]/10 text-[var(--feedback-success)]"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 18 }}
                  >
                    <CheckCircle2 className="size-7" aria-hidden="true" />
                  </motion.div>
                  <div>
                    <p className="font-semibold">Upload complete</p>
                    <p className="break-all text-sm text-muted-foreground">{result.name}</p>
                  </div>
                </div>
                <div className="space-y-2 rounded-xl border bg-muted/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">SHA-256 fingerprint</p>
                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => void copyFingerprint()}>
                      <Copy className="size-3.5" aria-hidden="true" />
                      Copy
                    </Button>
                  </div>
                  <p className="break-all font-mono text-xs leading-relaxed">{result.sha256}</p>
                </div>
              </motion.div>
            ) : file ? (
              <motion.div key="file" className="space-y-4" {...swap}>
                <div className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <FileText className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBytes(file.size)} · {file.type || "Unknown type"}
                    </p>
                  </div>
                  {!uploading ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove selected file"
                      onClick={() => choose(null)}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>

                {uploading ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        Uploading and fingerprinting…
                      </span>
                      <span className="font-medium tabular-nums text-foreground">{Math.round(progress * 100)}%</span>
                    </div>
                    <Progress value={progress * 100} className="h-2" />
                  </div>
                ) : null}

                {error ? (
                  <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-destructive">Upload failed</p>
                      <p className="text-sm text-muted-foreground">{error}</p>
                    </div>
                  </div>
                ) : null}
              </motion.div>
            ) : (
              <motion.div key="drop" className="space-y-4" {...swap}>
                <input
                  ref={inputRef}
                  id="file-input"
                  type="file"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(event) => choose(event.target.files?.[0] ?? null)}
                />
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Choose a file to upload, or drop it here"
                  onClick={() => inputRef.current?.click()}
                  onKeyDown={handleZoneKey}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  className={cn(
                    "group flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all duration-200",
                    "hover:border-primary/60 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    dragging ? "scale-[1.01] border-primary bg-accent/60" : "border-border",
                  )}
                >
                  <div
                    className={cn(
                      "flex size-12 items-center justify-center rounded-full bg-accent text-primary transition-transform duration-200 group-hover:-translate-y-0.5",
                      dragging && "-translate-y-1",
                    )}
                  >
                    <Upload className="size-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      {dragging ? "Drop to select" : "Drag a file here, or click to browse"}
                    </p>
                    <p className="text-xs text-muted-foreground">Max 25 MB · any file type</p>
                  </div>
                </div>
                {error ? (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <DialogFooter className="border-t bg-muted/30 px-6 py-4">
          {result ? (
            <Button onClick={() => handleOpenChange(false)}>Done</Button>
          ) : (
            <>
              <Button variant="outline" disabled={uploading} onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              {file && !uploading && error ? (
                <Button onClick={() => void handleUpload()}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Try again
                </Button>
              ) : (
                <Button disabled={!file || uploading} onClick={() => void handleUpload()}>
                  {uploading ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="size-4" aria-hidden="true" />
                  )}
                  {uploading ? "Uploading…" : "Upload"}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
