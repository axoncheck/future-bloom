import { useMemo, useState } from "react";
import { ClipboardList, Fuel, History, Wrench } from "lucide-react";

import {
  EMPTY_VALUE,
  formatLogDate,
  formatTime,
  metaFor,
  ORDER_PRIORITY_META,
  ORDER_STATUS_LABELS,
  LOG_STATUS_META,
} from "@/lib/dashboard";
import type { HistoryKind, MachineHistoryEntry } from "@/lib/machines";
import { cn } from "@/lib/utils";

type Filter = "all" | HistoryKind;

const FILTERS: { key: Filter; label: string; icon: typeof History }[] = [
  { key: "all", label: "Tudo", icon: History },
  { key: "checklist", label: "Checklists", icon: ClipboardList },
  { key: "diesel", label: "Diesel", icon: Fuel },
  { key: "os", label: "OS", icon: Wrench },
];

const KIND_ICON: Record<HistoryKind, typeof ClipboardList> = {
  checklist: ClipboardList,
  diesel: Fuel,
  os: Wrench,
};

const KIND_LABEL: Record<HistoryKind, string> = {
  checklist: "Checklist",
  diesel: "Abastecimento",
  os: "Ordem de serviço",
};

function entryDateLabel(entry: MachineHistoryEntry, timeZone: string): string {
  if (!entry.at) return EMPTY_VALUE;
  const date = formatLogDate(entry.at, timeZone);
  const time = formatTime(entry.at, timeZone);
  return time === EMPTY_VALUE ? date : `${date} · ${time}`;
}

function EntryMeta({ entry }: { entry: MachineHistoryEntry }) {
  if (entry.kind === "checklist") {
    const meta = metaFor(LOG_STATUS_META, entry.status);
    return (
      <span
        className={cn(
          "shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium",
          meta.chip,
        )}
      >
        {meta.label}
      </span>
    );
  }
  if (entry.kind === "os") {
    const statusLabel = entry.status
      ? (ORDER_STATUS_LABELS[entry.status] ?? entry.status)
      : EMPTY_VALUE;
    const priority = metaFor(ORDER_PRIORITY_META, entry.priority);
    return (
      <span className="flex shrink-0 flex-wrap justify-end gap-1">
        <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground">
          {statusLabel}
        </span>
        <span
          className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", priority.chip)}
        >
          {priority.label}
        </span>
      </span>
    );
  }
  return null;
}

export function MachineHistory({
  entries,
  timeZone,
}: {
  entries: MachineHistoryEntry[];
  timeZone: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: entries.length,
      checklist: 0,
      diesel: 0,
      os: 0,
    };
    for (const entry of entries) result[entry.kind] += 1;
    return result;
  }, [entries]);

  const visible = useMemo(
    () => (filter === "all" ? entries : entries.filter((entry) => entry.kind === filter)),
    [entries, filter],
  );

  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar histórico">
        {FILTERS.map(({ key, label, icon: Icon }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={active}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                active
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-background/40 text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
              <span className="tabular-nums opacity-80">{counts[key]}</span>
            </button>
          );
        })}
      </div>

      {visible.length > 0 ? (
        <ol className="mt-4 space-y-0">
          {visible.map((entry) => {
            const Icon = KIND_ICON[entry.kind];
            return (
              <li key={entry.id} className="relative flex gap-3 pb-5 last:pb-0">
                <span
                  className="absolute bottom-0 left-[15px] top-7 w-px bg-border/70 last:hidden"
                  aria-hidden="true"
                />
                <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-primary">
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {KIND_LABEL[entry.kind]}
                    </p>
                    <EntryMeta entry={entry} />
                  </div>
                  <p className="mt-0.5 text-sm font-medium leading-snug text-foreground">
                    {entry.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {entryDateLabel(entry, timeZone)}
                  </p>
                  <ul className="mt-1.5 space-y-0.5 text-xs leading-relaxed text-muted-foreground">
                    {entry.lines.map((line, index) => (
                      <li key={`${entry.id}-${index}`} className="break-words">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-4 rounded-md border border-border/70 bg-background/40 px-3 py-3 text-sm text-muted-foreground">
          Nenhum registro neste filtro.
        </p>
      )}
    </div>
  );
}
