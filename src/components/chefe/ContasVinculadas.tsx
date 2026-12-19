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
            {portfolio.some((x) => id === "tiktok" ? x.mediaType === "video" : x.mediaType !== "video") && (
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
            )}
            {!editavel && handle && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider">
                Abrir perfil <ExternalLink className="h-3 w-3" />
              </p>
            )}
          </div>
        );
        return handle && !editavel ? (
          <a key={id} href={`${url}${handle}`} target="_blank" rel="noreferrer" className="block w-full text-left" aria-label={`Abrir ${nome} @${handle}`}>{card}</a>
        ) : (
          <div key={id}>{card}</div>
        );
      })}
      </div>
    </div>
  );
}
