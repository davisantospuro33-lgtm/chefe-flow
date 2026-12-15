import { useState } from "react";
import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";

export function AgentesEspecializados() {
  const servicos = useChefeStore((s) => s.servicos);
  const { presencial, queue, waitMinutes, nextFree } = useSchedule();
  const [pergunta, setPergunta] = useState("");
  const [resposta, setResposta] = useState("");
  const hora = nextFree ? new Date(nextFree).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "sem vaga";
  const agentes = [
    { nome: "Recepção", texto: presencial > 0 ? `Orienta: ${presencial} presencial, encaixe aguardando prioridade.` : "Orienta: movimento livre para novos clientes." },
    { nome: "Serviços", texto: servicos.length ? `${servicos.length} serviços ativos no catálogo.` : "Nenhum serviço cadastrado ainda." },
    { nome: "Agenda", texto: `Próxima vaga estimada às ${hora}.` },
    { nome: "Fila e encaixe", texto: `${queue.length} aguardando · previsão ~${waitMinutes} min.` },
    { nome: "Smart Tracking", texto: "Previsão e hora de sair pela mesma fonte operacional." },
    { nome: "Coordenador", texto: "Recomenda, explica impacto e só executa com sua aprovação." },
  ];
  function perguntar() {
    const q = pergunta.toLowerCase();
    if (q.includes("fila")) setResposta(`${presencial} presencial e ${queue.length} no encaixe. Previsão ~${waitMinutes} min.`);
    else if (q.includes("hor") || q.includes("agenda") || q.includes("vaga")) setResposta(`Próxima vaga estimada às ${hora}.`);
    else if (q.includes("servi")) setResposta(servicos.length ? servicos.map((s) => `${s.nome}: R$ ${s.preco}, ${s.tempoMin} min`).join(" · ") : "Nenhum serviço cadastrado.");
    else if (q.includes("espera") || q.includes("demora")) setResposta(presencial > 0 ? `A espera vem dos ${presencial} presenciais com prioridade.` : "Sem fila presencial; espera é só da sequência virtual.");
    else setResposta("Posso responder sobre fila, agenda, serviços e espera com os dados reais da operação.");
  }
  return (
    <section className="rounded-3xl border border-border bg-background p-4">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Agentes especializados</p>
      <div className="mt-2 space-y-2">
        {agentes.map((a) => (
          <div key={a.nome} className="flex gap-3 rounded-2xl border border-border p-3">
            <b className="w-28 shrink-0 text-sm">{a.nome}</b>
            <p className="text-xs text-muted-foreground">{a.texto}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Pergunte: como está minha fila?"
          className="min-w-0 flex-1 rounded-2xl border border-border bg-background px-3 py-2.5 text-sm" />
        <button type="button" onClick={perguntar} className="rounded-2xl bg-foreground px-4 text-xs font-black uppercase text-background">Perguntar</button>
      </div>
      {resposta && <p className="mt-2 rounded-2xl border border-border p-3 text-sm">{resposta}</p>}
      <p className="mt-2 text-[11px] text-muted-foreground">Respostas por regras sobre dados reais, sem IA generativa simulada. Consulta e recomendação livres; mudança sensível só com sua aprovação. WhatsApp oficial: estrutura preparada, aguardando credenciais.</p>
    </section>
  );
}
