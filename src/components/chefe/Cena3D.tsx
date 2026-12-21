import { useEffect, useRef, useState } from "react";

// ORDEM 115 — Empresa Viva: geometria 3D real (WebGL puro, sem dependência
// paga). Ambiente original CEO CHEFE: salão de comando grafite com madeira,
// vidro iluminado, seis estações com telas, plataforma central e protagonista
// procedural animado (corpo/cabeça/orelhas/focinho/cauda em volume 3D —
// solução procedural honesta, não modelo externo nem imagem 2D fingindo 3D).
// Iluminação difusa + especular simples, sombras projetadas falsas no piso,
// câmera orbital suave, DPR limitado p/ Android e fallback sem WebGL.

type RGB = [number, number, number];

export function Cena3D({
  altura = 460,
  atividade = {},
}: {
  altura?: number;
  atividade?: Record<string, boolean>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [semWebgl, setSemWebgl] = useState(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const gl = c.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) {
      setSemWebgl(true);
      return;
    }
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const vs = `attribute vec3 p;attribute vec3 n;attribute vec3 col;uniform mat4 m;varying vec3 vn;varying vec3 vc;varying vec3 vp;
      void main(){vn=n;vc=col;vp=p;gl_Position=m*vec4(p,1.);}`;
    const fs = `precision mediump float;varying vec3 vn;varying vec3 vc;varying vec3 vp;
      void main(){
        vec3 N=normalize(vn);
        vec3 L=normalize(vec3(.45,.85,.55));
        vec3 L2=normalize(vec3(-.6,.35,.4));
        float dif=max(dot(N,L),0.);
        float dif2=max(dot(N,L2),0.)*.35;
        vec3 V=normalize(vec3(0.,.25,1.));
        float spec=pow(max(dot(reflect(-L,N),V),0.),28.)*.35;
        float fog=clamp(1.-(-vp.z-1.)*.045,.72,1.);
        vec3 cor=(vc*(.30+dif*.85+dif2)+spec)*fog;
        gl_FragColor=vec4(cor,1.);
      }`;
    const sh = (t: number, s: string) => {
      const x = gl.createShader(t)!;
      gl.shaderSource(x, s);
      gl.compileShader(x);
      return x;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    gl.useProgram(pr);

    // Caixa com 6 faces, normais e cor por vértice.
    const box = (
      out: number[],
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      cor: RGB,
    ) => {
      const x2 = x + w,
        y2 = y + h,
        z2 = z + d;
      const faces: [number[][], number[]][] = [
        [
          [
            [x, y, z2],
            [x2, y, z2],
            [x2, y2, z2],
            [x, y2, z2],
          ],
          [0, 0, 1],
        ],
        [
          [
            [x2, y, z],
            [x, y, z],
            [x, y2, z],
            [x2, y2, z],
          ],
          [0, 0, -1],
        ],
        [
          [
            [x, y2, z2],
            [x2, y2, z2],
            [x2, y2, z],
            [x, y2, z],
          ],
          [0, 1, 0],
        ],
        [
          [
            [x, y, z],
            [x2, y, z],
            [x2, y, z2],
            [x, y, z2],
          ],
          [0, -1, 0],
        ],
        [
          [
            [x2, y, z2],
            [x2, y, z],
            [x2, y2, z],
            [x2, y2, z2],
          ],
          [1, 0, 0],
        ],
        [
          [
            [x, y, z],
            [x, y, z2],
            [x, y2, z2],
            [x, y2, z],
          ],
          [-1, 0, 0],
        ],
      ];
      const idx = [0, 1, 2, 0, 2, 3];
      for (const [quad, normal] of faces)
        for (const i of idx) out.push(...quad[i], ...normal, ...cor);
    };

    const GRAFITE: RGB = [0.1, 0.11, 0.14];
    const GRAFITE2: RGB = [0.16, 0.18, 0.23];
    const MADEIRA: RGB = [0.42, 0.28, 0.16];
    const MADEIRA2: RGB = [0.55, 0.37, 0.21];
    const VIDRO: RGB = [0.2, 0.42, 0.52];
    const LUZ: RGB = [1.0, 0.82, 0.45];
    const LUZ_FRIA: RGB = [0.55, 0.85, 1.0];
    const VERDE: RGB = [0.15, 0.85, 0.45];
    const PELO: RGB = [0.62, 0.66, 0.74];
    const PELO_ESCURO: RGB = [0.3, 0.33, 0.42];
    const CREME: RGB = [0.95, 0.9, 0.8];
    const ROUPA: RGB = [0.08, 0.1, 0.16];
    const DETALHE: RGB = [0.1, 0.55, 1];

    const cenaEstatica = (): number[] => {
      const v: number[] = [];
      // Piso em tábuas alternadas (profundidade perceptível)
      for (let i = 0; i < 9; i++)
        box(v, -4.5 + i, -1.62, -3.4, 0.98, 0.12, 6.4, i % 2 ? MADEIRA : MADEIRA2);
      // Parede de fundo com painéis e faixa de luz
      box(v, -4.5, -1.5, -3.55, 9, 4.6, 0.18, GRAFITE);
      for (let i = 0; i < 5; i++)
        box(v, -4.1 + i * 1.7, -1.1, -3.34, 1.35, 3.1, 0.06, i % 2 ? GRAFITE2 : [0.13, 0.16, 0.22]);
      box(v, -4.5, 2.55, -3.3, 9, 0.1, 0.08, LUZ);
      box(v, -4.5, -1.48, -3.3, 9, 0.07, 0.08, LUZ_FRIA);
      // Pilares laterais com filete luminoso
      for (const px of [-4.35, 4.05]) {
        box(v, px, -1.5, -1.6, 0.32, 4.4, 0.32, GRAFITE2);
        box(v, px + 0.12, -1.5, -1.26, 0.08, 4.4, 0.04, LUZ);
      }
      // Teto parcial + luminárias suspensas
      box(v, -4.5, 3.05, -3.5, 9, 0.14, 3.2, GRAFITE);
      for (const lx of [-2.6, 0, 2.6]) {
        box(v, lx - 0.04, 2.55, -1.15, 0.08, 0.5, 0.08, GRAFITE2);
        box(v, lx - 0.55, 2.42, -1.35, 1.1, 0.09, 0.5, LUZ);
      }
      // Seis estações: bancada, tela iluminada, base e ponto de status
      const coresTela: RGB[] = [LUZ_FRIA, VERDE, LUZ, [0.75, 0.55, 1.0], [0.3, 0.8, 0.95], DETALHE];
      for (let i = 0; i < 6; i++) {
        const lado = i < 3 ? -1 : 1;
        const fila = i % 3;
        const x = lado * (1.98 + fila * 0.1) - 0.62;
        const z = -2.55 + fila * 1.28;
        box(v, x, -1.5, z, 1.24, 0.78, 0.62, GRAFITE2); // bancada
        box(v, x - 0.04, -0.78, z - 0.04, 1.32, 0.08, 0.7, MADEIRA2); // tampo
        box(v, x + 0.14, -0.7, z + 0.08, 0.96, 0.66, 0.07, [0.05, 0.06, 0.08]); // moldura tela
        box(v, x + 0.2, -0.64, z + 0.16, 0.84, 0.54, 0.03, coresTela[i]); // tela acesa
        box(v, x + 0.52, -0.86, z + 0.3, 0.2, 0.16, 0.1, GRAFITE); // suporte
        for (let b = 0; b < 3; b++)
          box(
            v,
            x + 0.28 + b * 0.26,
            -0.58,
            z + 0.2,
            0.16,
            0.1 + b * 0.09,
            0.02,
            [0.04, 0.06, 0.08],
          );
        box(v, x + 1.02, -0.66, z + 0.55, 0.12, 0.12, 0.12, VERDE); // status
        // sombra projetada da bancada
        box(v, x - 0.08, -1.495, z + 0.55, 1.4, 0.012, 0.5, [0.16, 0.1, 0.06]);
      }
      // Plataforma central do protagonista + anel de luz
      box(v, -1.05, -1.52, -0.55, 2.1, 0.16, 1.9, GRAFITE2);
      box(v, -1.12, -1.4, -0.62, 2.24, 0.05, 0.08, LUZ);
      box(v, -1.12, -1.4, 1.3, 2.24, 0.05, 0.08, LUZ);
      box(v, -1.12, -1.4, -0.62, 0.08, 0.05, 2.0, LUZ);
      box(v, 1.04, -1.4, -0.62, 0.08, 0.05, 2.0, LUZ);
      // Painel-vidro atrás do protagonista (identidade do universo)
      box(v, -0.95, -0.2, -1.55, 1.9, 2.5, 0.08, VIDRO);
      box(v, -0.95, 2.22, -1.5, 1.9, 0.09, 0.06, LUZ);
      box(v, -0.3, 1.55, -1.44, 0.6, 0.12, 0.05, LUZ); // coroa de luz abstrata
      box(v, -0.3, 1.55, -1.44, 0.12, 0.34, 0.05, LUZ);
      box(v, 0.18, 1.55, -1.44, 0.12, 0.34, 0.05, LUZ);
      return v;
    };

    // Protagonista procedural: lobinho em volume, animado por deslocamento.
    const protagonista = (t: number): number[] => {
      const v: number[] = [];
      const bob = reduzido ? 0 : Math.sin(t / 620) * 0.045;
      const balanco = reduzido ? 0 : Math.sin(t / 900) * 0.03;
      const y = -1.36 + bob;
      // sombra
      box(v, -0.52, -1.355, 0.02, 1.04, 0.015, 0.72, [0.05, 0.05, 0.07]);
      // pernas + sapatos
      box(v, -0.3, y, 0.18, 0.22, 0.52, 0.26, ROUPA);
      box(v, 0.1, y, 0.18, 0.22, 0.52, 0.26, ROUPA);
      box(v, -0.34, y, 0.34, 0.28, 0.13, 0.34, CREME);
      box(v, 0.08, y, 0.34, 0.28, 0.13, 0.34, CREME);
      // tronco (jaqueta) + faixa azul elétrica
      box(v, -0.44, y + 0.5, 0.1, 0.88, 0.78, 0.46, ROUPA);
      box(v, -0.44, y + 0.86, 0.57, 0.88, 0.1, 0.03, DETALHE);
      box(v, -0.1, y + 0.5, 0.57, 0.2, 0.78, 0.03, CREME);
      // braços (um acenando levemente)
      box(v, -0.7, y + 0.62, 0.14, 0.24, 0.62, 0.28, ROUPA);
      box(v, -0.68, y + 0.44, 0.16, 0.22, 0.22, 0.26, PELO);
      const aceno = reduzido ? 0 : Math.sin(t / 480) * 0.1;
      box(v, 0.48, y + 0.98 + aceno, 0.14, 0.24, 0.58, 0.28, ROUPA);
      box(v, 0.5, y + 1.52 + aceno, 0.16, 0.22, 0.24, 0.26, PELO);
      // cauda
      box(v, -0.16 + balanco, y + 0.42, -0.38, 0.3, 0.3, 0.48, PELO_ESCURO);
      box(v, -0.12 + balanco * 1.6, y + 0.62, -0.72, 0.24, 0.26, 0.36, CREME);
      // cabeça
      const hy = y + 1.3;
      box(v, -0.42, hy, 0.02, 0.84, 0.74, 0.68, PELO);
      box(v, -0.42, hy + 0.52, 0.02, 0.84, 0.22, 0.68, PELO_ESCURO); // topo
      // orelhas com interior
      box(v, -0.44, hy + 0.72, 0.06, 0.24, 0.42, 0.16, PELO_ESCURO);
      box(v, 0.2, hy + 0.72, 0.06, 0.24, 0.42, 0.16, PELO_ESCURO);
      box(v, -0.38, hy + 0.8, 0.22, 0.12, 0.26, 0.03, [0.95, 0.55, 0.6]);
      box(v, 0.26, hy + 0.8, 0.22, 0.12, 0.26, 0.03, [0.95, 0.55, 0.6]);
      // focinho + nariz + olhos
      box(v, -0.24, hy + 0.08, 0.62, 0.48, 0.34, 0.34, CREME);
      box(v, -0.11, hy + 0.3, 0.92, 0.22, 0.14, 0.1, [0.05, 0.05, 0.08]);
      box(v, -0.3, hy + 0.46, 0.68, 0.13, 0.17, 0.04, [0.04, 0.04, 0.07]);
      box(v, 0.17, hy + 0.46, 0.68, 0.13, 0.17, 0.04, [0.04, 0.04, 0.07]);
      box(v, -0.26, hy + 0.56, 0.71, 0.05, 0.05, 0.02, [1, 1, 1]);
      box(v, 0.21, hy + 0.56, 0.71, 0.05, 0.05, 0.02, [1, 1, 1]);
      box(v, -0.32, hy + 0.66, 0.68, 0.17, 0.05, 0.03, PELO_ESCURO);
      box(v, 0.15, hy + 0.66, 0.68, 0.17, 0.05, 0.03, PELO_ESCURO);
      box(v, -0.4, hy + 0.22, 0.66, 0.14, 0.09, 0.03, [0.96, 0.62, 0.58]);
      box(v, 0.26, hy + 0.22, 0.66, 0.14, 0.09, 0.03, [0.96, 0.62, 0.58]);
      box(v, -0.09, y + 0.98, 0.58, 0.18, 0.18, 0.04, DETALHE);
      // bochechas
      box(v, -0.44, hy + 0.02, 0.3, 0.16, 0.3, 0.34, CREME);
      box(v, 0.28, hy + 0.02, 0.3, 0.16, 0.3, 0.34, CREME);
      return v;
    };

    // ORDEM 118 — elenco: cinco especialistas com silhueta própria nas
    // estações (procedural honesto, sem fingir GLB/PBR). Só se movem
    // trabalhando quando há atividade real da especialidade.
    const personagem = (
      v: number[],
      cx: number,
      cz: number,
      escala: number,
      pelo: RGB,
      focinho: RGB,
      orelha: "redonda" | "caida" | "longa" | "triangulo" | "pontuda",
      roupa: RGB,
      ativo: boolean,
      t: number,
      fase: number,
    ) => {
      const e = escala;
      const bob = ativo && !reduzido ? Math.abs(Math.sin(t / 300 + fase)) * 0.07 * e : 0;
      const y = -1.5 + bob;
      box(v, cx - 0.3 * e, -1.495, cz - 0.05 * e, 0.6 * e, 0.015, 0.5 * e, [0.05, 0.05, 0.07]);
      box(v, cx - 0.2 * e, y, cz, 0.16 * e, 0.34 * e, 0.2 * e, roupa);
      box(v, cx + 0.06 * e, y, cz, 0.16 * e, 0.34 * e, 0.2 * e, roupa);
      box(v, cx - 0.32 * e, y + 0.32 * e, cz - 0.02 * e, 0.64 * e, 0.58 * e, 0.38 * e, roupa);
      box(v, cx - 0.32 * e, y + 0.58 * e, cz + 0.37 * e, 0.64 * e, 0.08 * e, 0.03 * e, DETALHE);
      const hy = y + 0.92 * e;
      box(v, cx - 0.3 * e, hy, cz - 0.04 * e, 0.6 * e, 0.54 * e, 0.5 * e, pelo);
      box(v, cx - 0.16 * e, hy + 0.04 * e, cz + 0.42 * e, 0.32 * e, 0.24 * e, 0.22 * e, focinho);
      box(
        v,
        cx - 0.07 * e,
        hy + 0.2 * e,
        cz + 0.62 * e,
        0.14 * e,
        0.09 * e,
        0.07 * e,
        [0.05, 0.05, 0.08],
      );
      box(
        v,
        cx - 0.2 * e,
        hy + 0.34 * e,
        cz + 0.45 * e,
        0.09 * e,
        0.12 * e,
        0.03 * e,
        [0.04, 0.04, 0.07],
      );
      box(
        v,
        cx + 0.12 * e,
        hy + 0.34 * e,
        cz + 0.45 * e,
        0.09 * e,
        0.12 * e,
        0.03 * e,
        [0.04, 0.04, 0.07],
      );
      if (orelha === "redonda") {
        box(v, cx - 0.34 * e, hy + 0.48 * e, cz, 0.2 * e, 0.2 * e, 0.12 * e, pelo);
        box(v, cx + 0.16 * e, hy + 0.48 * e, cz, 0.2 * e, 0.2 * e, 0.12 * e, pelo);
      } else if (orelha === "caida") {
        box(v, cx - 0.42 * e, hy + 0.1 * e, cz, 0.16 * e, 0.48 * e, 0.14 * e, [0.35, 0.22, 0.12]);
        box(v, cx + 0.28 * e, hy + 0.1 * e, cz, 0.16 * e, 0.48 * e, 0.14 * e, [0.35, 0.22, 0.12]);
      } else if (orelha === "longa") {
        box(v, cx - 0.22 * e, hy + 0.52 * e, cz, 0.14 * e, 0.62 * e, 0.1 * e, pelo);
        box(v, cx + 0.1 * e, hy + 0.52 * e, cz, 0.14 * e, 0.62 * e, 0.1 * e, pelo);
        box(
          v,
          cx - 0.18 * e,
          hy + 0.62 * e,
          cz + 0.1 * e,
          0.07 * e,
          0.42 * e,
          0.03 * e,
          [0.95, 0.55, 0.65],
        );
        box(
          v,
          cx + 0.14 * e,
          hy + 0.62 * e,
          cz + 0.1 * e,
          0.07 * e,
          0.42 * e,
          0.03 * e,
          [0.95, 0.55, 0.65],
        );
      } else if (orelha === "triangulo") {
        box(v, cx - 0.3 * e, hy + 0.52 * e, cz, 0.18 * e, 0.3 * e, 0.1 * e, pelo);
        box(v, cx + 0.14 * e, hy + 0.52 * e, cz, 0.18 * e, 0.3 * e, 0.1 * e, pelo);
        box(v, cx + 0.34 * e, y + 0.3 * e, cz - 0.3 * e, 0.12 * e, 0.55 * e, 0.12 * e, pelo);
      } else {
        box(v, cx - 0.32 * e, hy + 0.5 * e, cz, 0.2 * e, 0.4 * e, 0.12 * e, pelo);
        box(v, cx + 0.14 * e, hy + 0.5 * e, cz, 0.2 * e, 0.4 * e, 0.12 * e, pelo);
        box(
          v,
          cx - 0.14 * e,
          y + 0.24 * e,
          cz - 0.52 * e,
          0.3 * e,
          0.3 * e,
          0.5 * e,
          [0.92, 0.45, 0.12],
        );
        box(v, cx - 0.1 * e, y + 0.4 * e, cz - 0.88 * e, 0.22 * e, 0.22 * e, 0.34 * e, CREME);
      }
      if (ativo)
        box(
          v,
          cx - 0.06 * e,
          hy + (orelha === "longa" ? 1.28 : 0.92) * e,
          cz + 0.2 * e,
          0.12 * e,
          0.12 * e,
          0.12 * e,
          VERDE,
        );
    };
    const equipe = (t: number): number[] => {
      const v: number[] = [];
      // Ursinho (Recepção), Cachorrinho (Serviços), Coelhinha (Agenda),
      // Gatinha (Fila e Encaixe), Raposinha (Smart Tracking). Coordenador = Lobinho.
      personagem(
        v,
        -3.15,
        -1.55,
        0.92,
        [0.48, 0.32, 0.18],
        CREME,
        "redonda",
        [0.16, 0.3, 0.42],
        !!atividade["Recepção"],
        t,
        0,
      );
      personagem(
        v,
        -3.05,
        -0.25,
        0.86,
        [0.78, 0.58, 0.34],
        CREME,
        "caida",
        [0.12, 0.38, 0.3],
        !!atividade["Serviços"],
        t,
        1.4,
      );
      personagem(
        v,
        -3.15,
        1.05,
        0.84,
        [0.94, 0.88, 0.9],
        [1, 1, 1],
        "longa",
        [0.55, 0.3, 0.55],
        !!atividade["Agenda"],
        t,
        2.8,
      );
      personagem(
        v,
        3.15,
        -1.55,
        0.84,
        [0.72, 0.72, 0.78],
        CREME,
        "triangulo",
        [0.45, 0.16, 0.3],
        !!atividade["Fila e Encaixe"],
        t,
        4.2,
      );
      personagem(
        v,
        3.1,
        -0.2,
        0.88,
        [0.92, 0.45, 0.12],
        CREME,
        "pontuda",
        [0.1, 0.34, 0.44],
        !!atividade["Smart Tracking"],
        t,
        5.6,
      );
      return v;
    };

    const estatica = cenaEstatica();
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const pl = gl.getAttribLocation(pr, "p");
    const nl = gl.getAttribLocation(pr, "n");
    const cl = gl.getAttribLocation(pr, "col");
    gl.enableVertexAttribArray(pl);
    gl.vertexAttribPointer(pl, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(nl);
    gl.vertexAttribPointer(nl, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(cl);
    gl.vertexAttribPointer(cl, 3, gl.FLOAT, false, 36, 24);
    gl.enable(gl.DEPTH_TEST);
    const ml = gl.getUniformLocation(pr, "m");

    const mul = (a: Float32Array, b: Float32Array) => {
      const out = new Float32Array(16);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          let s = 0;
          for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k];
          out[j * 4 + i] = s;
        }
      return out;
    };

    let raf = 0;
    let vivo = true;
    const draw = (t: number) => {
      if (!vivo) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(c.clientWidth * dpr));
      const h = Math.max(1, Math.round(c.clientHeight * dpr));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.025, 0.03, 0.05, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const verts = new Float32Array([...estatica, ...equipe(t), ...protagonista(t)]);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);

      const a = reduzido ? 0.12 : Math.sin(t / 4200) * 0.3;
      const elev = reduzido ? 0.16 : 0.16 + Math.sin(t / 5600) * 0.05;
      const f = 1 / Math.tan(0.6);
      const asp = w / h;
      const near = 0.1,
        far = 30;
      const proj = new Float32Array([
        f / asp,
        0,
        0,
        0,
        0,
        f,
        0,
        0,
        0,
        0,
        (far + near) / (near - far),
        -1,
        0,
        0,
        (2 * far * near) / (near - far),
        0,
      ]);
      const ry = new Float32Array([
        Math.cos(a),
        0,
        -Math.sin(a),
        0,
        0,
        1,
        0,
        0,
        Math.sin(a),
        0,
        Math.cos(a),
        0,
        0,
        -0.35,
        -7.4,
        1,
      ]);
      const rx = new Float32Array([
        1,
        0,
        0,
        0,
        0,
        Math.cos(elev),
        Math.sin(elev),
        0,
        0,
        -Math.sin(elev),
        Math.cos(elev),
        0,
        0,
        0,
        0,
        1,
      ]);
      gl.uniformMatrix4fv(ml, false, mul(proj, mul(ry, rx)));
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / 9);
      if (!reduzido) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
    };
  }, [JSON.stringify(atividade)]);

  if (semWebgl) {
    return (
      <div
        role="img"
        aria-label="Empresa Viva — ambiente indisponível neste aparelho"
        className="grid w-full place-items-center rounded-[2rem] bg-gradient-to-b from-zinc-900 to-black text-center ring-1 ring-white/10"
        style={{ height: altura }}
      >
        <p className="max-w-[240px] px-4 text-sm text-zinc-300">
          Ambiente 3D indisponível neste aparelho. As estações e o assistente continuam funcionando
          abaixo.
        </p>
      </div>
    );
  }
  return (
    <canvas
      ref={ref}
      className="w-full rounded-[2rem] ring-1 ring-white/10"
      style={{ height: altura }}
      aria-label="Ambiente 3D Empresa Viva com protagonista e seis estações"
    />
  );
}
