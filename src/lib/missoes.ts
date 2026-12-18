// ORDEM 68 — missões verificáveis do assistente protagonista.
export type EstadoMissao = "identificada"|"analisando"|"aguardando-informacao"|"aguardando-confirmacao"|"executando"|"concluida-com-evidencia"|"falhou"|"intervencao";
export interface Missao { id:string; objetivo:string; estado:EstadoMissao; evidencia?:string; }
export function transicaoValida(de:EstadoMissao, para:EstadoMissao):boolean{
  if(de==="concluida-com-evidencia"||de==="falhou") return false;
  if(para==="concluida-com-evidencia") return de==="executando";
  return true;
}
export function concluir(m:Missao, evidencia:string):Missao{
  if(!evidencia.trim()) return {...m, estado:"intervencao"};
  if(!transicaoValida(m.estado,"concluida-com-evidencia")) return m;
  return {...m, estado:"concluida-com-evidencia", evidencia};
}
