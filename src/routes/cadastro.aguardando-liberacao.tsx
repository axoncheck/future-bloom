import { Link, createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Instagram, Mail, MessageCircle, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import axonLogo from "@/assets/axon-logo.png";

// Número configurável em build-time (VITE_SUPPORT_WHATSAPP_NUMBER, só dígitos
// com DDI); fallback é o número atual de suporte.
const WHATSAPP_NUMBER =
  (import.meta.env.VITE_SUPPORT_WHATSAPP_NUMBER as string | undefined)?.replace(/\D/g, "") ||
  "5565992334119";
const WHATSAPP_MESSAGE = "Olá, acabei de me cadastrar no AxonCheck e quero ativar minha conta.";
const INSTAGRAM_URL = "https://www.instagram.com/wender.operador";

export const Route = createFileRoute("/cadastro/aguardando-liberacao")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    email: typeof search.email === "string" && search.email.trim() ? search.email.trim() : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Cadastro recebido — AxonCheck" },
      {
        name: "description",
        content:
          "Cadastro recebido. Confirme seu email pelo link enviado e aguarde a liberação do administrador.",
      },
    ],
  }),
  component: AguardandoLiberacaoPage,
});

function AguardandoLiberacaoPage() {
  const { email } = Route.useSearch();
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-lg rounded-lg border bg-card p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <img
            src={axonLogo}
            alt="Axon"
            className="mx-auto mb-6 size-16 rounded-xl object-contain shadow-sm"
          />
          <h1 className="text-2xl font-semibold text-foreground">Cadastro recebido!</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Sua conta foi criada. Faltam dois passos para acessar o sistema:
          </p>
        </div>

        <ol className="mt-6 space-y-4 text-left">
          <li className="flex gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" aria-hidden />
            <div>
              <p className="text-sm font-medium text-foreground">Cadastro recebido</p>
              <p className="text-sm text-muted-foreground">
                Seus dados foram registrados com sucesso.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <Mail className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-sm font-medium text-foreground">Confirme seu email</p>
              <p className="text-sm text-muted-foreground">
                Enviamos um link de confirmação
                {email ? (
                  <>
                    {" "}
                    para <strong className="font-medium text-foreground">{email}</strong>
                  </>
                ) : (
                  " para o endereço cadastrado"
                )}
                . Verifique sua caixa de entrada (e a pasta de spam/lixo eletrônico) e clique no
                link para ativar seu login.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-sm font-medium text-foreground">Aguarde a liberação</p>
              <p className="text-sm text-muted-foreground">
                Depois de confirmar o email, sua conta aguarda a aprovação do administrador.
                Assim que for liberada, você poderá entrar normalmente com seu email e senha.
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-8 space-y-3">
          <Button asChild className="h-12 w-full bg-emerald-600 text-white hover:bg-emerald-700">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-5" />
              Falar no WhatsApp
            </a>
          </Button>
          <Button asChild variant="outline" className="h-11 w-full">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
              <Instagram className="size-4" />
              Seguir no Instagram @wender.operador
            </a>
          </Button>
          <Button asChild variant="outline" className="h-11 w-full">
            <Link to="/login">Já confirmei meu email — ir para o login</Link>
          </Button>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Não recebeu o email? Aguarde alguns minutos ou fale com o suporte pelo WhatsApp acima.
        </p>
      </section>
    </main>
  );
}
