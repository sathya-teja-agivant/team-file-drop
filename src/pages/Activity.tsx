import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity as ActivityIcon,
  Download,
  FileText,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/layout/StatCard";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";

type ActivityEntry = {
  id: number;
  action: string;
  detail: string;
  createdAt: string;
  fileId: number | null;
  roomId: number | null;
  roomName: string | null;
  actorName: string | null;
};

const FILTERS = [
  { value: "all", label: "All" },
  { value: "upload", label: "Uploads" },
  { value: "download", label: "Downloads" },
  { value: "delete", label: "Deletions" },
  { value: "member", label: "Membership" },
] as const;

type FilterValue = (typeof FILTERS)[number]["value"];

const ACTION_META: Record<string, { label: string; icon: typeof Upload; tone: string }> = {
  upload: { label: "Uploaded a file", icon: Upload, tone: "bg-primary/10 text-primary ring-primary/15" },
  file_uploaded: { label: "Uploaded a file", icon: Upload, tone: "bg-primary/10 text-primary ring-primary/15" },
  download: { label: "Downloaded a file", icon: Download, tone: "bg-secondary/10 text-secondary ring-secondary/20" },
  file_downloaded: { label: "Downloaded a file", icon: Download, tone: "bg-secondary/10 text-secondary ring-secondary/20" },
  delete: { label: "Deleted a file", icon: Trash2, tone: "bg-destructive/10 text-destructive ring-destructive/20" },
  file_deleted: { label: "Deleted a file", icon: Trash2, tone: "bg-destructive/10 text-destructive ring-destructive/20" },
  member_add: {
    label: "Added a member",
    icon: UserPlus,
    tone: "bg-[var(--feedback-success)]/10 text-[var(--feedback-success)] ring-[var(--feedback-success)]/20",
  },
  member_remove: { label: "Removed a member", icon: UserMinus, tone: "bg-amber-500/10 text-amber-700 ring-amber-500/20" },
};

function matchesFilter(action: string, filter: FilterValue) {
  if (filter === "all") return true;
  if (filter === "member") return action.startsWith("member");
  if (filter === "upload") return action === "upload" || action === "file_uploaded";
  if (filter === "download") return action === "download" || action === "file_downloaded";
  if (filter === "delete") return action === "delete" || action === "file_deleted";
  return action === filter;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

async function fetchActivity(): Promise<ActivityEntry[]> {
  const res = await fetch("/api/activity", { credentials: "same-origin" });
  if (!res.ok) throw new Error("We could not load the activity log.");
  return (await res.json()) as ActivityEntry[];
}

export default function Activity() {
  const [filter, setFilter] = useState<FilterValue>("all");
  const [query, setQuery] = useState("");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["activity"],
    queryFn: fetchActivity,
  });

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data ?? []).filter((entry) => {
      if (!matchesFilter(entry.action, filter)) return false;
      if (!needle) return true;
      return [entry.detail, entry.actorName, entry.roomName]
        .some((value) => value?.toLowerCase().includes(needle));
    });
  }, [data, filter, query]);

  const clearFilters = () => {
    setFilter("all");
    setQuery("");
  };

  const uploadCount = (data ?? []).filter((entry) => matchesFilter(entry.action, "upload")).length;
  const downloadCount = (data ?? []).filter((entry) => matchesFilter(entry.action, "download")).length;
  const memberCount = (data ?? []).filter((entry) => matchesFilter(entry.action, "member")).length;

  return (
    <PageContainer>
      <FadeIn>
        <PageHeader
          title="Activity"
          description="Uploads, downloads, deletions and membership changes in the rooms you can see."
        />
      </FadeIn>

      {data && data.length > 0 ? (
        <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StaggerItem>
            <StatCard label="Total events" value={data.length} icon={ActivityIcon} />
          </StaggerItem>
          <StaggerItem>
            <StatCard label="Uploads" value={uploadCount} icon={Upload} />
          </StaggerItem>
          <StaggerItem>
            <StatCard label="Downloads" value={downloadCount} icon={Download} />
          </StaggerItem>
          <StaggerItem>
            <StatCard label="Membership changes" value={memberCount} icon={UserPlus} />
          </StaggerItem>
        </Stagger>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by action">
          {FILTERS.map((item) => (
            <Button
              key={item.value}
              size="sm"
              variant={filter === item.value ? "default" : "outline"}
              aria-pressed={filter === item.value}
              className={`shrink-0 rounded-full transition-all duration-200 ${
                filter === item.value ? "btn-press" : ""
              }`}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <Input
          type="search"
          placeholder="Search activity"
          aria-label="Search activity"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="field-focus lg:w-72"
        />
      </div>

      {isLoading ? (
        <LoadingState variant="list" count={6} />
      ) : isError || !data ? (
        <ErrorState
          title="Activity unavailable"
          message="We could not load the activity log. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      ) : data.length === 0 ? (
        <EmptyState
          icon={ActivityIcon}
          title="No activity yet"
          description="Uploads, downloads, deletions and membership changes will be listed here."
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={ActivityIcon}
          title="No matching activity"
          description="No entries match the current filter or search."
          action={
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <FadeIn>
          <Card className="relative overflow-hidden">
            <div className="brand-edge absolute inset-x-0 top-0 h-1" aria-hidden="true" />
            <CardContent className="p-0 pt-1">
              <ol className="relative divide-y">
                {visible.map((entry) => {
                  const meta = ACTION_META[entry.action] ?? {
                    label: entry.action,
                    icon: FileText,
                    tone: "bg-accent text-primary ring-border",
                  };
                  const Icon = meta.icon;
                  return (
                    <li
                      key={entry.id}
                      className="flex items-start gap-4 px-4 py-4 transition-colors duration-200 hover:bg-muted/40 sm:px-5"
                    >
                      <div
                        className={`flex size-10 shrink-0 items-center justify-center rounded-full shadow-[inset_0_-1px_0_0_rgba(14,14,44,0.08)] ring-1 ${meta.tone}`}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold">{meta.label}</p>
                          {entry.roomName ? <Badge variant="secondary">{entry.roomName}</Badge> : null}
                        </div>
                        {entry.detail ? (
                          <p className="truncate text-sm text-muted-foreground">{entry.detail}</p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">
                          {entry.actorName ?? "Unknown"} · {formatDate(entry.createdAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>
        </FadeIn>
      )}
    </PageContainer>
  );
}
