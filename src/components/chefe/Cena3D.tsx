import { useEffect, useRef } from "react";
// Geometria 3D real via WebGL puro: piso, estação com volume, câmera perspectiva e luz.
export function Cena3D(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current; if(!c) return;
    const gl=c.getContext("webgl"); if(!gl) return;
    const vs=`attribute vec3 p;attribute vec3 n;uniform mat4 m;varying vec3 vn;void main(){vn=n;gl_Position=m*vec4(p,1.);}`;
    const fs=`precision mediump float;varying vec3 vn;void main(){vec3 L=normalize(vec3(.4,.8,.5));float d=max(dot(normalize(vn),L),0.);gl_FragColor=vec4(vec3(.12,.12,.14)+d*vec3(.75,.78,.85),1.);}`;
    const sh=(t:number,s:string)=>{const x=gl.createShader(t)!;gl.shaderSource(x,s);gl.compileShader(x);return x;};
    const pr=gl.createProgram()!;gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
    // caixa da estação + piso: vértices com normais
    const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const f:[number[],number[]][]=[
        [[x,y,z+d],[0,0,1]],[[x+w,y,z+d],[0,0,1]],[[x+w,y+h,z+d],[0,0,1]],[[x,y+h,z+d],[0,0,1]],
        [[x,y+h,z],[0,1,0]],[[x+w,y+h,z],[0,1,0]],[[x+w,y+h,z+d],[0,1,0]],[[x,y+h,z+d],[0,1,0]],
        [[x+w,y,z],[1,0,0]],[[x+w,y,z+d],[1,0,0]],[[x+w,y+h,z+d],[1,0,0]],[[x+w,y+h,z],[1,0,0]],
      ];
      const idx=[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11];
      return idx.flatMap(i=>[...f[i][0],...f[i][1]]);
    };
    const verts=new Float32Array([...box(-3,-1.2,-2,6,.1,4),...box(-1.4,-1.1,-.6,2.8,.9,1.1),...box(-3,-1.2,-2.1,6,3,.1)]);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
    const pl=gl.getAttribLocation(pr,"p"),nl=gl.getAttribLocation(pr,"n");
    gl.enableVertexAttribArray(pl);gl.vertexAttribPointer(pl,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(nl);gl.vertexAttribPointer(nl,3,gl.FLOAT,false,24,12);
    gl.enable(gl.DEPTH_TEST);
    const ml=gl.getUniformLocation(pr,"m");
    let raf=0;
    const draw=(t:number)=>{
      c.width=c.clientWidth*2;c.height=c.clientHeight*2;gl.viewport(0,0,c.width,c.height);
      gl.clearColor(.02,.02,.03,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const a=Math.sin(t/2400)*.25, f=1/Math.tan(.55), asp=c.width/c.height, near=.1, far=20;
      const m=new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
      const ry=new Float32Array([Math.cos(a),0,-Math.sin(a),0, 0,1,0,0, Math.sin(a),0,Math.cos(a),0, 0,-.2,-6,1]);
      const out=new Float32Array(16);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=m[k*4+i]*ry[j*4+k];out[j*4+i]=s;}
      gl.uniformMatrix4fv(ml,false,out);
      gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(raf);
  },[]);
  return <canvas ref={ref} className="h-[420px] w-full rounded-[2rem]" aria-label="Ambiente 3D Empresa Viva" />;
}
