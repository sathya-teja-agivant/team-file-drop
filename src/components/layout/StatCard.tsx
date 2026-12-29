/**
 * One headline number: a label, a big value, an optional note, an optional icon.
 * Put them in a grid at the top of a dashboard.
 *
 *   <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
 *     <StatCard label="Active consultants" value="42" hint="+3 this week" icon={Users} />
 *   </div>
 */
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
}) {
  return (
    <Card className="relative overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="brand-edge absolute inset-x-0 top-0 h-1" aria-hidden="true" />
      <CardContent className="flex items-start justify-between gap-4 p-5 pt-6">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-3xl font-semibold tracking-tight text-brand-gradient">{value}</p>
          {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {Icon ? (
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary shadow-[inset_0_-1px_0_0_rgba(14,14,44,0.08)]">
            <Icon className="size-5" aria-hidden="true" />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
