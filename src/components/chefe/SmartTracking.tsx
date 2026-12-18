import { useState } from "react";
import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";
import { statusEfetivo } from "@/lib/status-expediente";

function distanciaKm(a: number, b: number, c: number, d: number) {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function SmartTracking() {
  const profile = useChefeStore((s) => s.profile);
  const { presencial, queue, waitMinutes, nextFree } = useSchedule();
  const statusBruto = useChefeStore((s) => s.status);
  const status = statusEfetivo(statusBruto, new Date(), profile.serviceOpenHour, profile.serviceCloseHour, profile.serviceDays, profile.origemSalva.expediente);
  const [endereco, setEndereco] = useState("");
  const [km, setKm] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const deslocMin = km !== null ? Math.max(5, Math.round(km * 3)) : null;
  const sairEm = deslocMin !== null ? waitMinutes - deslocMin - 10 : null;

  function localizar() {
    if (!navigator.geolocation) { setErro("Localização não disponível neste aparelho."); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (profile.latitude && profile.longitude)
          setKm(distanciaKm(pos.coords.latitude, pos.coords.longitude, profile.latitude, profile.longitude));
        else setErro("Profissional ainda não cadastrou a localização.");
      },
      () => setErro("Localização não autorizada — você pode informar o endereço manualmente."),
    );
  }

  return (
    <section className="relative z-10 mx-4 mt-3 rounded-3xl border border-border bg-background/80 p-4 backdrop-blur">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Acompanhamento inteligente</p>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div><b className="block text-xl">{presencial}</b><small className="text-muted-foreground">presencial</small></div>
        <div><b className="block text-xl">{queue.length}</b><small className="text-muted-foreground">no encaixe</small></div>
        <div><b className="block text-xl">~{waitMinutes}min</b><small className="text-muted-foreground">previsão</small></div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {status === "closed" ? "Encerrado agora · próxima vaga na agenda prevista:" : "Próxima vaga estimada:"} {nextFree ? new Date(nextFree).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "sem vaga"} · previsão, não garantia — recalcula com o movimento real.
      </p>
      <div className="mt-3 flex gap-2">
        <input value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Seu endereço (opcional)"
          className="min-w-0 flex-1 rounded-2xl border border-border bg-background px-3 py-2.5 text-sm" />
        <button type="button" onClick={localizar} className="rounded-2xl bg-foreground px-4 text-xs font-black uppercase text-background">Localizar</button>
      </div>
      {km !== null && (
        <p className="mt-2 text-sm">
          Distância geográfica aproximada em linha reta: <b>{km.toFixed(1)} km</b> · deslocamento estimado ~{deslocMin} min (estimativa própria, sem trânsito real; rota depende de provedor de mapas).
          {sairEm !== null && (sairEm > 0
            ? <> Saia em ~<b>{sairEm} min</b> para chegar com tranquilidade.</>
            : <> <b>Hora de sair</b> para não perder sua vez.</>)}
        </p>
      )}
      {erro && <p className="mt-2 text-xs text-muted-foreground">{erro}</p>}
      <p className="mt-2 text-[11px] text-muted-foreground">Localização voluntária, usada só para calcular distância e hora de sair.</p>
    </section>
  );
}
