import { FormEvent, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, KeyRound, Mail, Save, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/conta")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Minha conta — AxonCheck" }],
  }),
  component: AccountPage,
});

function Feedback({ error, success }: { error?: string; success?: string }) {
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
      >
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p
        role="status"
        className="flex items-start gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700"
      >
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {success}
      </p>
    );
  }
  return null;
}

function AccountPage() {
  const { user } = useAuth();
  const { profile } = useWorkspace();
  const metadataName = typeof user?.user_metadata?.name === "string" ? user.user_metadata.name : "";
  const initialName = profile.name?.trim() || metadataName || "";
  const initialEmail = user?.email || profile.email || "";

  const [name, setName] = useState(initialName);
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameSuccess, setNameSuccess] = useState("");

  const [email, setEmail] = useState(initialEmail);
  const [emailPassword, setEmailPassword] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailSuccess, setEmailSuccess] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  async function reauthenticate(password: string): Promise<boolean> {
    if (!user?.email) return false;
    const { error } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    return !error;
  }

  async function handleName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError("");
    setNameSuccess("");
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameError("Informe um nome com pelo menos 2 caracteres.");
      return;
    }
    if (!user?.id) return;
    setNameBusy(true);
    try {
      const { error: profileError } = await supabase
        .from("users")
        .update({ name: trimmed })
        .eq("id", user.id);
      if (profileError) throw profileError;

      const { error: authError } = await supabase.auth.updateUser({
        data: { name: trimmed },
      });
      if (authError) throw authError;
      setNameSuccess("Nome atualizado.");
    } catch {
      setNameError("Não foi possível atualizar o nome agora. Tente novamente.");
    } finally {
      setNameBusy(false);
    }
  }

  async function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError("");
    setEmailSuccess("");
    const nextEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setEmailError("Informe um e-mail válido.");
      return;
    }
    if (nextEmail === (user?.email || "").toLowerCase()) {
      setEmailError("O novo e-mail precisa ser diferente do atual.");
      return;
    }
    if (!emailPassword) {
      setEmailError("Confirme sua senha atual para trocar o e-mail.");
      return;
    }
    setEmailBusy(true);
    try {
      if (!(await reauthenticate(emailPassword))) {
        setEmailError("Senha atual inválida.");
        return;
      }
      const { data, error } = await supabase.auth.updateUser({ email: nextEmail });
      if (error) throw error;
      const actualEmail = (data.user?.email || "").toLowerCase();
      if (actualEmail === nextEmail) {
        if (user?.id) {
          const { error: profileError } = await supabase
            .from("users")
            .update({ email: nextEmail })
            .eq("id", user.id);
          if (profileError) throw profileError;
        }
        setEmailSuccess("E-mail atualizado.");
      } else {
        setEmailSuccess(
          `Enviamos um link de confirmação para ${nextEmail}. O e-mail só será alterado depois da confirmação.`,
        );
      }
      setEmailPassword("");
    } catch {
      setEmailError(
        "Não foi possível alterar o e-mail agora. Verifique a senha atual e tente novamente.",
      );
    } finally {
      setEmailBusy(false);
    }
  }

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    if (!currentPassword) {
      setPasswordError("Informe sua senha atual.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("As senhas não coincidem.");
      return;
    }
    setPasswordBusy(true);
    try {
      if (!(await reauthenticate(currentPassword))) {
        setPasswordError("Senha atual inválida.");
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Senha atualizada.");
    } catch {
      setPasswordError(
        "Não foi possível alterar a senha agora. Tente uma senha mais forte e novamente.",
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <UserRound className="size-3.5" aria-hidden="true" />
            Conta
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            Minha conta
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atualize seus dados de acesso. As alterações valem para o seu login.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/dashboard">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar ao painel
          </Link>
        </Button>
      </div>

      <section className="rounded-lg border bg-card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <UserRound className="size-4 text-primary" aria-hidden="true" />
          Nome
        </h2>
        <form className="mt-4 space-y-4" onSubmit={handleName} noValidate>
          <div className="space-y-2">
            <Label htmlFor="account-name">Nome completo</Label>
            <Input
              id="account-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={160}
              autoComplete="name"
              className="h-11"
            />
          </div>
          <Feedback error={nameError} success={nameSuccess} />
          <Button type="submit" disabled={nameBusy}>
            <Save className="size-4" aria-hidden="true" />
            {nameBusy ? "Salvando..." : "Salvar nome"}
          </Button>
        </form>
      </section>

      <section className="rounded-lg border bg-card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Mail className="size-4 text-primary" aria-hidden="true" />
          E-mail de acesso
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          E-mail atual: <strong className="font-medium text-foreground">{user?.email}</strong>
        </p>
        <form className="mt-4 space-y-4" onSubmit={handleEmail} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="account-email">Novo e-mail</Label>
              <Input
                id="account-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={160}
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-email-password">Senha atual</Label>
              <Input
                id="account-email-password"
                type="password"
                value={emailPassword}
                onChange={(event) => setEmailPassword(event.target.value)}
                autoComplete="current-password"
                className="h-11"
              />
            </div>
          </div>
          <Feedback error={emailError} success={emailSuccess} />
          <Button type="submit" disabled={emailBusy}>
            <Mail className="size-4" aria-hidden="true" />
            {emailBusy ? "Alterando..." : "Alterar e-mail"}
          </Button>
        </form>
      </section>

      <section className="rounded-lg border bg-card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <KeyRound className="size-4 text-primary" aria-hidden="true" />
          Senha
        </h2>
        <form className="mt-4 space-y-4" onSubmit={handlePassword} noValidate>
          <div className="space-y-2">
            <Label htmlFor="account-current-password">Senha atual</Label>
            <Input
              id="account-current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              className="h-11"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="account-new-password">Nova senha</Label>
              <Input
                id="account-new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-confirm-password">Confirmar nova senha</Label>
              <Input
                id="account-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                className="h-11"
              />
            </div>
          </div>
          <Feedback error={passwordError} success={passwordSuccess} />
          <Button type="submit" disabled={passwordBusy}>
            <KeyRound className="size-4" aria-hidden="true" />
            {passwordBusy ? "Alterando..." : "Alterar senha"}
          </Button>
        </form>
      </section>
    </div>
  );
}
