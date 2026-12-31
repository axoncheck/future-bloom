import { useState } from "react";
import {
  CalendarClock,
  ClipboardList,
  Eye,
  EyeOff,
  MessagesSquare,
  Pencil,
  Phone,
  Power,
  PowerOff,
  Truck,
  UserCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  EMPTY_VALUE,
  formatCount,
  formatLogDate,
  formatRelativeTime,
  LOG_STATUS_META,
  metaFor,
} from "@/lib/dashboard";
import { useCompanyTimezone } from "@/contexts/WorkspaceContext";
import { operatorMachineLabel, type OperatorView } from "@/lib/operators";
import { cn } from "@/lib/utils";

function textOrEmpty(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : EMPTY_VALUE;
}

function Metric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Truck;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className="mt-1 truncate text-sm font-semibold tabular-nums text-foreground"
        title={value}
      >
        {value}
      </dd>
      <dd className="truncate text-xs text-muted-foreground" title={hint}>
        {hint}
      </dd>
    </div>
  );
}

export function OperatorCard({
  view,
  style,
  canManage = false,
  busy = false,
  onEdit,
  onToggleActive,
}: {
  view: OperatorView;
  style?: React.CSSProperties;
  canManage?: boolean;
  busy?: boolean;
  onEdit?: () => void;
  onToggleActive?: (nextActive: boolean) => void;
}) {
  const timeZone = useCompanyTimezone();
  const [revealed, setRevealed] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const { operator } = view;
  const name = textOrEmpty(operator.name);
  const showPhoto = Boolean(operator.photo_url?.trim()) && !photoError;
  const lastStatus = view.lastLog ? metaFor(LOG_STATUS_META, view.lastLog.status).label : null;

  const assignedHint =
    view.assignedMachines.length > 0
      ? view.assignedMachines.map((machine) => operatorMachineLabel(machine)).join(", ")
      : "Nenhuma atribuída";

  const lastHintParts = [
    view.lastActivityAt ? formatLogDate(view.lastActivityAt, timeZone) : null,
    lastStatus,
    view.lastMachine ? operatorMachineLabel(view.lastMachine) : null,
  ].filter(Boolean);

  return (
    <article
      style={style}
      className="flex h-full min-w-0 flex-col rounded-lg border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex min-w-0 items-start gap-3">
        {showPhoto ? (
          <img
            src={operator.photo_url as string}
            alt=""
            className="size-11 shrink-0 rounded-full object-cover ring-1 ring-border"
            onError={() => setPhotoError(true)}
          />
        ) : (
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-lg font-semibold text-primary ring-1 ring-primary/20"
            aria-hidden="true"
          >
            {view.initials}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-semibold leading-tight text-foreground">
            {name}
          </h2>
          <p className="mt-0.5 break-words text-xs text-muted-foreground">
            {operator.notes?.trim() ? operator.notes.trim() : `Observação ${EMPTY_VALUE}`}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
            operator.is_active
              ? "border-success/25 bg-success/10 text-success"
              : "border-steel/30 bg-steel/10 text-steel",
          )}
        >
          <span
            className={cn("size-1.5 rounded-full", operator.is_active ? "bg-success" : "bg-steel")}
            aria-hidden="true"
          />
          {operator.is_active ? "Ativo" : "Inativo"}
        </span>
      </div>

      <div className="mt-4 flex min-w-0 items-center justify-between gap-3 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Phone className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Telefone
            </span>
            <span
              className="block truncate text-sm font-medium tabular-nums text-foreground"
              title={revealed ? view.phone.revealed : view.phone.masked}
            >
              {revealed ? view.phone.revealed : view.phone.masked}
            </span>
          </span>
        </div>
        <button
          type="button"
          disabled={!view.phone.hasPhone}
          onClick={() => setRevealed((current) => !current)}
          aria-pressed={revealed}
          aria-label={revealed ? `Ocultar telefone de ${name}` : `Mostrar telefone de ${name}`}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
            view.phone.hasPhone
              ? "border-border bg-card text-foreground hover:border-ring/50"
              : "cursor-not-allowed border-border bg-muted/40 text-muted-foreground opacity-60",
          )}
        >
          {revealed ? (
            <EyeOff className="size-3.5" aria-hidden="true" />
          ) : (
            <Eye className="size-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{revealed ? "Ocultar" : "Mostrar"}</span>
        </button>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
        <Metric
          icon={Truck}
          label="Máquinas atribuídas"
          value={formatCount(view.assignedMachines.length)}
          hint={assignedHint}
        />
        <Metric
          icon={UserCheck}
          label="Atividade hoje"
          value={
            view.todayLogsCount > 0
              ? `${formatCount(view.todayLogsCount)} ${view.todayLogsCount === 1 ? "registro" : "registros"}`
              : EMPTY_VALUE
          }
          hint={view.todayLogsCount > 0 ? "Diários de hoje" : "Sem registro hoje"}
        />
        <Metric
          icon={ClipboardList}
          label="Último registro"
          value={
            view.lastActivityAt ? formatRelativeTime(view.lastActivityAt, timeZone) : EMPTY_VALUE
          }
          hint={lastHintParts.length > 0 ? lastHintParts.join(" · ") : "Sem registro"}
        />
        <Metric
          icon={MessagesSquare}
          label="Última interação"
          value={
            operator.last_interaction_at
              ? formatRelativeTime(operator.last_interaction_at, timeZone)
              : EMPTY_VALUE
          }
          hint={
            operator.last_interaction_at
              ? formatLogDate(operator.last_interaction_at, timeZone)
              : "Sem interação registrada"
          }
        />
      </dl>

      {view.assignedMachines.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border/70 pt-3">
          {view.assignedMachines.map((machine) => (
            <span
              key={machine.id}
              className="inline-flex max-w-full items-center rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground"
              title={operatorMachineLabel(machine)}
            >
              <span className="truncate">{operatorMachineLabel(machine)}</span>
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-4">
        {canManage && (
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 px-2.5 text-xs"
              onClick={onEdit}
              disabled={busy}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              Editar
            </Button>
            {operator.is_active ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 px-2.5 text-xs"
                onClick={() => onToggleActive?.(false)}
                disabled={busy}
              >
                <PowerOff className="size-3.5" aria-hidden="true" />
                Desativar
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 px-2.5 text-xs"
                onClick={() => onToggleActive?.(true)}
                disabled={busy}
              >
                <Power className="size-3.5" aria-hidden="true" />
                Reativar
              </Button>
            )}
          </div>
        )}
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
          Cadastrado em{" "}
          {operator.created_at ? formatLogDate(operator.created_at, timeZone) : EMPTY_VALUE}
        </p>
      </div>
    </article>
  );
}
