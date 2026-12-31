import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import type { OperatorItem, OperatorMachine } from "@/lib/operators";
import {
  maskOwnerWhatsappInput,
  normalizeBrazilianWhatsapp,
  ownerWhatsappToInput,
} from "@/lib/whatsapp";

export type OperatorFormPayload = {
  name: string;
  phone: string;
  notes: string | null;
  machineIds: string[];
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  operator?: OperatorItem | null;
  machines: OperatorMachine[];
  submitting?: boolean;
  onSubmit: (payload: OperatorFormPayload) => void | Promise<void>;
};

function machineLabel(machine: OperatorMachine): string {
  const detail = [machine.brand, machine.model].filter(Boolean).join(" ");
  return `${machine.identifier ?? "Sem identificador"}${detail ? ` · ${detail}` : ""}`;
}

export function OperatorFormDialog({
  open,
  onOpenChange,
  operator,
  machines,
  submitting = false,
  onSubmit,
}: Props) {
  const isEdit = Boolean(operator);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (operator) {
      setName(operator.name ?? "");
      setPhone(ownerWhatsappToInput(operator.phone));
      setNotes(operator.notes ?? "");
      setSelectedMachineIds(
        machines
          .filter((machine) => machine.current_operator_id === operator.id)
          .map((machine) => machine.id),
      );
    } else {
      setName("");
      setPhone("");
      setNotes("");
      setSelectedMachineIds([]);
    }
  }, [open, operator, machines]);

  function toggleMachine(machineId: string, checked: boolean) {
    setSelectedMachineIds((prev) =>
      checked ? Array.from(new Set([...prev, machineId])) : prev.filter((id) => id !== machineId),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("Informe o nome do operador.");
      return;
    }
    const canonicalPhone = normalizeBrazilianWhatsapp(phone);
    if (!canonicalPhone) {
      setError("Informe um WhatsApp brasileiro válido com DDD, ex.: (65) 99999-9999.");
      return;
    }
    await onSubmit({
      name: trimmedName,
      phone: canonicalPhone,
      notes: notes.trim() || null,
      machineIds: selectedMachineIds,
    });
  }

  const assignableMachines = machines.filter(
    (machine) =>
      machine.is_active || (operator ? machine.current_operator_id === operator.id : false),
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar operador" : "Novo operador"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Atualize os dados do operador e as máquinas atribuídas."
              : "O operador receberá as boas-vindas pelo WhatsApp cadastrado."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="space-y-2">
            <Label htmlFor="operator-name">Nome *</Label>
            <Input
              id="operator-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              autoComplete="off"
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="operator-phone">WhatsApp *</Label>
            <Input
              id="operator-phone"
              value={phone}
              onChange={(event) => setPhone(maskOwnerWhatsappInput(event.target.value))}
              placeholder="(65) 99999-9999"
              inputMode="tel"
              autoComplete="off"
              disabled={submitting}
            />
            <p className="text-xs text-muted-foreground">
              Número brasileiro com DDD. Será salvo no formato internacional para identificar o
              operador no WhatsApp.
            </p>
          </div>
          <div className="space-y-2">
            <Label>Máquinas atribuídas</Label>
            {assignableMachines.length === 0 ? (
              <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                Nenhuma máquina ativa cadastrada. Você pode atribuir depois.
              </p>
            ) : (
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                {assignableMachines.map((machine) => {
                  const isOtherOperator =
                    Boolean(machine.current_operator_id) &&
                    machine.current_operator_id !== operator?.id;
                  return (
                    <label
                      key={machine.id}
                      className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-accent/50"
                    >
                      <Checkbox
                        checked={selectedMachineIds.includes(machine.id)}
                        onCheckedChange={(checked) => toggleMachine(machine.id, Boolean(checked))}
                        disabled={submitting}
                        className="mt-0.5"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-medium text-foreground">
                          {machineLabel(machine)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {machine.is_active ? "Ativa" : "Inativa"}
                          {isOtherOperator
                            ? " · atribuída a outro operador (será transferida)"
                            : ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Selecionar uma máquina define este operador como o operador atual dela.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="operator-notes">Observações</Label>
            <Textarea
              id="operator-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={500}
              rows={2}
              disabled={submitting}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Salvar alterações" : "Cadastrar operador"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
