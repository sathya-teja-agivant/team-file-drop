import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, FileText, FolderKanban, HardDrive, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { FadeIn, Pressable, Stagger, StaggerItem } from "@/components/motion";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { StatCard } from "@/components/layout/StatCard";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useUser } from "@/lib/auth";

type DashboardData = {
  totals: { roomCount: number; fileCount: number; totalBytes: number; memberCount: number };
  rooms: {
    id: number;
    name: string;
    description: string;
    adminId: number | null;
    adminName: string | null;
    memberCount: number;
    fileCount: number;
  }[];
  recentFiles: {
    id: number;
    name: string;
    size: number;
    uploadedAt: string;
    roomId: number;
    roomName: string;
    uploaderName: string | null;
  }[];
  recentActivity: {
    id: number;
    action: string;
    detail: string;
    createdAt: string;
    roomName: string | null;
    actorName: string | null;
  }[];
};

const ACTION_LABELS: Record<string, string> = {
  upload: "Uploaded a file",
  file_uploaded: "Uploaded a file",
  download: "Downloaded a file",
  file_downloaded: "Downloaded a file",
  delete: "Deleted a file",
  file_deleted: "Deleted a file",
  member_add: "Added a member",
  member_remove: "Removed a member",
};

const roomsChartConfig = {
  files: { label: "Files", color: "hsl(var(--chart-1))" },
  members: { label: "Members", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

function roomColor(index: number) {
  return `hsl(var(--chart-${(index % 5) + 1}))`;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetch("/api/dashboard", { credentials: "same-origin" });
  if (!res.ok) throw new Error("We could not load your dashboard.");
  return (await res.json()) as DashboardData;
}

function RoomsChart({ rooms }: { rooms: DashboardData["rooms"] }) {
  const data = rooms.map((room) => ({
    name: room.name.length > 14 ? `${room.name.slice(0, 13)}…` : room.name,
    files: room.fileCount,
    members: room.memberCount,
  }));
  return (
    <ChartContainer config={roomsChartConfig} className="h-72 w-full">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="files" fill="var(--color-files)" radius={[6, 6, 0, 0]} />
        <Bar dataKey="members" fill="var(--color-members)" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

function FilesShareChart({ rooms }: { rooms: DashboardData["rooms"] }) {
  const data = rooms.map((room, index) => ({
    name: room.name,
    value: room.fileCount,
    fill: roomColor(index),
  }));
  const config = Object.fromEntries(
    rooms.map((room, index) => [room.name, { label: room.name, color: roomColor(index) }]),
  ) satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="mx-auto h-72 w-full">
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={62}
          outerRadius={100}
          paddingAngle={3}
          strokeWidth={0}
        >
          {data.map((entry) => (
            <Cell key={entry.name} fill={entry.fill} />
          ))}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}

export default function Index() {
  const user = useUser();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboard,
  });

  if (!user) return null;

  const firstName = user.name.split(" ")[0];

  return (
    <PageContainer>
      <FadeIn>
        <PageHeader
          title={`Welcome back, ${firstName}`}
          description="Your project rooms, recent files and activity at a glance."
        />
      </FadeIn>

      {isLoading ? (
        <LoadingState variant="cards" count={4} />
      ) : isError || !data ? (
        <ErrorState
          title="Dashboard unavailable"
          message="We could not load your dashboard. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StaggerItem>
              <StatCard label="Project rooms" value={data.totals.roomCount} icon={FolderKanban} />
            </StaggerItem>
            <StaggerItem>
              <StatCard label="Files" value={data.totals.fileCount} icon={FileText} />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Storage used"
                value={formatBytes(data.totals.totalBytes)}
                icon={HardDrive}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard label="People in your rooms" value={data.totals.memberCount} icon={Users} />
            </StaggerItem>
          </Stagger>

          {data.rooms.length > 0 ? (
            <FadeIn className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Files and members by room</CardTitle>
                  <CardDescription>How much each room holds and who is in it.</CardDescription>
                </CardHeader>
                <CardContent>
                  <RoomsChart rooms={data.rooms} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>File share by room</CardTitle>
                  <CardDescription>Where your files live.</CardDescription>
                </CardHeader>
                <CardContent>
                  <FilesShareChart rooms={data.rooms} />
                  <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                    {data.rooms.map((room, index) => (
                      <span key={room.id} className="inline-flex items-center gap-1.5">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: roomColor(index) }}
                          aria-hidden="true"
                        />
                        {room.name}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </FadeIn>
          ) : null}

          <Section title="Project rooms" description="Rooms you can open and share files in.">
            {data.rooms.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="You are not in any rooms yet"
                description="Ask a Super Admin or a Room Admin to add you to a project room. Once you are in, its files appear here."
              />
            ) : (
              <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.rooms.map((room, index) => (
                  <StaggerItem key={room.id}>
                    <Pressable>
                      <Card className="h-full overflow-hidden transition-shadow hover:shadow-md">
                        <div className="h-1.5" style={{ backgroundColor: roomColor(index) }} />
                        <CardContent className="flex h-full flex-col gap-4 p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                                <FolderKanban className="size-4" aria-hidden="true" />
                              </div>
                              <h3 className="truncate font-semibold">{room.name}</h3>
                            </div>
                            <Badge variant={room.adminId === user.id ? "default" : "secondary"}>
                              {room.adminId === user.id ? "Room Admin" : "Member"}
                            </Badge>
                          </div>
                          <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                            {room.description || "No description yet."}
                          </p>
                          <div className="mt-auto flex items-center justify-between border-t pt-3 text-sm text-muted-foreground">
                            <span>
                              {room.memberCount} {room.memberCount === 1 ? "member" : "members"} ·{" "}
                              {room.fileCount} {room.fileCount === 1 ? "file" : "files"}
                            </span>
                            <ArrowRight className="size-4 text-primary" aria-hidden="true" />
                          </div>
                        </CardContent>
                      </Card>
                    </Pressable>
                  </StaggerItem>
                ))}
              </Stagger>
            )}
          </Section>

          <div className="grid gap-8 lg:grid-cols-5">
            <FadeIn className="lg:col-span-3">
              <Section
                title="Recent files"
                description="The five newest uploads across your rooms."
              >
                {data.recentFiles.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No files yet"
                    description="Files uploaded to your rooms will appear here."
                  />
                ) : (
                  <Card>
                    <CardContent className="divide-y p-0">
                      {data.recentFiles.map((file) => (
                        <div key={file.id} className="flex items-center gap-3 px-4 py-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent">
                            <FileText className="size-4 text-primary" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{file.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {file.roomName} · {file.uploaderName ?? "Unknown"} ·{" "}
                              {formatDate(file.uploadedAt)}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {formatBytes(file.size)}
                          </span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </Section>
            </FadeIn>

            <FadeIn className="lg:col-span-2">
              <Section
                title="Recent activity"
                description="The latest uploads, downloads and membership changes."
              >
                {data.recentActivity.length === 0 ? (
                  <EmptyState
                    icon={Activity}
                    title="No activity yet"
                    description="Uploads, downloads and membership changes will be listed here."
                  />
                ) : (
                  <Card>
                    <CardContent className="divide-y p-0">
                      {data.recentActivity.map((entry) => (
                        <div key={entry.id} className="space-y-1 px-4 py-3">
                          <p className="text-sm font-medium">
                            {ACTION_LABELS[entry.action] ?? entry.action}
                            {entry.detail ? (
                              <span className="font-normal text-muted-foreground"> · {entry.detail}</span>
                            ) : null}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {entry.actorName ?? "Unknown"}
                            {entry.roomName ? ` · ${entry.roomName}` : ""} · {formatDate(entry.createdAt)}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </Section>
            </FadeIn>
          </div>
        </>
      )}
    </PageContainer>
  );
}
