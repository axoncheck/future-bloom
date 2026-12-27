import { FormEvent, useState } from "react";
import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { AlertCircle, KeyRound, Loader2, LogIn, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { maskPhone, unmask } from "@/lib/masks";
import axonLogo from "@/assets/axon-logo.png";

export const Route = createFileRoute("/cadastro")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Cadastro — AxonCheck" },
      { name: "description", content: "Crie sua conta no Diário de Bordo Digital AxonCheck." },
    ],
  }),
  component: CadastroPage,
});

type Errors = Partial<Record<"name" | "email" | "phone" | "company" | "password" | "confirm", string>>;

type SignupErrorKind =
  | "duplicate"
  | "weak_password"
  | "rate_limit"
  | "invalid_email"
  | "disabled"
  | "network"
  | "generic";

type SignupError = { kind: SignupErrorKind; title: string; message: string };

const SUPPORT_WHATSAPP = "5565992334119";

function classifySignupError(error: unknown): SignupError {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const code = (error as { code?: string } | null)?.code ?? "";
  const msg = raw.toLowerCase();

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    msg.includes("already") ||
    msg.includes("registered") ||
    msg.includes("exists")
  ) {
    return {
      kind: "duplicate",
      title: "Este email já está cadastrado",
      message:
        "Já existe uma conta com este email. Se você já confirmou seu email, entre com sua senha. Se não lembra a senha, recupere o acesso abaixo — não é preciso criar outra conta.",
    };
  }
  if (
    code === "weak_password" ||
    msg.includes("pwned") ||
    msg.includes("weak password") ||
    (msg.includes("password") && (msg.includes("at least") || msg.includes("should") || msg.includes("must")))
  ) {
    return {
      kind: "weak_password",
      title: "Senha não aceita",
      message:
        "Use pelo menos 8 caracteres, misturando letras maiúsculas, minúsculas e números. Evite senhas comuns ou repetidas (ex.: datas, sequências e palavras óbvias).",
    };
  }
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    msg.includes("rate limit") ||
    msg.includes("too many requests")
  ) {
    return {
      kind: "rate_limit",
      title: "Muitas tentativas em pouco tempo",
      message:
        "O limite de envio de emails de confirmação foi atingido. Aguarde alguns minutos antes de tentar de novo e verifique também a caixa de spam — o email anterior pode já ter chegado.",
    };
  }
  if (code === "email_address_invalid" || (msg.includes("email") && msg.includes("invalid"))) {
    return {
      kind: "invalid_email",
      title: "Email inválido",
      message:
        "Confira o endereço digitado (sem espaços e com o domínio completo, ex.: nome@empresa.com) e tente novamente.",
    };
  }
  if (code === "signup_disabled" || msg.includes("not allowed") || msg.includes("disabled")) {
    return {
      kind: "disabled",
      title: "Cadastros temporariamente indisponíveis",
      message:
        "No momento não estamos aceitando novos cadastros por aqui. Fale com nosso suporte no WhatsApp para criar sua conta.",
    };
  }
  if (error instanceof TypeError || msg.includes("fetch") || msg.includes("network")) {
    return {
      kind: "network",
      title: "Sem conexão",
      message:
        "Não foi possível falar com o servidor. Verifique sua conexão com a internet e tente novamente.",
    };
  }
  return {
    kind: "generic",
    title: "Não foi possível concluir o cadastro",
    message:
      "Algo não saiu como esperado. Tente novamente em instantes; se o problema continuar, fale com nosso suporte no WhatsApp.",
  };
}

const WEAK_PASSWORD_ERROR: SignupError = {
  kind: "weak_password",
  title: "Senha não aceita",
  message:
    "Use pelo menos 8 caracteres, misturando letras maiúsculas, minúsculas e números. Evite senhas comuns ou repetidas (ex.: datas, sequências e palavras óbvias).",
};

// Senhas mais comuns/vazadas: o servidor pode aceitá-las, então barrar aqui
// com a mesma mensagem do painel (nunca seguir em silêncio).
const COMMON_PASSWORDS = new Set([
  "password",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "admin123",
  "senha123",
  "abcd1234",
]);

const DUPLICATE_ERROR: SignupError = {
  kind: "duplicate",
  title: "Este email já está cadastrado",
  message:
    "Já existe uma conta com este email. Se você já confirmou seu email, entre com sua senha. Se não lembra a senha, recupere o acesso abaixo — não é preciso criar outra conta.",
};

function CadastroPage() {
  // /cadastro/aguardando-liberacao é rota filha: sem este Outlet a URL muda
  // após o signup mas o formulário continua visível (sem retorno ao usuário).
  const isCadastroRoute = useRouterState({
    select: (state) => state.matches[state.matches.length - 1]?.routeId === Route.id,
  });
  if (!isCadastroRoute) {
    return <Outlet />;
  }
  return <CadastroForm />;
}

function CadastroForm() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<SignupError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");

  function validate(): Errors {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = "Informe seu nome completo.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Email inválido.";
    const digits = unmask(phone);
    if (digits.length < 10 || digits.length > 11) e.phone = "Telefone inválido.";
    if (company.trim().length < 2) e.company = "Informe o nome da empresa.";
    if (password.length < 8) e.password = "Mínimo de 8 caracteres.";
    if (confirm !== password) e.confirm = "As senhas não coincidem.";
    return e;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setRecoverySent(false);
    setRecoveryError("");
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    if (COMMON_PASSWORDS.has(password.toLowerCase())) {
      setSubmitError(WEAK_PASSWORD_ERROR);
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            name: name.trim(),
            phone: phone.trim(),
            company: company.trim(),
          },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) {
        setSubmitError(classifySignupError(error));
        return;
      }
      // Supabase, com confirmação de email ativa, responde sucesso falso para
      // email já cadastrado (usuário sem identities, sem enviar email): tratar
      // como duplicado em vez de navegarmos para a tela de confirmação.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setSubmitError(DUPLICATE_ERROR);
        return;
      }
      navigate({
        to: "/cadastro/aguardando-liberacao",
        search: { email: email.trim() },
        replace: true,
      });
    } catch (caught) {
      setSubmitError(classifySignupError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecoverPassword() {
    setRecoveryError("");
    setRecoverySent(false);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRecoveryError("Informe um email válido no campo Email para recuperar a senha.");
      return;
    }
    setRecovering(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      setRecoverySent(true);
    } catch {
      setRecoveryError(
        "Não foi possível enviar o email de recuperação agora. Aguarde alguns minutos e tente de novo.",
      );
    } finally {
      setRecovering(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-lg rounded-lg border bg-card p-8 shadow-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img
            src={axonLogo}
            alt="Axon"
            className="mb-4 size-16 rounded-xl object-contain shadow-sm"
          />
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Criar conta</h1>
          <p className="text-sm text-muted-foreground">AxonCheck — Diário de Bordo Digital</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <Field label="Nome completo" error={errors.name}>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={160}
              autoComplete="email"
            />
          </Field>
          <Field label="Telefone (WhatsApp)" error={errors.phone}>
            <Input
              value={phone}
              onChange={(e) => setPhone(maskPhone(e.target.value))}
              placeholder="(00) 00000-0000"
              inputMode="tel"
              autoComplete="tel"
            />
          </Field>
          <Field label="Empresa" error={errors.company}>
            <Input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={160} />
          </Field>
          <Field label="Senha" error={errors.password}>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirmar senha" error={errors.confirm}>
            <Input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </Field>

          {submitError && (
            <div
              role="alert"
              className="space-y-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm"
            >
              <p className="flex items-start gap-2 font-medium text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{submitError.title}</span>
              </p>
              <p className="text-foreground/80">{submitError.message}</p>
              {submitError.kind === "duplicate" && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/login">
                        <LogIn className="size-4" /> Entrar
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleRecoverPassword()}
                      disabled={recovering}
                    >
                      {recovering ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <KeyRound className="size-4" />
                      )}
                      Recuperar senha
                    </Button>
                  </div>
                  {recoverySent && (
                    <p role="status" className="text-sm text-emerald-600">
                      Enviamos um link de recuperação para {email.trim()}. Verifique sua caixa de
                      entrada (e a pasta de spam/lixo eletrônico).
                    </p>
                  )}
                  {recoveryError && (
                    <p role="alert" className="text-sm text-destructive">
                      {recoveryError}
                    </p>
                  )}
                </div>
              )}
              {(submitError.kind === "generic" ||
                submitError.kind === "rate_limit" ||
                submitError.kind === "disabled") && (
                <Button asChild size="sm" variant="outline">
                  <a
                    href={`https://wa.me/${SUPPORT_WHATSAPP}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="size-4" /> Falar com o suporte no WhatsApp
                  </a>
                </Button>
              )}
            </div>
          )}

          <Button type="submit" className="h-11 w-full" disabled={submitting}>
            {submitting && <Loader2 className="size-4 animate-spin" />}
            {submitting ? "Criando sua conta..." : "Criar conta"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Já tem uma conta?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Entrar
          </Link>
        </p>
      </section>
    </main>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-foreground">{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}