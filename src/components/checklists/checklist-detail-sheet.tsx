import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Gauge,
  User,
} from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ChecklistView } from "@/lib/checklists";
import { EMPTY_VALUE } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 break-words text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

export function ChecklistDetailSheet({
  view,
  onOpenChange,
}: {
  view: ChecklistView | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={Boolean(view)} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-xl">
        {view && (
          <>
            <SheetHeader className="border-b border-border/60 pb-4">
              <SheetTitle className="flex items-center gap-2">
                <ClipboardList className="size-5 text-primary" aria-hidden="true" />
                Detalhe do checklist
              </SheetTitle>
              <SheetDescription>
                {view.machineLabel} · {view.dateLabel}
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-5 px-4 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                    view.statusChip,
                  )}
                >
                  <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                  {view.statusLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {view.modeLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-lg border border-border/70 bg-background/40 p-4">
                <Meta label="Operador" value={view.operatorLabel} />
                <Meta
                  label="Data"
                  value={
                    view.dateLabel === EMPTY_VALUE
                      ? EMPTY_VALUE
                      : `${view.dateLabel} ${view.startedAtLabel !== EMPTY_VALUE ? `· início ${view.startedAtLabel}` : ""}`
                  }
                />
                <Meta label="Horímetro inicial" value={view.startHorimeterLabel} />
                <Meta label="Horímetro final" value={view.endHorimeterLabel} />
              </div>

              {view.summary && (
                <p className="rounded-lg border border-border/70 bg-background/40 p-4 text-sm leading-relaxed text-muted-foreground">
                  {view.summary}
                </p>
              )}

              <section aria-label="Itens registrados na época">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                    Itens registrados ({view.items.length})
                  </h3>
                </div>
                {view.items.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {view.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-card px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium leading-snug text-foreground">
                            {item.name}
                          </p>
                          {item.observation && (
                            <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
                              {item.observation}
                            </p>
                          )}
                        </div>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                            item.statusChip,
                          )}
                        >
                          {item.statusKey === "ok" ? (
                            <CheckCircle2 className="size-3" aria-hidden="true" />
                          ) : item.statusKey === "critico" ? (
                            <AlertTriangle className="size-3" aria-hidden="true" />
                          ) : null}
                          {item.statusLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 rounded-md border border-dashed border-border/80 px-4 py-5 text-center text-sm text-muted-foreground">
                    Nenhum item foi registrado neste checklist na época.
                  </p>
                )}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
