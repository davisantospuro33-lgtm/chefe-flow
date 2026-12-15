import { useEffect, useState } from "react";
import { Link2, Play, X, ExternalLink } from "lucide-react";
import { useChefeStore } from "@/lib/chefe-store";

export type ContaVinculada = { instagram?: string; tiktok?: string; x?: string };
const KEY = "chefe-contas-vinculadas";

export function lerContas(): ContaVinculada {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}

export function LogoInstagram({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" aria-label="Instagram"><g fill="none" stroke="#fff" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /></g><circle cx="17.2" cy="6.8" r="1.3" fill="#fff" /></svg>);
}
export function LogoTikTok({ size = 15 }: { size?: number }) {
  const d = "M16.6 3c.4 2.2 1.8 3.6 4 3.9v3c-1.5 0-2.9-.5-4-1.3v6.6c0 3.4-2.5 5.8-5.8 5.8A5.7 5.7 0 0 1 5 15.3c0-3.2 2.6-5.7 5.9-5.6v3.1c-1.5-.3-2.9.7-2.9 2.4 0 1.5 1.2 2.7 2.8 2.7 1.7 0 2.8-1.2 2.8-3V3h3z";
  return (<svg width={size} height={size} viewBox="0 0 24 24" aria-label="TikTok"><path fill="#25F4EE" transform="translate(-1,0)" d={d} /><path fill="#FE2C55" transform="translate(1,0)" d={d} /><path fill="#fff" d={d} /></svg>);
}
export function LogoX({ size = 13 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" aria-label="X"><path fill="#fff" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2zm-1.1 18h1.7L7.1 3.9H5.3L17.8 20z" /></svg>);
}

const REDES = [
  { id: "instagram" as const, nome: "Instagram", url: "https://www.instagram.com/", Logo: LogoInstagram, cls: "bg-[linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)]" },
  { id: "tiktok" as const, nome: "TikTok", url: "https://www.tiktok.com/@", Logo: LogoTikTok, cls: "bg-black" },
];

export function ContasVinculadas({ editavel = false }: { editavel?: boolean }) {
  const [contas, setContas] = useState<ContaVinculada>({});
  const [editando, setEditando] = useState<string | null>(null);
  const [valor, setValor] = useState("");
  const [janela, setJanela] = useState<string | null>(null);
  const portfolio = useChefeStore((s) => s.portfolio);
  const profileContas = useChefeStore((s) => s.profile.contasVinculadas);
  const updateProfile = useChefeStore((s) => s.updateProfile);
  useEffect(() => { setContas({ ...lerContas(), ...profileContas }); }, [profileContas]);
  const salvar = (id: keyof ContaVinculada) => {
    const handle = valor.trim().replace(/^@/, "");
    const next = { ...contas, [id]: handle || undefined };
    setContas(next); localStorage.setItem(KEY, JSON.stringify(next)); void updateProfile({ contasVinculadas: next }); setEditando(null);
  };
  return (
    <div>
      <div className="flex items-center justify-center">
        <span className="z-10 -mr-2 grid h-9 w-9 place-items-center rounded-full border-2 border-background bg-[linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)]"><LogoInstagram size={17} /></span>
        <span className="z-10 -mr-2 grid h-9 w-9 place-items-center rounded-full border-2 border-background bg-black"><LogoTikTok size={16} /></span>
        <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-background bg-black"><LogoX size={13} /></span>
      </div>
      <div className={editavel ? "" : "mt-3 grid grid-cols-2 gap-2.5"}>
      {REDES.map(({ id, nome, url, Logo, cls }) => {
        const handle = contas[id];
        const card = (
          <div className={`relative rounded-2xl border border-border bg-background ${editavel ? "mt-3 p-3.5" : "h-full p-3"}`}>
            {editavel && (
              <button type="button" aria-label={`Vincular ${nome}`} onClick={(e) => { e.preventDefault(); setEditando(editando === id ? null : id); setValor(handle ?? ""); }} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-border">
                <Link2 className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${cls}`}><Logo /></span>
              <div className="min-w-0">
                <p className="text-[13px] font-black leading-tight">{nome}</p>
                <p className="truncate text-[11px] text-muted-foreground">{handle ? `@${handle}` : editavel ? "Toque no elo para vincular" : "Ainda não vinculado"}</p>
              </div>
            </div>
            {editavel && editando === id && (
              <div className="mt-3 flex gap-2">
                <input autoFocus value={valor} onChange={(e) => setValor(e.target.value)} placeholder="@seu.perfil" className="min-w-0 flex-1 rounded-xl bg-white/[0.05] px-3 py-2 text-sm outline-none ring-1 ring-border" />
                <button type="button" onClick={() => salvar(id)} className="rounded-xl bg-foreground px-3.5 text-xs font-black text-background">Vincular</button>
              </div>
            )}
            {!editavel && handle && (
              <iframe title={`Perfil ${nome}`} src={id === "instagram" ? `https://www.instagram.com/${handle}/embed` : `https://www.tiktok.com/@${handle}`} className="pointer-events-none mt-3 h-56 w-full rounded-xl border border-border bg-background" loading="lazy" />
            )}
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((i) => {
                const item = portfolio.filter((x) => id === "tiktok" ? x.mediaType === "video" : x.mediaType !== "video")[i];
                return (
                  <div key={i} className="relative aspect-[0.92] overflow-hidden rounded-lg bg-gradient-to-br from-muted to-background ring-1 ring-border">
                    {item && (item.mediaType === "video" ? <video src={item.url} muted playsInline className="h-full w-full object-cover" /> : <img src={item.url} alt="" className="h-full w-full object-cover" loading="lazy" />)}
                    {id === "tiktok" && item && <Play className="absolute inset-0 m-auto h-3.5 w-3.5 text-white drop-shadow" />}
                  </div>
                );
              })}
            </div>
          </div>
        );
        return handle && !editavel ? (
          <button key={id} type="button" onClick={() => setJanela(id)} className="block w-full text-left">{card}</button>
        ) : (
          <div key={id}>{card}</div>
        );
      })}
      </div>
      {janela && (() => {
        const rede = REDES.find((r) => r.id === janela)!;
        const handle = contas[rede.id];
        const itens = portfolio.filter((x) => rede.id === "tiktok" ? x.mediaType === "video" : x.mediaType !== "video");
        return (
          <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3" onClick={() => setJanela(null)}>
            <div className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-background p-4" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2.5">
                <img src={`https://unavatar.io/${rede.id}/${handle}`} alt="" className="h-10 w-10 rounded-full object-cover ring-1 ring-border" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-black">@{handle}</p><p className="text-[11px] text-muted-foreground">{rede.nome}</p></div>
                <button type="button" aria-label="Fechar" onClick={() => setJanela(null)} className="grid h-8 w-8 place-items-center rounded-full border border-border"><X className="h-4 w-4" /></button>
              </div>
              <iframe title={`Perfil ${rede.nome}`} src={rede.id === "instagram" ? `https://www.instagram.com/${handle}/embed` : `https://www.tiktok.com/@${handle}`} className="mt-3 h-[420px] w-full rounded-2xl border border-border bg-background" loading="lazy" />
              {!editavel && handle && (
              <iframe title={`Perfil ${nome}`} src={id === "instagram" ? `https://www.instagram.com/${handle}/embed` : `https://www.tiktok.com/@${handle}`} className="pointer-events-none mt-3 h-56 w-full rounded-xl border border-border bg-background" loading="lazy" />
            )}
            <div className="mt-3 grid grid-cols-3 gap-1.5">
                {itens.length === 0 && <p className="col-span-3 py-6 text-center text-xs text-muted-foreground">Nenhuma postagem aqui ainda.</p>}
                {itens.map((item) => (
                  <div key={item.id} className="relative aspect-[0.85] overflow-hidden rounded-lg ring-1 ring-border">
                    {item.mediaType === "video" ? <video src={item.url} autoPlay loop muted playsInline className="h-full w-full object-cover" /> : <img src={item.url} alt="" className="h-full w-full object-cover" loading="lazy" />}
                    {item.mediaType === "video" && <Play className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow" />}
                  </div>
                ))}
              </div>
              <a href={`${rede.url}${handle}`} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-background">Abrir no {rede.nome} <ExternalLink className="h-3.5 w-3.5" /></a>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
