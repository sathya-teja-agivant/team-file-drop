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

const ACTION_META: Record<string, { label: string; icon: typeof Upload }> = {
  upload: { label: "Uploaded a file", icon: Upload },
  download: { label: "Downloaded a file", icon: Download },
  delete: { label: "Deleted a file", icon: Trash2 },
  member_add: { label: "Added a member", icon: UserPlus },
  member_remove: { label: "Removed a member", icon: UserMinus },
};

function matchesFilter(action: string, filter: FilterValue) {
  if (filter === "all") return true;
  if (filter === "member") return action.startsWith("member");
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

  return (
    <PageContainer>
      <PageHeader
        title="Activity"
        description="Uploads, downloads, deletions and membership changes in the rooms you can see."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by action">
          {FILTERS.map((item) => (
            <Button
              key={item.value}
              size="sm"
              variant={filter === item.value ? "default" : "outline"}
              aria-pressed={filter === item.value}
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
          className="sm:w-64"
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
        <Card>
          <CardContent className="divide-y p-0">
            {visible.map((entry) => {
              const meta = ACTION_META[entry.action] ?? { label: entry.action, icon: FileText };
              const Icon = meta.icon;
              return (
                <div key={entry.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{meta.label}</p>
                      {entry.roomName ? <Badge variant="secondary">{entry.roomName}</Badge> : null}
                    </div>
                    {entry.detail ? (
                      <p className="truncate text-sm text-muted-foreground">{entry.detail}</p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {entry.actorName ?? "Unknown"} · {formatDate(entry.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}
