// ORDEM 85 — coerência status × expediente: fora do expediente nunca "disponível".
export function statusEfetivo(status:string, agora:Date, abre:number, fecha:number, dias:number[]):string{
  const h=agora.getHours();
  const dentro=dias.includes(agora.getDay()) && h>=abre && h<fecha;
  if(!dentro && status==="available") return "closed";
  return status;
}
