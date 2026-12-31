import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { MachineCategoryItem, MachineListItem, MachineOperator } from "@/lib/machines";

export type MachineFormPayload = {
  category_id: string;
  identifier: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  serial_number: string | null;
  status: "working" | "idle" | "maintenance" | "offline";
  requires_hour_meter: boolean;
  current_operator_id: string | null;
  notes: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machine?: MachineListItem | null;
  categories: MachineCategoryItem[];
  operators: MachineOperator[];
  submitting?: boolean;
  onSubmit: (payload: MachineFormPayload) => void | Promise<void>;
};

const STATUS_OPTIONS = [
  { value: "idle", label: "Ociosa" },
  { value: "working", label: "Trabalhando" },
  { value: "maintenance", label: "Manutenção" },
  { value: "offline", label: "Offline" },
] as const;

const NO_OPERATOR = "none";

export function MachineFormDialog({
  open,
  onOpenChange,
  machine,
  categories,
  operators,
  submitting = false,
  onSubmit,
}: Props) {
  const isEdit = Boolean(machine);
  const [identifier, setIdentifier] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [color, setColor] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [status, setStatus] = useState<"working" | "idle" | "maintenance" | "offline">("idle");
  const [requiresHourMeter, setRequiresHourMeter] = useState(true);
  const [operatorId, setOperatorId] = useState(NO_OPERATOR);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (machine) {
      setIdentifier(machine.identifier ?? "");
      setCategoryId(machine.category_id ?? "");
      setBrand(machine.brand ?? "");
      setModel(machine.model ?? "");
      setYear(machine.year != null ? String(machine.year) : "");
      setColor(machine.color ?? "");
      setSerialNumber(machine.serial_number ?? "");
      setStatus(machine.status ?? "idle");
      setRequiresHourMeter(machine.requires_hour_meter ?? true);
      setOperatorId(machine.current_operator_id ?? NO_OPERATOR);
      setNotes(machine.notes ?? "");
    } else {
      setIdentifier("");
      setCategoryId("");
      setBrand("");
      setModel("");
      setYear("");
      setColor("");
      setSerialNumber("");
      setStatus("idle");
      setRequiresHourMeter(true);
      setOperatorId(NO_OPERATOR);
      setNotes("");
    }
  }, [open, machine]);

  function handleCategoryChange(next: string) {
    setCategoryId(next);
    const category = categories.find((item) => item.id === next);
    if (!isEdit && category) {
      setRequiresHourMeter(category.measurement_type !== "km");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const trimmedIdentifier = identifier.trim();
    if (trimmedIdentifier.length < 1) {
      setError("Informe o código/identificador da máquina.");
      return;
    }
    if (!categoryId) {
      setError("Selecione a categoria da máquina.");
      return;
    }
    let parsedYear: number | null = null;
    if (year.trim()) {
      const numericYear = Number(year);
      if (!Number.isInteger(numericYear) || numericYear < 1900 || numericYear > 2200) {
        setError("Informe um ano válido.");
        return;
      }
      parsedYear = numericYear;
    }
    await onSubmit({
      category_id: categoryId,
      identifier: trimmedIdentifier,
      brand: brand.trim() || null,
      model: model.trim() || null,
      year: parsedYear,
      color: color.trim() || null,
      serial_number: serialNumber.trim() || null,
      status,
      requires_hour_meter: requiresHourMeter,
      current_operator_id: operatorId === NO_OPERATOR ? null : operatorId,
      notes: notes.trim() || null,
    });
  }

  const activeCategories = categories.filter((category) => category.is_active !== false);

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar máquina" : "Nova máquina"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Atualize os dados operacionais da máquina."
              : "Cadastre a máquina para liberar o checklist pelo WhatsApp."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="machine-identifier">Código / identificador *</Label>
              <Input
                id="machine-identifier"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                maxLength={100}
                placeholder="Ex.: PC 240"
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label>Categoria *</Label>
              <Select
                value={categoryId || undefined}
                onValueChange={handleCategoryChange}
                disabled={submitting || activeCategories.length === 0}
              >
                <SelectTrigger aria-label="Categoria da máquina">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {activeCategories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                      {category.measurement_type === "km" ? " (km)" : " (horímetro)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {activeCategories.length === 0 && (
                <p className="text-xs text-destructive">
                  Nenhuma categoria ativa disponível para esta empresa.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="machine-brand">Marca</Label>
              <Input
                id="machine-brand"
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                maxLength={80}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="machine-model">Modelo</Label>
              <Input
                id="machine-model"
                value={model}
                onChange={(event) => setModel(event.target.value)}
                maxLength={80}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="machine-year">Ano</Label>
              <Input
                id="machine-year"
                type="number"
                inputMode="numeric"
                value={year}
                onChange={(event) => setYear(event.target.value)}
                min={1900}
                max={2200}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="machine-color">Cor</Label>
              <Input
                id="machine-color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                maxLength={40}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="machine-serial">Nº de série</Label>
              <Input
                id="machine-serial"
                value={serialNumber}
                onChange={(event) => setSerialNumber(event.target.value)}
                maxLength={80}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(value) =>
                  setStatus(value as "working" | "idle" | "maintenance" | "offline")
                }
                disabled={submitting}
              >
                <SelectTrigger aria-label="Status da máquina">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Operador atribuído (opcional)</Label>
              <Select value={operatorId} onValueChange={setOperatorId} disabled={submitting}>
                <SelectTrigger aria-label="Operador atribuído">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_OPERATOR}>Sem operador</SelectItem>
                  {operators
                    .filter((operator) => operator.is_active || operator.id === operatorId)
                    .map((operator) => (
                      <SelectItem key={operator.id} value={operator.id}>
                        {operator.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5 sm:col-span-2">
              <div>
                <Label htmlFor="machine-hour-meter" className="text-sm font-medium">
                  Requer horímetro
                </Label>
                <p className="text-xs text-muted-foreground">
                  Desative para máquinas que usam apenas KM.
                </p>
              </div>
              <Switch
                id="machine-hour-meter"
                checked={requiresHourMeter}
                onCheckedChange={setRequiresHourMeter}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="machine-notes">Observações</Label>
              <Textarea
                id="machine-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={500}
                rows={2}
                disabled={submitting}
              />
            </div>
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
            <Button type="submit" disabled={submitting || activeCategories.length === 0}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Salvar alterações" : "Cadastrar máquina"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
