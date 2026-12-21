import { useState } from "react";
import { triarMensagem, type EstadoConversa } from "@/lib/triagem-conversas";

/**
 * ORDEM 134 — caixa de entrada unificada.
 * Instagram/WhatsApp ainda NÃO estão oficialmente conectados neste
 * ambiente: nenhum recebimento/envio real é simulado. A tela organiza
 * a decisão do Davi; convite só existe após autorização individual e
 * com canal conectado — sem isso, o botão declara o bloqueio.
 */
interface ConversaLocal {
  id: string; canal: "Instagram" | "WhatsApp"; nome: string;
  mensagem: string; estado: EstadoConversa;
}

export function CaixaEntrada() {
  const [conversas, setConversas] = useState<ConversaLocal[]>([]);
  const [texto, setTexto] = useState("");

  const registrar = () => {
    if (!texto.trim()) return;
    setConversas((c) => [...c, {
      id: crypto.randomUUID(), canal: "WhatsApp", nome: "Conversa registrada manualmente",
      mensagem: texto.trim(), estado: "aguardando-decisao",
    }]);
    setTexto("");
  };
  const decidir = (id: string, estado: EstadoConversa) =>
    setConversas((c) => c.map((x) => (x.id === id ? { ...x, estado } : x)));

  return (
    <section className="mx-auto w-full max-w-md px-5 py-6">
      <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-300">Conversas</p>
      <h2 className="mt-1 text-3xl font-black text-white">Quem quer entrar, você decide.</h2>
      <p className="mt-2 rounded-2xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-400 ring-1 ring-white/10">
        Instagram e WhatsApp Business ainda não estão oficialmente conectados aqui —
        nenhuma mensagem é recebida ou enviada automaticamente, e nenhum link sai sem
        sua autorização individual.
      </p>

      <div className="mt-4 flex gap-2">
        <input value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder="Cole a mensagem do interessado…"
          className="min-w-0 flex-1 rounded-2xl bg-white/[0.04] px-4 py-3 text-sm text-white ring-1 ring-white/10" />
        <button type="button" onClick={registrar} className="rounded-2xl bg-blue-600 px-4 font-black text-white">Triar</button>
      </div>

      <div className="mt-4 space-y-3">
        {conversas.length === 0 && (
          <p className="rounded-2xl bg-white/[0.04] px-4 py-5 text-sm text-zinc-400 ring-1 ring-white/10">
            Nenhuma conversa aguardando decisão.
          </p>
        )}
        {conversas.map((c) => {
          const t = triarMensagem(c.mensagem);
          return (
            <article key={c.id} className="rounded-2xl bg-white/[0.04] px-4 py-4 ring-1 ring-white/10">
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-cyan-300">
                {c.canal} · {c.estado.replaceAll("-", " ")}
              </p>
              <p className="mt-1 font-bold text-white">“{c.mensagem}”</p>
              <p className="mt-1 text-sm text-zinc-400">Resumo do Lobinho: {t.resumo}</p>
              {c.estado === "aguardando-decisao" && (
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => decidir(c.id, "autorizado")} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-black text-white">Autorizar link</button>
                  <button type="button" onClick={() => decidir(c.id, "aguardando-decisao")} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-black text-zinc-200">Aguardar</button>
                  <button type="button" onClick={() => decidir(c.id, "nao-autorizado")} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-black text-zinc-200">Não autorizar</button>
                </div>
              )}
              {c.estado === "autorizado" && (
                <p className="mt-2 text-sm text-cyan-200">
                  Autorizado por você. Envio do link aguarda canal oficialmente conectado — nada foi enviado ainda.
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
