import { useEffect, useRef } from "react";
// Cena 3D leve em canvas: profundidade, iluminação e estação Recepção.
// Sem dependência nova; mascote 2D preservado como protagonista híbrido.
export function CenaEmpresaViva(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current; if(!c) return;
    const ctx=c.getContext("2d"); if(!ctx) return;
    let raf=0; const draw=(t:number)=>{
      const w=c.width=c.clientWidth*2, h=c.height=c.clientHeight*2;
      const g=ctx.createLinearGradient(0,0,0,h);
      g.addColorStop(0,"#27272a"); g.addColorStop(.55,"#09090b"); g.addColorStop(1,"#000");
      ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
      // piso em perspectiva
      ctx.strokeStyle="rgba(255,255,255,.14)";
      for(let i=0;i<12;i++){const y=h*.55+Math.pow(i/12,2)*h*.45;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      for(let i=-6;i<=6;i++){ctx.beginPath();ctx.moveTo(w/2+i*w*.04,h*.55);ctx.lineTo(w/2+i*w*.22,h);ctx.stroke();}
      // luz ambiente pulsante sutil
      const r=w*.5+Math.sin(t/900)*w*.03;
      const rg=ctx.createRadialGradient(w*.72,h*.18,0,w*.72,h*.18,r);
      rg.addColorStop(0,"rgba(255,255,255,.28)"); rg.addColorStop(1,"transparent");
      ctx.fillStyle=rg; ctx.fillRect(0,0,w,h);
      // estação Recepção
      ctx.fillStyle="rgba(255,255,255,.08)";
      ctx.beginPath(); ctx.roundRect(w*.08,h*.58,w*.84,h*.2,24); ctx.fill();
      ctx.fillStyle="#fff"; ctx.font=`700 ${Math.max(22,w*.035)}px system-ui`;
      ctx.fillText("RECEPÇÃO",w*.14,h*.68);
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(raf);
  },[]);
  return <canvas ref={ref} className="h-[420px] w-full rounded-[2rem]" aria-label="Ambiente Empresa Viva" />;
}
