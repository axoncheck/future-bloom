import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock3,
  Gauge,
  History,
  Info,
  ListChecks,
  ShieldAlert,
  User,
} from "lucide-react";

import type {
  ChecklistLogView,
  ChecklistProblemView,
  MachineChecklistView,
  MachineChecklistModeKey,
} from "@/lib/machine-checklist";
import { cn } from "@/lib/utils";

function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        className,
      )}
    >
      {children}
    </span>
  );
}

function modePillClass(modeKey: MachineChecklistModeKey): string {
  return modeKey === "custom"
    ? "border-primary/30 bg-primary/10 text-primary"
    : "border-info/25 bg-info/10 text-info";
}

function MetaValue({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof User;
  label: string;
  value: string;
  hint?: string | null;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="break-words">{label}</span>
      </dt>
      <dd className="mt-1 break-words text-sm font-medium tabular-nums text-foreground">{value}</dd>
      {hint && <dd className="mt-0.5 break-words text-[11px] text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function ChecklistSection({
  icon: Icon,
  title,
  count,
  description,
  children,
}: {
  icon: typeof Info;
  title: string;
  count?: number;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border/70 bg-background/30 p-4">
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
            {title}
            {count !== undefined && (
              <span className="rounded-full border border-border bg-muted/60 px-1.5 py-0.5 font-display text-[11px] font-semibold leading-none tabular-nums text-muted-foreground">
                {count}
              </span>
            )}
          </h3>
          {description && (
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;
}

function ItemsList({ log }: { log: ChecklistLogView }) {
  if (log.items.length === 0) {
    return <EmptyLine>Nenhum item conferido ainda.</EmptyLine>;
  }
  return (
    <ul className="space-y-1.5">
      {log.items.map((item) => (
        <li
          key={item.id}
          className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-background/40 px-2.5 py-2"
        >
          <div className="min-w-0">
            <p className="break-words text-xs font-medium leading-snug text-foreground">
              {item.name}
            </p>
            {item.observation && (
              <p className="mt-0.5 break-words text-[11px] leading-relaxed text-muted-foreground">
                {item.observation}
              </p>
            )}
          </div>
          <Pill className={item.statusChip}>{item.statusLabel}</Pill>
        </li>
      ))}
    </ul>
  );
}

function ProblemList({ problems }: { problems: ChecklistProblemView[] }) {
  if (problems.length === 0) {
    return <EmptyLine>Sem problemas registrados.</EmptyLine>;
  }
  return (
    <ul className="space-y-1.5">
      {problems.map((problem) => (
        <li
          key={problem.id}
          className="rounded-md border border-destructive/20 bg-destructive/[0.045] px-2.5 py-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="flex min-w-0 items-start gap-1.5 text-xs font-medium leading-snug text-foreground">
              {problem.source === "item" ? (
                <CircleAlert
                  className="mt-0.5 size-3.5 shrink-0 text-destructive"
                  aria-hidden="true"
                />
              ) : (
                <ShieldAlert
                  className="mt-0.5 size-3.5 shrink-0 text-destructive"
                  aria-hidden="true"
                />
              )}
              <span className="break-words">{problem.title}</span>
            </p>
            <span className="flex shrink-0 flex-wrap justify-end gap-1">
              <Pill className={problem.severityChip}>{problem.severityLabel}</Pill>
              {problem.source === "alert" && (
                <Pill className="border-border bg-muted/60 text-muted-foreground">
                  {problem.statusLabel}
                </Pill>
              )}
            </span>
          </div>
          {problem.detail && (
            <p className="mt-1 break-words text-[11px] leading-relaxed text-muted-foreground">
              {problem.detail}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function PendingList({ log, compact = false }: { log: ChecklistLogView; compact?: boolean }) {
  if (log.pendingMandatoryItems.length === 0) {
    return (
      <EmptyLine>
        {log.modeKey === "free"
          ? "Modo livre não possui itens obrigatórios."
          : "Nenhuma pendência obrigatória."}
      </EmptyLine>
    );
  }
  if (compact) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        {log.pendingMandatoryItems.map((item) => `${item.order}. ${item.name}`).join(" · ")}
      </p>
    );
  }
  return (
    <ul className="space-y-1.5">
      {log.pendingMandatoryItems.map((item) => (
        <li
          key={item.id}
          className="flex items-center gap-2 rounded-md border border-primary/20 bg-primary/[0.04] px-2.5 py-1.5 text-xs text-foreground"
        >
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-display text-[10px] font-semibold tabular-nums text-primary">
            {item.order}
          </span>
          <span className="break-words font-medium">{item.name}</span>
        </li>
      ))}
    </ul>
  );
}

function OngoingCard({ log }: { log: ChecklistLogView }) {
  return (
    <article className="rounded-lg border border-info/25 bg-info/[0.035] p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill className={log.statusChip}>{log.statusLabel}</Pill>
        <Pill className={modePillClass(log.modeKey)}>{log.modeLabel}</Pill>
      </div>

      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <MetaValue icon={User} label="Operador" value={log.operatorName} />
        <MetaValue icon={Clock3} label={`Início (${log.timezone})`} value={log.startedAtLabel} />
        <MetaValue
          icon={Gauge}
          label="Medição"
          value={log.measurementLabel}
          hint={log.workedLabel ? `Trabalhado: ${log.workedLabel}` : null}
        />
        <MetaValue
          icon={ListChecks}
          label="Progresso"
          value={`${log.checkedCount} conferidos`}
          hint={`${log.pendingMandatoryItems.length} pendências · ${log.problems.length} problemas`}
        />
      </dl>

      <div className="mt-4 space-y-4 border-t border-border/60 pt-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Itens já conferidos ({log.checkedCount})
          </p>
          <div className="mt-1.5">
            <ItemsList log={log} />
          </div>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Pendências obrigatórias ({log.pendingMandatoryItems.length})
          </p>
          <div className="mt-1.5">
            <PendingList log={log} />
          </div>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Problemas ({log.problems.length})
          </p>
          <div className="mt-1.5">
            <ProblemList problems={log.problems} />
          </div>
        </div>
      </div>
    </article>
  );
}

function HistoryCard({ log }: { log: ChecklistLogView }) {
  return (
    <article className="rounded-lg border border-border/70 bg-card/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className="font-display text-base font-semibold tabular-nums leading-none text-foreground"
            title={`Início registrado em ${log.startedAtLabel} (${log.timezone})`}
          >
            {log.dateLabel}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Pill className={log.statusChip}>{log.statusLabel}</Pill>
            <Pill className={modePillClass(log.modeKey)}>{log.modeLabel}</Pill>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <User className="size-3.5" aria-hidden="true" />
          <span className="max-w-[180px] break-words font-medium text-foreground">
            {log.operatorName}
          </span>
        </div>
      </div>

      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <MetaValue
          icon={Gauge}
          label="Medições"
          value={log.measurementLabel}
          hint={log.workedLabel ? `Trabalhado: ${log.workedLabel}` : null}
        />
        <MetaValue
          icon={ClipboardList}
          label="Itens registrados"
          value={String(log.checkedCount)}
          hint={
            log.checkedCount === 1 ? "1 item pelo nome registrado" : "Itens pelo nome registrado"
          }
        />
      </dl>

      <div className="mt-4 space-y-3 border-t border-border/60 pt-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Itens ({log.checkedCount})
          </p>
          {log.items.length > 0 ? (
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {log.items.map((item) => (
                <li
                  key={item.id}
                  title={item.observation ?? undefined}
                  className={cn(
                    "inline-flex max-w-full items-start gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium leading-snug",
                    item.statusChip,
                  )}
                >
                  {item.statusKey === "ok" ? (
                    <CheckCircle2 className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  ) : item.isProblem ? (
                    <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <span
                      className="mt-1 size-1.5 shrink-0 rounded-full bg-current"
                      aria-hidden="true"
                    />
                  )}
                  <span className="break-words">{item.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-1.5">
              <EmptyLine>Nenhum item registrado.</EmptyLine>
            </div>
          )}
        </div>

        {log.modeKey === "custom" && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Pendências obrigatórias ({log.pendingMandatoryItems.length})
            </p>
            <div className="mt-1.5">
              <PendingList log={log} compact />
            </div>
          </div>
        )}

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Problemas ({log.problems.length})
          </p>
          <div className="mt-1.5">
            <ProblemList problems={log.problems} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function MachineChecklistTab({ checklist }: { checklist: MachineChecklistView }) {
  const custom = checklist.modeKey === "custom";

  return (
    <div className="space-y-4">
      <section
        className={cn(
          "rounded-lg border p-4",
          custom ? "border-primary/25 bg-primary/[0.04]" : "border-info/25 bg-info/[0.04]",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-md border",
                custom
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-info/25 bg-info/10 text-info",
              )}
            >
              <ClipboardList className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Modo do checklist
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xl font-semibold leading-none text-foreground">
                  {checklist.modeLabel}
                </h3>
                {custom && checklist.templateName && (
                  <span className="break-words rounded-md border border-primary/25 bg-background/50 px-2 py-0.5 text-xs font-medium text-foreground">
                    {checklist.templateName}
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                {checklist.modeDescription}
              </p>
            </div>
          </div>
          <Pill
            className={
              custom
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-info/25 bg-info/10 text-info"
            }
          >
            {custom ? "Modelo da empresa" : "Sem lista obrigatória"}
          </Pill>
        </div>

        {custom ? (
          <div className="mt-4 border-t border-border/60 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ListChecks className="size-4 text-primary" aria-hidden="true" />
                Itens do modelo ({checklist.templateItems.length})
              </h4>
              <span className="text-[11px] text-muted-foreground">
                Ordem de conferência · obrigatoriedade
              </span>
            </div>
            {checklist.templateItems.length > 0 ? (
              <ol className="mt-3 space-y-2">
                {checklist.templateItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 rounded-md border border-border/60 bg-background/40 px-3 py-2"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-display text-xs font-semibold tabular-nums text-primary">
                      {String(item.order).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium leading-snug text-foreground">
                        {item.question}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Pill
                          className={
                            item.required
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border bg-muted/60 text-muted-foreground"
                          }
                        >
                          {item.requiredLabel}
                        </Pill>
                        {item.criticalityKey !== "normal" && (
                          <Pill className={item.criticalityChip}>{item.criticalityLabel}</Pill>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="mt-3">
                <EmptyLine>Modelo sem itens cadastrados.</EmptyLine>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-4 border-t border-border/60 pt-3 text-xs leading-relaxed text-muted-foreground">
            Sem itens obrigatórios: o operador registra livremente o que foi conferido.
          </p>
        )}

        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{checklist.editorNotice}</span>
        </p>
      </section>

      <ChecklistSection
        icon={Clock3}
        title="Checklist em andamento"
        count={checklist.ongoing.length}
        description={`Horários no fuso da empresa (${checklist.timezone}).`}
      >
        {checklist.ongoing.length > 0 ? (
          <div className="space-y-3">
            {checklist.ongoing.map((log) => (
              <OngoingCard key={log.id} log={log} />
            ))}
          </div>
        ) : (
          <EmptyLine>Nenhum checklist em andamento nesta máquina.</EmptyLine>
        )}
      </ChecklistSection>

      <ChecklistSection
        icon={History}
        title="Histórico recente"
        count={checklist.history.length}
        description={`Horários no fuso da empresa (${checklist.timezone}) · ${checklist.history.length} de ${checklist.historyTotal} registros.`}
      >
        {checklist.history.length > 0 ? (
          <div className="space-y-3">
            {checklist.history.map((log) => (
              <HistoryCard key={log.id} log={log} />
            ))}
          </div>
        ) : (
          <EmptyLine>Nenhum checklist registrado para esta máquina.</EmptyLine>
        )}
      </ChecklistSection>
    </div>
  );
}
