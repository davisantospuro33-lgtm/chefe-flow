import { useState } from "react";
import { useChefeStore } from "@/lib/chefe-store";
import { servicoCompleto } from "@/lib/servicos-validacao";

type Area = "servicos" | "agenda" | "fila" | "clientes" | "equipe" | "config";
const AREAS: { id: Area; rotulo: string }[] = [
  { id: "servicos", rotulo: "Serviços" },
  { id: "agenda", rotulo: "Agenda" },
  { id: "fila", rotulo: "Fila e encaixes" },
  { id: "clientes", rotulo: "Clientes" },
  { id: "equipe", rotulo: "Equipe" },
  { id: "config", rotulo: "Marca e vitrine" },
];

/**
 * ORDEM 132 — gestão do painel PRECISION EXPERIENCE.
 * Leitura e ações sobre a fonte real única; sucesso só após retorno.
 */
export function GestaoPrecision() {
  const [area, setArea] = useState<Area>("servicos");
  const [aviso, setAviso] = useState("");
  const profile = useChefeStore((s) => s.profile);
  const agenda = useChefeStore((s) => s.agenda);
  const queue = useChefeStore((s) => s.queue);
  const pendentes = useChefeStore((s) => s.pendentes);
  const stage = useChefeStore((s) => s.stage);
  const confirmAgenda = useChefeStore((s) => s.confirmAgenda);
  const cancelAgenda = useChefeStore((s) => s.cancelAgenda);
  const aceitarPendente = useChefeStore((s) => s.aceitarPendente);
  const startCut = useChefeStore((s) => s.startCut);
  const completeAndNext = useChefeStore((s) => s.completeAndNext);
  const servicos = (profile.servicosLista ?? []).filter(servicoCompleto);
  const clientes = [...new Map([...agenda.map((a) => a.name), ...queue.map((q) => q.name)].map((n) => [n, n])).values()];

  const agir = async (fn: () => Promise<boolean>, ok: string) => {
    const r = await fn();
    setAviso(r ? ok : "Não foi possível concluir — nada foi alterado. Tente de novo.");
  };

  return (
    <section className="mx-auto w-full max-w-md px-5 py-6">
      <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-300">Gestão</p>
      <h2 className="mt-1 text-3xl font-black text-white">Seu negócio, sob comando.</h2>

      <nav className="mt-5 flex gap-2 overflow-x-auto pb-1" aria-label="Áreas de gestão">
        {AREAS.map((a) => (
          <button key={a.id} type="button" onClick={() => setArea(a.id)}
            className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold ring-1 ${area === a.id ? "bg-blue-600 text-white ring-blue-400/60" : "bg-white/[0.04] text-zinc-300 ring-white/10"}`}>
            {a.rotulo}
          </button>
        ))}
      </nav>

      {aviso && <p className="mt-3 rounded-xl bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200 ring-1 ring-cyan-400/30">{aviso}</p>}

      <div className="mt-5 space-y-2">
        {area === "servicos" && (servicos.length === 0
          ? <Vazio texto="Nenhum serviço completo cadastrado." />
          : servicos.map((s, i) => (
            <Linha key={i} titulo={s.nome} detalhe={`${s.tempoMin} minutos`} valor={`R$ ${s.preco}`} />
          )))}

        {area === "agenda" && (agenda.length === 0
          ? <Vazio texto="Agenda vazia — nenhum compromisso ou solicitação." />
          : agenda.map((a) => (
            <div key={a.id} className="rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10">
              <p className="font-bold text-white">{a.name}</p>
              <p className="text-xs text-zinc-400">
                {new Date(a.scheduledAt).toLocaleString("pt-BR")} · {a.status === "pendente" ? "aguardando sua confirmação" : a.status}
              </p>
              {a.status === "pendente" && (
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => agir(() => confirmAgenda(a.id), "Solicitação confirmada.")} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white">Confirmar</button>
                  <button type="button" onClick={() => agir(() => cancelAgenda(a.id), "Solicitação cancelada.")} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-zinc-200">Recusar</button>
                </div>
              )}
            </div>
          )))}

        {area === "fila" && (<>
          {queue.length === 0 && pendentes.length === 0 && <Vazio texto="Fila vazia — ninguém aguardando." />}
          {queue.map((q, i) => <Linha key={q.id} titulo={`${i + 1}. ${q.name}`} detalhe={i === 0 ? (stage > 0 ? "em atendimento" : "próximo") : "aguardando"} valor="" />)}
          {pendentes.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10">
              <span><span className="block font-bold text-white">{p.name}</span><span className="text-xs text-zinc-400">encaixe aguardando</span></span>
              <button type="button" onClick={() => agir(() => aceitarPendente(p.id), "Encaixe aceito e entrou na fila.")} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white">Aceitar</button>
            </div>
          ))}
          <div className="flex gap-2 pt-2">
            <button type="button" disabled={queue.length === 0} onClick={() => agir(startCut, "Cliente chamado.")} className="flex-1 rounded-2xl bg-blue-600 py-3 font-black text-white disabled:opacity-40">Chamar próximo</button>
            <button type="button" disabled={stage === 0} onClick={() => agir(completeAndNext, "Atendimento concluído.")} className="flex-1 rounded-2xl bg-white/10 py-3 font-black text-white disabled:opacity-40">Concluir</button>
          </div>
        </>)}

        {area === "clientes" && (clientes.length === 0
          ? <Vazio texto="Nenhum cliente registrado ainda." />
          : clientes.map((n) => <Linha key={n} titulo={n} detalhe="cliente registrado" valor="" />))}

        {area === "equipe" && (
          <Vazio texto="Salão único: você é o profissional. Equipe entra quando houver outros profissionais cadastrados — nada inventado." />
        )}

        {area === "config" && (<>
          <Linha titulo={profile.brandName || "CHEFE"} detalhe="marca" valor="" />
          <Linha titulo={`Avatar: ${profile.mascote || "lobinho"}`} detalhe="assistente protagonista" valor="" />
          <Linha titulo={`Expediente ${String(profile.serviceOpenHour).padStart(2, "0")}h–${String(profile.serviceCloseHour).padStart(2, "0")}h`} detalhe="horário de funcionamento" valor="" />
          <Linha titulo={profile.contasVinculadas?.instagram || "Instagram não cadastrado"} detalhe="rede social" valor="" />
        </>)}
      </div>
    </section>
  );
}

function Linha({ titulo, detalhe, valor }: { titulo: string; detalhe: string; valor: string }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10">
      <span><span className="block font-bold text-white">{titulo}</span><span className="text-xs text-zinc-400">{detalhe}</span></span>
      {valor && <span className="font-black text-cyan-300">{valor}</span>}
    </div>
  );
}
function Vazio({ texto }: { texto: string }) {
  return <p className="rounded-2xl bg-white/[0.04] px-4 py-5 text-sm text-zinc-400 ring-1 ring-white/10">{texto}</p>;
}
