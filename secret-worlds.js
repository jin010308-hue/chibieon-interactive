// Secret backgrounds earned with a store stamp (user request 2026-12-26): each one belongs to a secret costume.
//   emerald = the lion: the Emerald City of Baum's 1900 novel (public domain; nothing from the 1939 film)
//   jewel   = the genie: the underground jewel garden of the original Aladdin tale, thirty steps up to the hanging lamp
//   palace  = Poseidon: his golden palace on the sea floor (Iliad, book 13)
// The places are modelled and lit offline (Blender/Cycles, own scripts); the app gets the light as pictures on simple shapes:
//   front/back.webp = everything farther than ~9 units, laid on a shape that follows the ground, then a wall
//   floor.webp      = the ground around Chibion from straight above, on its real height field
//   mid.webp        = baked light of the nearer objects, which are real meshes (geo.bin)
// Everything that moves is drawn live here. Nothing is loaded before a world is chosen, and only one world is kept in memory.
(function () {
  'use strict';
  const ROOT = './assets/worlds/', TAU = Math.PI * 2, HALF = 9; // HALF = half width of floor.webp
  // The jewel cave and the palace bulge inwards: at r 12.6 the camera stood inside the rock (measured 12-27).
  // r/ceil: walls for the camera (scene units), low: how high it must stay above the ground plants and treasure
  const BOUNDS = { emerald: { r: 12.6, low: 0.95 }, jewel: { r: 11.3, ceil: 11, low: 1.35 }, palace: { r: 11, low: 1.1 } };
  // Small changes of the studio lights, so that Chibion belongs to the place: sky, ground and rim colour
  const MORE = {}; // worlds added by another file (level-worlds.js): same tools, same loader
  const TINT = { emerald: [0xfff1d0, 0xa8b46a, 0xffd08a], jewel: [0xffe9d2, 0xc98a4a, 0xffb060], palace: [0xe2f7ff, 0x8fbcae, 0xb4f2ff] };

  // ---------- GLSL shared by everything ----------
  const NOISE = `
    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.2)*.08; }`;
  // light net on the sea floor
  const CAUSTIC = `
    float caus(vec2 p,float t){ p=mod(p*1.6,6.2831)-250.; vec2 i=p; float c=1.; const float n=.0055;
      for(int k=0;k<4;k++){ float q=t*(1.-3.5/float(k+1)); i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x)); c+=1./length(vec2(p.x/(sin(i.x+q)/n),p.y/(cos(i.y+q)/n))); }
      c=1.17-pow(c/4.,1.4); return clamp(pow(abs(c),8.),0.,1.6); }`;
  // 0 while something would stand between the camera and Chibion, or right in front of the lens
  const CLEAR = `
    float clearK(vec3 p,float r){ vec3 a=vec3(0.,1.2,0.)-cameraPosition; float L=length(a); a/=L; vec3 d=p-cameraPosition; float t=dot(d,a); float s=length(d-a*t);
      float k=(t>0.&&t<L+.6)?smoothstep(1.7+r,2.5+r,s):1.; return k*smoothstep(1.2,2.6,length(d)); }`;
  const WATER = 'vec3 water(float s){ float q=clamp(s*1.15+.30,0.,1.); return mix(vec3(.02,.20,.36),vec3(.20,.72,.86),q*q*(1.2-.2*q)); }';

  function makeTools(THREE, S) {
    const U = S.uniforms, T = {};
    const mat = (o) => new THREE.ShaderMaterial(Object.assign({ toneMapped: false, fog: false }, o, { uniforms: Object.assign({}, U, o.uniforms || {}) }));
    T.mat = mat;
    T.rng = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
    T.add = (geo, m, order = 0, parent = S.group) => { const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = order; parent.add(q); return q; };
    T.canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; S.trash.push(t); return t; };
    // triangles with a colour each: list of [geometry, matrix|null, [r,g,b]] -> one geometry
    T.merge = (list) => {
      const p = [], n = [], c = [], ix = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
      list.forEach(([g, m, col]) => {
        const base = p.length / 3, P = g.attributes.position, N = g.attributes.normal; if (m) nm.getNormalMatrix(m);
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m); p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i); if (m) v.applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); const q = typeof col === 'function' ? col(i, P) : col; c.push(q[0], q[1], q[2]); }
        const I = g.index; for (let i = 0, k = I ? I.count : P.count; i < k; i++) ix.push(base + (I ? I.getX(i) : i)); g.dispose();
      });
      const o = new THREE.BufferGeometry(); [['position', p], ['normal', n], ['color', c]].forEach(([k, a]) => o.setAttribute(k, new THREE.Float32BufferAttribute(a, 3))); o.setIndex(ix); return o;
    };
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), p4 = new THREE.Vector3(), s4 = new THREE.Vector3();
    T.M = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(p4.set(x, y, z), q4.setFromEuler(e4.set(rx, ry, rz, 'YXZ')), s4.setScalar(s));
    // instanced shapes; `seeds` = one vec4 per copy for the shader
    T.inst = (geo, m, mats, seeds, order = 0) => {
      if (seeds) geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds.flat()), 4));
      const o = new THREE.InstancedMesh(geo, m, mats.length); mats.forEach((q, i) => o.setMatrixAt(i, q)); o.frustumCulled = false; o.renderOrder = order; o.userData.full = mats.length; S.group.add(o); S.crowds.push(o); return o;
    };
    // camera-facing dots. move: GLSL that changes `p` (world), `a` (alpha), `z` (size) from position, aSeed, uT; look: GLSL that sets `c`/`a` from q (-1..1)
    T.dots = (list, { move = '', look = '', head = '', blend = THREE.AdditiveBlending, order = 6, size = 1, uniforms }) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((d) => d.p), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap((d) => d.c || [1, 1, 1]), 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(list.flatMap((d) => d.s), 4));
      const m = mat({ transparent: true, depthWrite: false, blending: blend, uniforms,
        vertexShader: `attribute vec4 aSeed; attribute vec3 color; uniform float uT,uH,uDim; varying vec3 vC; varying float vA; varying vec4 vS; ${CLEAR}${NOISE}${head} void main(){ vec3 p=position; float a=1.,z=aSeed.x; ${move} a*=uDim; vC=color; vA=a*mix(.0,1.,clearK(p,0.)); vS=aSeed; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(z*${size.toFixed(3)}*uH*projectionMatrix[1][1]/max(.1,-v.z),0.,uH*.35); }`,
        fragmentShader: `uniform float uT; varying vec3 vC; varying float vA; varying vec4 vS; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; vec3 c=vC; float a=1.; ${look || 'a=pow(max(0.,1.-length(q)),2.);'} a*=vA; if(a<.004) discard; gl_FragColor=vec4(c,a); }` });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = order; S.group.add(o); return o;
    };
    const STAR = 'float r=length(q); a=pow(max(0.,1.-r),3.)*.9+max(0.,1.-abs(q.x)*14.)*max(0.,1.-abs(q.y))*.8*(1.-r)+max(0.,1.-abs(q.y)*14.)*max(0.,1.-abs(q.x))*.8*(1.-r); c=mix(c,vec3(1.),pow(max(0.,1.-r*2.2),2.));';
    // sparkles exactly where the picture has its bright gems and gold
    T.glints = (size, rate = 1) => {
      const G = S.arr('glint'), L = [], r = T.rng(77);
      for (let i = 0; i < G.length; i += 5) { const d = S.domeDist(G[i], G[i + 1]) * 0.985, el = G[i] * Math.PI / 180, az = G[i + 1] * Math.PI / 180; L.push({ p: [Math.cos(el) * Math.sin(az) * d, S.eyeY + Math.sin(el) * d, -Math.cos(el) * Math.cos(az) * d], c: [G[i + 2], G[i + 3], G[i + 4]], s: [size * (0.5 + 0.7 * r()) * (0.35 + d / 34), r() * TAU, (0.5 + r()) * rate, r()] }); }
      return T.dots(L, { move: 'float w=sin(uT*aSeed.z+aSeed.y+dot(cameraPosition,vec3(1.7,.9,1.3))*(.5+aSeed.w)); a=pow(max(0.,w),14.); z*=.55+.45*a;', look: STAR });
    };
    T.STAR = STAR;
    // soft light shafts: long cards that turn to the viewer around their own axis. list: { a:[x,y,z] top, b:[x,y,z] bottom, w0, w1 }
    T.shafts = (list, color, strength, order = 5) => {
      const P = [], B = [], D = []; const I = [];
      list.forEach((s, k) => { const b = k * 4; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y]) => { P.push(...(y ? s.b : s.a)); B.push(...(y ? s.a : s.b)); D.push(x, y, y ? s.w1 : s.w0, k * 1.7); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I);
      return T.add(g, mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(...color) }, uS: { value: strength } },
        vertexShader: `attribute vec3 aO; attribute vec4 aD; uniform float uT; varying vec2 vQ; varying float vK; void main(){ vec3 ax=normalize((aO-position)*(aD.y>.5?1.:-1.)); vec3 p=position; float sw=sin(uT*.22+aD.w*2.1)*.5; if(aD.y>.5) p.xz+=vec2(sw,sw*.6); vec3 sd=normalize(cross(ax,cameraPosition-p)); p+=sd*aD.x*aD.z; vQ=vec2(aD.x,aD.y); vK=aD.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform float uT,uS,uDim; uniform vec3 uC; varying vec2 vQ; varying float vK; ${NOISE} void main(){ float e=pow(max(0.,1.-abs(vQ.x)),1.6); float n=.45+.55*vn(vec2(vQ.x*2.6+vK*9.,uT*.25+vK)); gl_FragColor=vec4(uC,e*n*uS*uDim*smoothstep(1.,.35,vQ.y)*(.55+.45*sin(uT*.35+vK*3.))); }` }), order);
    };
    T.height = (x, z) => { const n = S.meta.hs, r = S.meta.hr, h = S.arr('h'), c = (x + r) / (2 * r) * (n - 1), w = (-z + r) / (2 * r) * (n - 1), i = Math.max(0, Math.min(n - 2, Math.floor(c))), j = Math.max(0, Math.min(n - 2, Math.floor(w))), a = Math.min(1, Math.max(0, c - i)), b = Math.min(1, Math.max(0, w - j)); return S.floorY + (h[j * n + i] * (1 - a) + h[j * n + i + 1] * a) * (1 - b) + (h[(j + 1) * n + i] * (1 - a) + h[(j + 1) * n + i + 1] * a) * b; };
    return T;
  }

  // ---------- what the camera must stay above ----------
  // Height of the ground and of the near objects on a 0.25 grid, widened and sloped, so that the camera glides over a lamp or a
  // rock and never jumps. Furniture of the halls is not in it: that vanishes near the lens (hall-worlds.js).
  function tops(S, T) {
    const R = 13, C = 0.25, N = 2 * R / C + 1, GAP = 0.3, WIDE = 0.4, STEEP = 1.6, H = new Float32Array(N * N), at = (v) => Math.max(0, Math.min(N - 1, Math.round((v + R) / C)));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = T.height(i * C - R, j * C - R);
    if (S.meta.mp) {
      const P = S.arr('mp'), I = S.arr('mi'), put = (x, y, z) => { if (Math.abs(x) > R || Math.abs(z) > R) return; const k = at(z) * N + at(x); if (y > H[k]) H[k] = y; };
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, n = Math.min(120, Math.ceil(Math.max(Math.hypot(P[a] - P[b], P[a + 2] - P[b + 2]), Math.hypot(P[b] - P[c], P[b + 2] - P[c + 2]), Math.hypot(P[c] - P[a], P[c + 2] - P[a + 2])) / C)) || 1;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(P[a] * u + P[b] * v + P[c] * w, P[a + 1] * u + P[b + 1] * v + P[c + 1] * w, P[a + 2] * u + P[b + 2] * v + P[c + 2] * w); }
      }
    }
    const F = new Float32Array(N * N).fill(-9), W = Math.ceil((WIDE + 3 / STEEP) / C), K = [];
    for (let j = -W; j <= W; j++) for (let i = -W; i <= W; i++) K.push([i, j, Math.max(0, Math.hypot(i, j) * C - WIDE) * STEEP]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = H[j * N + i]; if (h < S.floorY + 0.03) { F[j * N + i] = Math.max(F[j * N + i], h); continue; }
      for (const [x, y, d] of K) { const X = i + x, Y = j + y; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const k = Y * N + X; if (h - d > F[k]) F[k] = h - d; } }
    return (x, z) => { const c = Math.max(0, Math.min(N - 1.001, (x + R) / C)), w = Math.max(0, Math.min(N - 1.001, (z + R) / C)), i = Math.floor(c), j = Math.floor(w), a = c - i, b = w - j, k = j * N + i;
      return GAP + (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + N] * (1 - a) + F[k + N + 1] * a) * b; };
  }

  // ---------- the picture shapes ----------
  function shell(THREE, S, T, kind) {
    const M = S.meta, X = S.def || {}, [NE, NA] = M.domeSize, D = S.arr('dome'), [l0, l1] = M.lat, top = 6; // `top` extra rows close the ceiling
    S.domeDist = (el, az) => { const j = (el - l0) / (l1 - l0) * (NE - 1), i = (((az % 360) + 360) % 360) / 360 * (NA - 1), a = Math.max(0, Math.min(NE - 1, Math.round(j))), b = Math.round(i); return D[a * NA + b] / 65535 * M.rm; };
    const half = (i0, i1, u0, u1, D = S.arr('dome'), NE = M.domeSize[0]) => {
      const p = [], u = [], ix = [], n = i1 - i0 + 1;
      for (let j = 0; j < NE + top; j++) for (let i = 0; i < n; i++) {
        const k = Math.min(1, j / (NE - 1)), deg = j < NE ? l0 + (l1 - l0) * k : l1 + (90 - l1) * (j - NE + 1) / top, ii = (i0 + i + (NA - 1)) % (NA - 1), el = deg * Math.PI / 180, az = (i0 + i) / (NA - 1) * TAU, d = D[Math.min(j, NE - 1) * NA + ii] / 65535 * M.rm;
        p.push(Math.cos(el) * Math.sin(az) * d, S.eyeY + Math.sin(el) * d, -Math.cos(el) * Math.cos(az) * d); u.push(u0 + (u1 - u0) * i / (n - 1), (deg - l0) / (l1 - l0));
        if (i < n - 1 && j < NE + top - 1) { const a = j * n + i; ix.push(a, a + n + 1, a + 1, a, a + n, a + n + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
    };
    const st = 360 / (NA - 1), n60 = Math.round(60 / st), VERT = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
    const BODY = {
      emerald: `uniform sampler2D uSky; ${NOISE}
        void main(){ vec3 d=normalize(vP-vec3(0.,${S.eyeY.toFixed(3)},0.)); float el=asin(clamp(d.y,-1.,1.)),az=atan(d.x,-d.z); vec2 s=vec2(az/6.2831853+.5+sin(uT*.0085)*.045,clamp((el*57.29578+2.)/37.,.002,.998));
          vec3 k=texture2D(uSky,s).rgb; k=mix(k,vec3(.16,.40,.60),smoothstep(26.,60.,el*57.29578));
          // "the rays of the sun were green": a slow fan of light over the city
          float up=max(0.,el-.06),f=exp(-pow(az/(.24+up*.9),2.))*smoothstep(.02,.12,el)*exp(-up*4.2); float ray=vn(vec2(az/(.10+up)*2.6,uT*.10))*.65+vn(vec2(az/(.10+up)*6.5+9.,uT*.16))*.35; k+=vec3(.10,.42,.20)*f*smoothstep(.35,.85,ray)*(.8+.2*sin(uT*.4));
          vec4 c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))); c.a*=step(vUv.y,1.); vec3 g=c.rgb; g*=1.-.16*smoothstep(.45,.75,fb(vP.xz*.075+vec2(uT*.05,uT*.02)))*step(vP.y,1.4);
          gl_FragColor=vec4(mix(k,g,c.a)*uDim,1.); }`,
      jewel: `${NOISE} void main(){ vec3 c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))).rgb; float hot=smoothstep(.62,.95,c.r)*smoothstep(.0,.25,c.r-c.b); c*=1.+hot*.10*(vn(vec2(uT*5.,vUv.x*60.))-.5); c=mix(c,vec3(.05,.05,.09),smoothstep(.93,1.25,vUv.y));
          // moonlight and gold light wander over the rock
          c+=c*vec3(.35,.22,.08)*pow(fb(vP.xz*.35+vP.y*.4+vec2(uT*.12,-uT*.07)),2.)*1.1; gl_FragColor=vec4(c*uDim,1.); }`,
      palace: `${WATER}${NOISE}${CAUSTIC} void main(){ vec3 d=normalize(vP-vec3(0.,${S.eyeY.toFixed(3)},0.)); vec4 c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))); c.a*=step(vUv.y,1.); vec3 w=water(d.y); vec2 sp=d.xz/max(.22,d.y+.12);
          w+=vec3(.30,.55,.52)*smoothstep(.42,.95,d.y)*(.35+caus(sp*.55,uT*.35)); w+=vec3(.10,.22,.22)*smoothstep(.05,.6,d.y)*pow(fb(vec2(atan(d.x,-d.z)*7.,uT*.10)),2.)*1.4;
          float dist=length(vP.xz); vec3 g=c.rgb; g*=1.+(caus(vP.xz*.42+vP.y*.25,uT*.5)-.18)*.62*exp(-dist*.035)*smoothstep(9.,2.,vP.y); gl_FragColor=vec4(mix(w,g,c.a)*uDim,1.); }` }[kind] || X.body(S);
    const pics = {}; if (S.def) Object.keys(S.tex).forEach((k) => { pics['u_' + k] = { value: S.tex[k] }; }); // an added world may look up any of its pictures
    const PICS = Object.keys(pics).map((k) => `uniform sampler2D ${k};`).join('');
    const dm = (tex, BODY_ = BODY, see = X.see) => T.mat({ side: THREE.DoubleSide, transparent: !!see, uniforms: { uMap: { value: tex }, uSky: { value: S.tex.sky || null }, ...pics }, vertexShader: VERT, fragmentShader: `${PICS} uniform sampler2D uMap; uniform float uT,uDim; varying vec2 vUv; varying vec3 vP; ${BODY_}` });
    T.add(half(-n60, n60, 0, 1), dm(S.tex.front), -5); T.add(half(n60, NA - 1 - n60, 0, 1), dm(S.tex.back), -5);
    // a second picture beyond the first one's openings: the water behind the aquarium window, 180 degrees wide
    if (X.beyond) { const n90 = (NA - 1) / 4; T.add(half(-n90, n90, 0, 1, S.arr('tank'), M.tankSize[0]), dm(S.tex.tank, X.beyond(S), false), -6); }
    // ground
    const p = [], u = [], k = [], ix = [], R = 44, A = 112; // rings, spokes
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const r = HALF * Math.pow(j / R, 0.85), a = i / A * TAU, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = T.height(x, z); p.push(x, y + 0.007, z); u.push(x / (2 * HALF) + 0.5, -z / (2 * HALF) + 0.5); k.push(Math.max(0, 1 - (y - S.floorY) / 0.05)); if (j < R && i < A) { const q = j * (A + 1) + i; ix.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(ix);
    const FL = {
      emerald: 'c*=1.-.16*smoothstep(.45,.75,fb(vP.xz*.075+vec2(uT*.05,uT*.02)));',
      // the polished tiles mirror the cave: the reflected ray is followed to the wall and looked up in the same pictures
      jewel: `vec3 V=normalize(vP-cameraPosition); vec2 w=(vec2(vn(vP.xz*9.+uT*.25),vn(vP.zx*9.-uT*.2))-.5)*.022; vec3 N=normalize(vec3(w.x,1.,w.y)),Q=reflect(V,N); float b=dot(vP.xz,Q.xz),qa=dot(Q.xz,Q.xz)+1e-4,t=(-b+sqrt(max(0.,b*b-qa*(dot(vP.xz,vP.xz)-361.))))/qa; vec3 d=normalize(vP+Q*min(t,40.)-vec3(0.,${S.eyeY.toFixed(3)},0.));
        float el=(asin(d.y)*57.29578-(${l0.toFixed(1)}))/${(l1 - l0).toFixed(1)},az=atan(d.x,-d.z)*57.29578; vec3 rf=abs(az)<60.?texture2D(uFr,vec2((az+60.)/120.,min(el,.99))).rgb:texture2D(uBk,vec2((az<0.?az+300.:az-60.)/240.,min(el,.99))).rgb;
        float f=.07+.50*pow(1.-clamp(-V.y,0.,1.),3.); c=mix(c,max(c*.55,rf),f*vK); c+=rf*rf*.10*vK;`,
      palace: 'c*=.86+caus(vP.xz*.42+vP.y*.25,uT*.5)*.62;' }[kind] || X.floor(S);
    T.add(g, T.mat({ transparent: true, side: THREE.DoubleSide, uniforms: { uMap: { value: S.tex.floor }, uFr: { value: S.tex.front }, uBk: { value: S.tex.back }, ...pics }, vertexShader: 'attribute float aK; varying vec2 vUv; varying vec3 vP; varying float vK; void main(){ vUv=uv; vP=position; vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `${PICS} uniform sampler2D uMap,uFr,uBk; uniform float uT,uDim,uFoot; varying vec2 vUv; varying vec3 vP; varying float vK; ${NOISE}${CAUSTIC}${X.head ? X.head(S) : ''} void main(){ vec3 c=texture2D(uMap,vUv).rgb; ${FL} float r=length(vP.xz); c*=1.-uFoot*.28*smoothstep(2.5,1.5,r); gl_FragColor=vec4(c*uDim,smoothstep(${HALF - 0.15},${HALF - 2.3},r)); }` }), -4);
    // nearer objects with their own baked light
    if (M.mp) {
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(S.arr('mp'), 3)); m.setAttribute('normal', new THREE.BufferAttribute(S.arr('mn'), 4, true)); m.setAttribute('uv', new THREE.BufferAttribute(S.arr('mu'), 2, true)); m.setIndex(new THREE.BufferAttribute(S.arr('mi'), 1));
      T.add(m, T.mat({ side: THREE.DoubleSide, uniforms: { uMap: { value: S.tex.mid } }, vertexShader: 'varying vec2 vUv; varying vec3 vP,vN; void main(){ vUv=uv; vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform sampler2D uMap; uniform float uT,uDim; varying vec2 vUv; varying vec3 vP,vN; ${CAUSTIC} void main(){ vec3 c=texture2D(uMap,vUv).rgb; ${kind === 'palace' ? 'c*=1.+(caus(vP.xz*.42+vP.y*.3,uT*.5)-.2)*.6*clamp(vN.y*.7+.5,0.,1.);' : X.mid || 'vec3 V=normalize(cameraPosition-vP); float s=pow(max(0.,dot(normalize(vN),normalize(V+vec3(.75,.45,.2)))),36.); c+=c*s*.9;'} gl_FragColor=vec4(c*uDim,1.); }` }), -3);
    }
  }

  // ---------- 1. the Emerald City ----------
  function emerald(THREE, S, T) {
    const r = T.rng(5), road = (y) => 2.6 * Math.sin((y - 1) * 0.17) * Math.min(1, Math.max(0, (Math.abs(y) - 1.5) / 6)) * Math.max(0, 1 - Math.max(0, y - 7) / 6), off = (x, z, m) => Math.abs(x - road(-z)) > m && Math.hypot(x, z) > 3.15;
    const SUNL = 'vec3 L=normalize(vec3(.92,.36,.14));', WIND = 'float g=sin(uT*1.1+o.x*.55+o.z*.4)*.5+.5; g=g*g*.8+.25; vec2 w=vec2(sin(uT*2.3+o.x*1.7+o.z*.9),cos(uT*1.9+o.z*1.5))*.35+vec2(.8,-.35); p.xz+=w*g*hgt*hgt*';
    // scarlet poppies: five bent petals, dark heart, thin stem
    const petal = (a0, tilt) => { const g = new THREE.PlaneGeometry(1, 1, 4, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 1.75, v = P.getY(i) + 0.5, rr = 0.125 * Math.pow(v, 0.8) * (1 + 0.07 * Math.sin(u * 13 + a0 * 3)) * tilt, a = a0 + u; P.setXYZ(i, Math.sin(a) * rr, 0.42 + 0.125 * (0.62 * v * v + 0.07 * Math.sin(u * 9 + a0) * v) * (1.3 - tilt * 0.5), Math.cos(a) * rr); } g.computeVertexNormals(); return g; };
    const L = [];
    for (let k = 0; k < 5; k++) L.push([petal(k * TAU / 5, 0.82 + 0.12 * (k % 2)), null, (i, P) => { const q = Math.min(1, Math.hypot(P.getX(i), P.getZ(i)) / 0.11); return [0.55 + 0.42 * q, 0.05 + 0.11 * q, 0.04 + 0.03 * q]; }]);
    L.push([new THREE.SphereGeometry(0.024, 6, 5), T.M(0, 0.44, 0), [0.07, 0.05, 0.05]]); L.push([new THREE.CylinderGeometry(0.005, 0.007, 0.42, 4, 3, true), T.M(0, 0.21, 0), [0.36, 0.52, 0.2]]);
    const mats = [], seeds = []; let n = 0;
    const patch = (x, z) => Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8 - 0.4) + 0.5 * Math.sin(x * 2.1 - z * 1.7);
    while (mats.length < 1000 && n++ < 30000) { const q = 3.2 + 9 * Math.pow(r(), 0.7), a = r() * TAU, x = Math.sin(a) * q, z = -Math.cos(a) * q; if (!off(x, z, 1.75) || patch(x, z) < 0.05 + 0.5 * r() - q * 0.05) continue; mats.push(T.M(x, T.height(x, z) - 0.02, z, r() * TAU, 0.72 + 0.6 * r(), (r() - 0.5) * 0.35, (r() - 0.5) * 0.35)); seeds.push([r(), r(), r(), r()]); }
    const LIT = `${CLEAR} attribute vec4 aSeed; attribute vec3 color; uniform float uT; varying vec3 vC;`;
    T.inst(T.merge(L), T.mat({ side: THREE.DoubleSide, vertexShader: `${LIT} void main(){ vec3 o=instanceMatrix[3].xyz; float k=clearK(o,-1.1); float hgt=position.y*2.; vec3 p=(instanceMatrix*vec4(position*k,1.)).xyz; ${WIND}.11; vec3 n=normalize(mat3(instanceMatrix)*normal); ${SUNL} float d=dot(n,L); float back=max(0.,dot(normalize(cameraPosition-p),-L)); vC=color*(.62+.50*abs(d)+.25*back)*(.88+.24*aSeed.x)*mix(vec3(1.),vec3(1.06,.98,.86),.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform float uDim; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uDim,1.); }' }), mats, seeds, -2);
    // grass blades between them
    const blades = []; for (let i = 0; i < 9; i++) { const g = new THREE.PlaneGeometry(1, 1, 1, 3), P = g.attributes.position, a = r() * TAU, d = 0.10 * Math.sqrt(r()), h = 0.13 + 0.15 * r(), b = 0.05 + 0.09 * r(), cx = Math.cos(i * 2.4) * d, cz = Math.sin(i * 2.4) * d; for (let k = 0; k < P.count; k++) { const v = P.getY(k) + 0.5, w = P.getX(k) * 0.017 * Math.pow(1 - v, 0.7); P.setXYZ(k, cx + Math.cos(a) * w + Math.sin(a) * b * v * v, h * v, cz + Math.sin(a) * w - Math.cos(a) * b * v * v); } g.computeVertexNormals(); const s = 0.85 + 0.3 * r(); blades.push([g, null, (k, Q) => { const v = Q.getY(k) / 0.28; return [(0.20 + 0.42 * v) * s, (0.33 + 0.36 * v) * s, (0.07 + 0.10 * v) * s]; }]); }
    const gm = [], gs = []; n = 0; while (gm.length < 3000 && n++ < 30000) { const q = 3.0 + 8.6 * Math.pow(r(), 0.75), a = r() * TAU, x = Math.sin(a) * q, z = -Math.cos(a) * q; if (!off(x, z, 1.58)) continue; gm.push(T.M(x, T.height(x, z) - 0.01, z, r() * TAU, 0.8 + 0.7 * r())); gs.push([r(), r(), r(), r()]); }
    T.inst(T.merge(blades), T.mat({ side: THREE.DoubleSide, vertexShader: `${LIT} void main(){ vec3 o=instanceMatrix[3].xyz; float k=clearK(o,-1.1); float hgt=position.y*3.; vec3 p=(instanceMatrix*vec4(position*k,1.)).xyz; ${WIND}.07; vC=color*(.84+.34*aSeed.x)*(.85+.25*sin(uT*1.1+o.x*.55+o.z*.4)*position.y*4.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform float uDim; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uDim,1.); }' }), gm, gs, -2);
    // petals on the wind
    const pg = new THREE.PlaneGeometry(0.085, 0.07, 2, 2); { const P = pg.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 6 * (P.getX(i) ** 2)); }
    const ps = []; for (let i = 0; i < 90; i++) ps.push([r(), r(), r(), r()]);
    T.inst(pg, T.mat({ side: THREE.DoubleSide, vertexShader: `${CLEAR} attribute vec4 aSeed; uniform float uT; varying float vL; void main(){ float t=fract(aSeed.x+uT*(.018+.014*aSeed.y)); vec3 o=vec3(mix(-15.,15.,t),.2+aSeed.z*5.2+sin(uT*.7+aSeed.w*9.)*.5,mix(-14.,9.,aSeed.w)+sin(uT*.4+aSeed.y*7.)*1.4); float a=uT*(1.+aSeed.y*2.)+aSeed.z*20.,b=uT*1.7+aSeed.x*30.; mat3 A=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)),B=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)); vec3 p=o+A*B*position*clearK(o,.3)*(.7+aSeed.w); vL=.72+.4*abs((A*B*vec3(0.,0.,1.)).x); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform float uDim; varying float vL; void main(){ gl_FragColor=vec4(vec3(.93,.16,.08)*vL*uDim,1.); }' }), ps.map(() => new THREE.Matrix4()), ps, 1);
    // the Wizard's balloon: strips of light, dark and emerald green silk, a clothes basket below
    const balloon = (R) => {
      const g = new THREE.SphereGeometry(R, 48, 28), P = g.attributes.position, col = [[0.62, 0.86, 0.52], [0.05, 0.36, 0.20], [0.10, 0.66, 0.36]], c = [], gn = 12;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i) / R, a = Math.atan2(P.getZ(i), P.getX(i)), t = Math.max(0, -y), w = 1 - 0.45 * t * t + 0.0, pu = 1 + 0.028 * Math.abs(Math.sin(a * gn / 2)) * (1 - Math.abs(y)); P.setX(i, P.getX(i) * w * pu); P.setZ(i, P.getZ(i) * w * pu); P.setY(i, P.getY(i) * (y < 0 ? 1.28 : 1.02)); }
      g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < P.count; i++) c.push(u.getX(i), u.getY(i), 0); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      const o = new THREE.Group(); S.group.add(o);
      const SH = `vec3 lit(vec3 c,vec3 n,vec3 p){ ${SUNL} float d=dot(n,L); vec3 v=normalize(cameraPosition-p); return c*(.52+.62*max(0.,d*.75+.25)+.20*max(0.,n.y))+vec3(1.,.82,.5)*pow(max(0.,dot(reflect(-L,n),v)),24.)*.35+c*vec3(1.,.9,.5)*.25*pow(1.-abs(dot(n,v)),2.); }`;
      const silk = T.add(g, T.mat({ side: THREE.DoubleSide, uniforms: { uA: { value: new THREE.Color(...col[0]) }, uB: { value: new THREE.Color(...col[1]) }, uD: { value: new THREE.Color(...col[2]) } }, vertexShader: 'attribute vec3 color; varying vec2 vQ; varying vec3 vN,vP; void main(){ vQ=color.xy; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `uniform float uDim; uniform vec3 uA,uB,uD; varying vec2 vQ; varying vec3 vN,vP; ${SH} void main(){ float s=vQ.x*12.; float k=mod(floor(s),3.),f=fract(s); vec3 c=k<.5?uA:k<1.5?uB:uD; c=mix(c,vec3(.93,.76,.32),smoothstep(.055,.03,min(f,1.-f))); float b=abs(vQ.y-.50); c=mix(c,vec3(.95,.80,.36),smoothstep(.022,.016,abs(b-.055))); c=mix(c,vec3(.95,.90,.70),smoothstep(.045,.04,b)); vec3 n=normalize(vN); gl_FragColor=vec4(lit(c,n,vP)*uDim,1.); }` }), 0, o);
      const by = -R * 1.95, parts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, p0 = new THREE.Vector3(Math.cos(a) * R * 0.62, -R * 0.98, Math.sin(a) * R * 0.62), p1 = new THREE.Vector3(Math.cos(a) * R * 0.2, by + R * 0.14, Math.sin(a) * R * 0.2), m = p0.clone().add(p1).multiplyScalar(0.5), d = p1.clone().sub(p0), g2 = new THREE.CylinderGeometry(0.008 * R + 0.006, 0.008 * R + 0.006, d.length(), 5); g2.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))); parts.push([g2, new THREE.Matrix4().makeTranslation(m.x, m.y, m.z), [0.55, 0.42, 0.22]]); }
      parts.push([new THREE.CylinderGeometry(R * 0.25, R * 0.20, R * 0.30, 20, 6), T.M(0, by, 0), (i, P2) => { const q = ((Math.round((P2.getY(i) + 1) * 40) + i) % 2) * 0.12; return [0.62 + q, 0.42 + q * 0.8, 0.20 + q * 0.4]; }]); parts.push([new THREE.TorusGeometry(R * 0.25, R * 0.03, 6, 22), T.M(0, by + R * 0.15, 0, 0, 1, Math.PI / 2), [0.78, 0.56, 0.28]]);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; parts.push([new THREE.SphereGeometry(R * 0.035, 6, 5), T.M(Math.cos(a) * R * 0.255, by - R * 0.02, Math.sin(a) * R * 0.255), [0.10, 0.62, 0.34]]); }
      T.add(T.merge(parts), T.mat({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 color; varying vec3 vC,vN,vP; void main(){ vC=color; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform float uDim; varying vec3 vC,vN,vP; ${SH} void main(){ gl_FragColor=vec4(lit(vC,normalize(vN),vP)*uDim,1.); }` }), 0, o);
      return o;
    };
    const b1 = balloon(1.35), b2 = balloon(0.8);
    // white birds
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.14, 0.24, 0, 0.02, 0.5, 0, -0.12, 0, 0, 0.16, 0, 0, -0.14, -0.24, 0, 0.02, -0.5, 0, -0.12], 3)); bg.setIndex([0, 1, 2, 2, 1, 3, 4, 6, 5, 6, 7, 5]);
    const bs = []; for (let i = 0; i < 13; i++) bs.push([Math.abs(i - 6) * 0.75 + r() * 0.3, (i - 6) * 0.62, r() * TAU, r()]);
    T.inst(bg, T.mat({ side: THREE.DoubleSide, vertexShader: 'attribute vec4 aSeed; uniform float uT; varying float vL; void main(){ float a=uT*.07; vec3 c=vec3(sin(a)*24.,8.6+sin(uT*.21)*1.,-cos(a)*24.); vec3 f=vec3(cos(a),0.,sin(a)),s=vec3(-f.z,0.,f.x); vec3 p=position; float fl=sin(uT*7.+aSeed.z)*(.6+.4*sin(uT*.8+aSeed.z)); p.y+=abs(p.x)*fl*.75; p*=.8; vec3 w=c-f*aSeed.x+s*aSeed.y+vec3(0.,aSeed.w*.8,0.)+s*p.x+vec3(0.,p.y,0.)+f*p.z; vL=.86+.14*fl; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'uniform float uDim; varying float vL; void main(){ gl_FragColor=vec4(vec3(1.,.97,.90)*vL*uDim,1.); }' }), bs.map(() => new THREE.Matrix4()), bs, 1);
    // butterflies over the flowers
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.05, 0, 0, -0.05, 0.10, 0, 0.09, 0.08, 0, -0.07, 0, 0, 0.05, 0, 0, -0.05, -0.10, 0, 0.09, -0.08, 0, -0.07], 3)); fg.setIndex([0, 1, 2, 2, 1, 3, 4, 6, 5, 6, 7, 5]);
    const fs = [], fm = []; for (let i = 0; i < 16; i++) { const a = r() * TAU, q = 3.6 + r() * 5; fs.push([Math.sin(a) * q, -Math.cos(a) * q, r() * TAU, r()]); fm.push(new THREE.Matrix4()); }
    T.inst(fg, T.mat({ side: THREE.DoubleSide, vertexShader: `${CLEAR} attribute vec4 aSeed; uniform float uT; varying vec3 vC; varying float vX; void main(){ float t=uT*.35+aSeed.z; vec3 o=vec3(aSeed.x+sin(t)*1.1+sin(t*2.7)*.3,.55+.35*sin(t*1.9)+aSeed.w*.5,aSeed.y+cos(t*.8)*1.1); float h=t*1.4+sin(t*3.); vec3 p=position; float f=sin(uT*13.+aSeed.z*9.)*.9; p=vec3(p.x*cos(f),abs(p.x)*sin(f),p.z); p=vec3(p.x*cos(h)+p.z*sin(h),p.y,p.z*cos(h)-p.x*sin(h))*clearK(o,0.); vX=abs(position.x)*10.; vC=aSeed.w<.4?vec3(1.,.82,.25):aSeed.w<.7?vec3(1.,.97,.9):vec3(.45,.75,1.); gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.); }`, fragmentShader: 'uniform float uDim; varying vec3 vC; varying float vX; void main(){ gl_FragColor=vec4(mix(vC,vec3(.16,.10,.08),smoothstep(.78,.86,vX))*uDim,1.); }' }), fm, fs, 1);
    T.glints(0.85, 1.1);
    const dust = []; for (let i = 0; i < 90; i++) dust.push({ p: [(r() - 0.5) * 20, 0.1 + r() * 5, (r() - 0.5) * 20], c: [1, 0.9, 0.55], s: [0.05 + r() * 0.05, r() * TAU, 0.3 + r(), r()] });
    T.dots(dust, { move: 'p+=vec3(sin(uT*.13*aSeed.z+aSeed.y)*1.4,sin(uT*.21+aSeed.y*3.)*.4,cos(uT*.11+aSeed.y)*1.2); a=.35+.35*sin(uT*aSeed.z+aSeed.y);' });
    return (t) => {
      const a = t * 0.028 + 2.2; b1.position.set(Math.sin(a) * 9.5, 7.2 + Math.sin(t * 0.23) * 0.35, -25 + Math.cos(a) * 3); b1.rotation.set(Math.sin(t * 0.5) * 0.03, t * 0.05, Math.cos(t * 0.42) * 0.035);
      const c = t * 0.02 + 0.6; b2.position.set(Math.sin(c) * 25, 9.4 + Math.sin(t * 0.19 + 2) * 0.4, -Math.cos(c) * 25); b2.rotation.set(0, -t * 0.04, Math.sin(t * 0.37) * 0.03);
    };
  }

  // ---------- 2. the jewel garden under the earth ----------
  function jewel(THREE, S, T) {
    const r = T.rng(9);
    // gold pouring from the galleries: every coin repeats its own fall
    const cg = new THREE.CylinderGeometry(0.075, 0.075, 0.016, 12); const src = [[-8.6, 5.6, -13.6, 0.32, 0.25], [8.7, 5.6, -13.6, -0.32, 0.25], [-15.2, 5.6, -1, 0.35, 0], [15.2, 5.6, -1.4, -0.35, 0], [-6, 5.6, 14.6, 0.1, -0.35], [6.2, 5.6, 14.6, -0.1, -0.35]], cs = [], cd = [];
    src.forEach((q) => { for (let i = 0; i < 95; i++) { cs.push([r(), r(), r(), 1.0 + 0.2 * r()]); cd.push(q[0] + (r() - 0.5) * 0.55, q[1], q[2] + (r() - 0.5) * 0.4, q[3] * (3 + 2 * r()), T.height(Math.max(-12.9, Math.min(12.9, q[0])), Math.max(-12.9, Math.min(12.9, q[2]))) + 0.35, q[4] * (3 + 2 * r())); } });
    const cd4 = new Float32Array(cd); const I0 = new Float32Array(cs.length * 3), I1 = new Float32Array(cs.length * 3); for (let i = 0; i < cs.length; i++) { I0.set(cd4.subarray(i * 6, i * 6 + 3), i * 3); I1.set(cd4.subarray(i * 6 + 3, i * 6 + 6), i * 3); }
    cg.setAttribute('aA', new THREE.InstancedBufferAttribute(I0, 3)); cg.setAttribute('aV', new THREE.InstancedBufferAttribute(I1, 3));
    T.inst(cg, T.mat({ vertexShader: `${CLEAR} attribute vec4 aSeed; attribute vec3 aA,aV; uniform float uT; varying vec3 vC; void main(){ float fall=sqrt(max(.1,2.*(aA.y-aV.y)/4.6)); float t=fract(aSeed.x+uT/(fall+.35))*(fall+.35); float s=min(t,fall); vec3 o=aA+vec3(aV.x,0.,aV.z)*s*.42; o.y-=2.3*s*s; float b=max(0.,t-fall); o.y+=1.1*b-3.2*b*b; float a=uT*(5.+aSeed.y*7.)+aSeed.z*20.; float c=cos(a),d=sin(a); mat3 A=mat3(1.,0.,0.,0.,c,d,0.,-d,c); float e=a*.37; A=mat3(cos(e),0.,-sin(e),0.,1.,0.,sin(e),0.,cos(e))*A; vec3 n=A*normal; vec3 p=o+A*position*aSeed.w*smoothstep(0.,.08,t)*smoothstep(0.,.1,fall+.35-t); vec3 v=normalize(cameraPosition-p); float g=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.2,.8,.5)))),5.); vC=mix(vec3(.55,.30,.06),vec3(1.,.78,.30),.35+.5*max(0.,n.y))+vec3(1.,.9,.6)*g; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform float uDim; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uDim,1.); }' }), cs.map(() => new THREE.Matrix4()), cs, 1);
    // moonlight from the opening above the dais, with dust in it
    T.shafts([{ a: [-0.6, 15.5, -19.6], b: [-1.6, 3.2, -18.2], w0: 1.1, w1: 2.6 }, { a: [0.8, 15.5, -19.8], b: [1.4, 3.2, -18.4], w0: 1.0, w1: 2.4 }, { a: [0.1, 15.5, -19.4], b: [0.1, 3.4, -18.0], w0: 0.8, w1: 1.7 }], [0.45, 0.62, 1.0], 0.34);
    const L = []; for (let i = 0; i < 130; i++) L.push({ p: [(r() - 0.5) * 4.6, 3.4 + r() * 9, -19 + (r() - 0.5) * 3], c: [0.75, 0.86, 1], s: [0.09 + r() * 0.09, r() * TAU, 0.4 + r(), r()] });
    for (let i = 0; i < 190; i++) { const a = r() * TAU, q = 2.6 + r() * 11; L.push({ p: [Math.sin(a) * q, 0.2 + r() * 6, Math.cos(a) * q], c: r() < 0.75 ? [1, 0.76, 0.3] : [0.35, 0.95, 0.85], s: [0.06 + r() * 0.07, r() * TAU, 0.4 + r(), r()] }); }
    T.dots(L, { move: 'p+=vec3(sin(uT*.17*aSeed.z+aSeed.y)*.8,sin(uT*.23+aSeed.y*2.)*.5,cos(uT*.15+aSeed.y)*.8); a=.45+.45*sin(uT*aSeed.z*1.4+aSeed.y);' });
    // breath of the lamp: coloured smoke that curls up from its spout and drifts over the stairs
    const SM = []; for (let i = 0; i < 64; i++) { const m = i / 64; SM.push({ p: [0.75, 5.25, -22.1], c: m < 0.5 ? [0.16, 0.78, 0.72] : [0.55, 0.30, 0.95], s: [0.5, i / 64 * 2 % 1, r() * TAU, m < 0.5 ? 1 : -1] }); }
    T.dots(SM, { blend: THREE.NormalBlending, order: 4, move: 'float t=fract(aSeed.y+uT*.035); float w=aSeed.w; p.x=mix(p.x,w*(1.5+2.6*t),smoothstep(0.,.5,t))+sin(t*11.+uT*.35+w)*(.25+1.1*t); p.y+=t*5.2+sin(t*7.+uT*.2+aSeed.z)*.35; p.z+=t*4.5+cos(t*9.+aSeed.z)*.8*t; z=.45+3.4*t; a=smoothstep(0.,.10,t)*pow(1.-t,1.4)*.30;', look: 'float r=length(q); float n=sin(q.x*4.+vS.z+uT*.5)*sin(q.y*5.-uT*.4+vS.z*2.); a=pow(max(0.,1.-r),1.6)*(.8+.35*n); c+=vec3(.35)*pow(max(0.,1.-r),3.);' });
    // flying carpets with their own woven pattern
    const weave = (bg, a, b) => T.canvas(512, 256, (x, W, H) => {
      x.fillStyle = bg; x.fillRect(0, 0, W, H); const G = '#f0c04e'; x.lineWidth = 8; x.strokeStyle = G; x.strokeRect(14, 14, W - 28, H - 28); x.lineWidth = 3; x.strokeRect(46, 46, W - 92, H - 92);
      for (let i = 0; i < 27; i++) for (const y of [30, H - 30]) { x.fillStyle = i % 2 ? a : b; x.save(); x.translate(30 + i * (W - 60) / 26, y); x.rotate(Math.PI / 4); x.fillRect(-6, -6, 12, 12); x.restore(); }
      for (let i = 1; i < 12; i++) for (const q of [30, W - 30]) { x.fillStyle = i % 2 ? a : b; x.save(); x.translate(q, 30 + i * (H - 60) / 12); x.rotate(Math.PI / 4); x.fillRect(-6, -6, 12, 12); x.restore(); }
      const star = (cx, cy, r0, k, n, c, w) => { x.beginPath(); for (let i = 0; i < 2 * n; i++) { const q = i % 2 ? r0 * k : r0, t = i / n * Math.PI; x.lineTo(cx + Math.cos(t) * q * w, cy + Math.sin(t) * q); } x.closePath(); x.fillStyle = c; x.fill(); x.lineWidth = 2; x.strokeStyle = G; x.stroke(); };
      star(W / 2, H / 2, 74, 0.72, 12, a, 1.5); star(W / 2, H / 2, 54, 0.66, 12, b, 1.5); star(W / 2, H / 2, 34, 0.6, 8, G, 1.5); star(W / 2, H / 2, 18, 0.5, 8, bg, 1.5);
      for (const q of [112, W - 112]) { star(q, H / 2, 40, 0.6, 8, b, 0.8); star(q, H / 2, 20, 0.5, 8, G, 0.8); } for (const i of [80, W - 80]) for (const j of [74, H - 74]) star(i, j, 20, 0.5, 4, a, 1);
      const im = x.getImageData(0, 0, W, H), d = im.data; for (let i = 0; i < d.length; i += 4) { const px = (i / 4) % W, py = (i / 4 / W) | 0, k = 0.86 + 0.14 * ((px + py) % 2) + (Math.random() - 0.5) * 0.12; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } x.putImageData(im, 0, 0);
    });
    const carpets = [['#7d1626', '#1c7f86', '#f3e6c6'], ['#20306f', '#b3304a', '#e9b64a']].map((c, i) => {
      const g = new THREE.PlaneGeometry(2.1, 1.15, 28, 14); g.rotateX(-Math.PI / 2); const o = T.add(g, T.mat({ side: THREE.DoubleSide, uniforms: { uMap: { value: weave(...c) }, uP: { value: i * 2.1 } }, vertexShader: 'uniform float uT,uP; varying vec2 vUv; varying vec3 vN,vP; float w(vec2 q){ return sin(q.x*2.6-uT*3.4+uP)*.10+sin(q.x*1.4+q.y*3.-uT*2.3+uP)*.055; } void main(){ vUv=uv; vec3 p=position; float e=.02; float h=w(p.xz); p.y+=h; vec3 n=normalize(vec3(-(w(position.xz+vec2(e,0.))-h)/e,1.,-(w(position.xz+vec2(0.,e))-h)/e)); vN=mat3(modelMatrix)*n; vec4 q=modelMatrix*vec4(p,1.); vP=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: 'uniform sampler2D uMap; uniform float uDim; varying vec2 vUv; varying vec3 vN,vP; void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; vec3 c=texture2D(uMap,vUv).rgb; c*=.55+.55*max(0.,dot(n,normalize(vec3(.3,.9,.3))))+.25*pow(1.-abs(dot(n,v)),2.); gl_FragColor=vec4(c*vec3(1.08,.96,.84)*uDim,1.); }' }), 1);
      const tg = []; for (const sx of [-1, 1]) for (let k = 0; k < 15; k++) tg.push([new THREE.CylinderGeometry(0.008, 0.014, 0.14, 4), T.M(sx * 1.11, 0, (k / 14 - 0.5) * 1.1, 0, 1, 0, sx * 1.35), [0.95, 0.74, 0.30]]);
      T.add(T.merge(tg), T.mat({ uniforms: { uP: { value: i * 2.1 } }, vertexShader: 'attribute vec3 color; uniform float uT,uP; varying vec3 vC; void main(){ vC=color*(.75+.25*normal.y); vec3 p=position; p.y+=sin(p.x*2.6-uT*3.4+uP)*.10+sin(p.x*1.4+p.z*3.-uT*2.3+uP)*.055; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }', fragmentShader: 'uniform float uDim; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uDim,1.); }' }), 1, o); return o;
    });
    // each carpet leaves a line of star dust
    const TR = []; for (let i = 0; i < 130; i++) TR.push({ p: [0, 0, 0], c: i % 3 ? [1, 0.82, 0.4] : [0.5, 1, 0.92], s: [0.10 + r() * 0.12, i / 130, i % 2, r()] });
    const TRACK = 'vec3 trk(float t,float k){ float a=k<.5?t*.16+.6:-t*.13+3.4; float R=k<.5?10.5:12.5; return vec3(sin(a)*R,(k<.5?5.1:6.4)+sin(t*.5+k*2.)*.7,-cos(a)*R); }';
    T.dots(TR, { head: TRACK, move: 'float q=fract(aSeed.y+uT*.12); p=trk(uT-q*7.,aSeed.z)+vec3(sin(aSeed.w*40.),-.15-q*.9+cos(aSeed.w*70.)*.2,cos(aSeed.w*55.))*(.25+.35*q); a=(1.-q)*(.55+.45*sin(uT*9.+aSeed.w*40.)); z*=1.-.6*q;', look: T.STAR });
    T.glints(0.62, 1.7);
    // halo and slow glow of the lamp
    T.dots([{ p: [0.45, 5.3, -21.9], c: [1, 0.72, 0.28], s: [5.5, 0, 0, 0] }, { p: [0.45, 5.3, -21.9], c: [1, 0.9, 0.6], s: [2.0, 2, 0, 0] }], { move: 'a=.42+.10*sin(uT*1.7+aSeed.y)+.05*sin(uT*7.3);' });
    const at = (t, k) => { const a = k ? -t * 0.13 + 3.4 : t * 0.16 + 0.6, R = k ? 12.5 : 10.5; return [Math.sin(a) * R, (k ? 6.4 : 5.1) + Math.sin(t * 0.5 + k * 2) * 0.7, -Math.cos(a) * R, a]; };
    return (t, cam) => carpets.forEach((o, k) => { const p = at(t, k); o.position.set(p[0], p[1], p[2]); o.rotation.set(Math.sin(t * 0.7 + k) * 0.10, -p[3] + (k ? Math.PI : 0), Math.sin(t * 0.5 + k) * 0.10 - 0.16, 'YXZ'); o.visible = S.clear(o.position, cam, 1.3); });
  }

  // ---------- 3. Poseidon's palace ----------
  function palace(THREE, S, T) {
    const r = T.rng(3), A = S.animals;
    const beast = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A.arr(n + 'P'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(A.arr(n + 'N'), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(A.arr(n + 'C'), 4, true)); g.setIndex(new THREE.BufferAttribute(A.arr(n + 'I'), 1)); return g; };
    const LIT = `${WATER}${CAUSTIC} vec3 sea(vec3 c,vec3 n,vec3 p){ float l=.72+.45*max(0.,n.y*.6+.4); c*=l*(1.+(caus(p.xz*.6,uT*.5)-.15)*.9*max(0.,n.y)); float k=1.-exp(-max(0.,length(p-cameraPosition)-9.)*.026); return mix(c,water(.12),k); }`;
    // shoals: each fish keeps its place around a leader that swims a long loop
    const shoal = (num, col, size, path, spread) => {
      const g = beast('fish'), sd = []; for (let i = 0; i < num; i++) { const a = r() * TAU, q = Math.pow(r(), 0.6); sd.push([Math.cos(a) * q * spread, (r() - 0.5) * spread * 0.8, Math.sin(a) * q * spread * 1.6, r()]); }
      T.inst(g, T.mat({ side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(...col[0]) }, uD: { value: new THREE.Color(...col[1]) } }, vertexShader: `${CLEAR} attribute vec4 aSeed,color; uniform float uT; uniform vec3 uC,uD; varying vec3 vC,vN,vP; vec3 trk(float t){ ${path} } void main(){ float t=uT*.9; vec3 c=trk(t-aSeed.z*.18); vec3 f=normalize(trk(t-aSeed.z*.18+.25)-c); vec3 s=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,s); vec3 o=c+s*(aSeed.x+sin(uT*.8+aSeed.w*20.)*.25)+u*(aSeed.y+cos(uT*.7+aSeed.w*30.)*.2); vec3 p=position*${size.toFixed(2)}*(.75+.5*aSeed.w); p.x+=sin(p.z*5./${size.toFixed(2)}+uT*9.+aSeed.w*40.)*.05*(1.-p.z)*${size.toFixed(2)}; p*=clearK(o,.4); vP=o+s*p.x+u*p.y+f*p.z; vN=normalize(s*normal.x+u*normal.y+f*normal.z); vC=color.rgb*mix(uC,uD,smoothstep(-.05,.10,position.y)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
        fragmentShader: `uniform float uT,uDim; varying vec3 vC,vN,vP; ${LIT} void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; vec3 c=sea(vC,n,vP)+vec3(.55,.8,.8)*pow(max(0.,dot(n,normalize(v+vec3(0.,1.,0.)))),18.)*.5; gl_FragColor=vec4(c*uDim,1.); }` }), sd.map(() => new THREE.Matrix4()), sd, 1);
    };
    shoal(110, [[1, 0.86, 0.35], [1, 0.62, 0.10]], 0.36, 'float a=t*.17; return vec3(sin(a)*(10.+2.*sin(t*.11)),4.6+1.2*sin(t*.23),-cos(a)*(11.+1.5*cos(t*.13)));', 2.3);
    shoal(90, [[0.80, 0.93, 1], [0.24, 0.50, 0.95]], 0.30, 'float a=-t*.14+2.2; return vec3(sin(a)*8.6,2.9+.7*sin(t*.31+1.),-cos(a)*9.4);', 1.7);
    shoal(44, [[1, 0.80, 0.86], [0.95, 0.28, 0.42]], 0.52, 'float a=t*.11+4.; return vec3(sin(a)*14.5,6.4+1.*sin(t*.19),-cos(a)*15.);', 2.7);
    const swim = (name, wag) => T.mat({ side: THREE.DoubleSide, uniforms: { uP: { value: r() * 9 } }, vertexShader: `attribute vec4 color; uniform float uT,uP; varying vec3 vC,vN,vP; void main(){ vec3 p=position; ${wag} vC=color.rgb; vN=normalize(mat3(modelMatrix)*normal.xyz); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `uniform float uT,uDim; varying vec3 vC,vN,vP; ${LIT} void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; gl_FragColor=vec4((sea(vC,n,vP)+vec3(.5,.75,.8)*pow(max(0.,dot(n,normalize(v+vec3(0.,1.,0.)))),22.)*.4)*uDim,1.); }` });
    const PI = Math.PI, beasts = [];
    const put = (n, s, wag, trk) => { const o = T.add(beast(n), swim(n, wag), 1); o.scale.setScalar(s); beasts.push([o, trk, s]); };
    const DW = 'float k=clamp(.45-p.z,0.,1.8); p.y+=sin(uT*4.2+uP+p.z*1.6)*.085*k*k;';
    // "the sea beasts came gambolling round him": two dolphins, a turtle, a manta ray
    put('dolphin', 1.5, DW, (t) => { const a = t * 0.21; return [Math.sin(a) * 9.4, 4.4 + 1.5 * Math.sin(t * 0.62), -Math.cos(a) * 11.5]; });
    put('dolphin', 1.25, DW, (t) => { const a = t * 0.21 - 0.16; return [Math.sin(a) * 10.6, 5.2 + 1.4 * Math.sin(t * 0.62 - 1.0), -Math.cos(a) * 12.6]; });
    put('turtle', 1.0, 'float q=smoothstep(.3,1.,abs(p.x)); p.y+=sin(uT*1.7+uP-abs(p.x)*1.4)*.34*q; p.z+=cos(uT*1.7+uP)*.12*q;', (t) => { const a = -t * 0.075 + 0.55; return [Math.sin(a) * 8.6, 3.5 + 0.5 * Math.sin(t * 0.3), -Math.cos(a) * 9.6]; });
    put('manta', 2.3, 'float q=abs(p.x); p.y+=sin(uT*1.25+uP-q*1.5)*.30*q*q; ', (t) => { const a = t * 0.06 + 2.6; return [Math.sin(a) * 17, 8.6 + 0.8 * Math.sin(t * 0.17), -Math.cos(a) * 17]; });
    // jellyfish
    const jg = new THREE.SphereGeometry(0.36, 22, 12, 0, TAU, 0, PI * 0.56), js = [], jl = [];
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.35, q = 9.5 + r() * 5; js.push([Math.sin(a) * q, 3.2 + r() * 4.2, -Math.cos(a) * q, r()]); }
    const JM = `${CLEAR} attribute vec4 aSeed; uniform float uT; varying vec3 vN,vP; varying float vK,vL; void main(){ float t=uT*1.5+aSeed.w*30.,b=sin(t); vec3 o=aSeed.xyz+vec3(sin(uT*.12+aSeed.w*9.)*.9,sin(uT*.21+aSeed.w*20.)*.8+b*.06,cos(uT*.1+aSeed.w*7.)*.9);`;
    T.inst(jg, T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `${JM} vec3 p=position; float e=1.-smoothstep(-.05,.36,p.y); p.xz*=1.+(.20*b-.04)*e; p.y*=1.-.14*b; p.xz*=1.+.035*sin(atan(p.x,p.z)*12.)*e; p*=(.8+.8*aSeed.w)*clearK(o,.3); vN=normal; vK=aSeed.w; vL=position.y; vP=o+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: 'uniform float uT,uDim; varying vec3 vN,vP; varying float vK,vL; void main(){ vec3 v=normalize(cameraPosition-vP); float f=pow(1.-abs(dot(normalize(vN),v)),1.6); vec3 c=mix(vec3(1.,.62,.86),vec3(.55,.80,1.),step(.5,vK)); float s=.5+.5*sin(atan(vN.x,vN.z)*16.); gl_FragColor=vec4((c*(.55+.7*f)+.25*f)*uDim,.20+.60*f+.10*s*smoothstep(.3,-.05,vL)); }' }), js.map(() => new THREE.Matrix4()), js, 7);
    const tg = []; for (let k = 0; k < 9; k++) { const g = new THREE.PlaneGeometry(0.035 + 0.05 * (k % 3 === 0), 1.5, 1, 14), P = g.attributes.position, a = k * 2.4, q = k % 3 ? 0.27 : 0.08; for (let i = 0; i < P.count; i++) P.setXYZ(i, Math.cos(a) * q + P.getX(i), P.getY(i) - 0.75, Math.sin(a) * q); tg.push([g, null, [1, 1, 1]]); }
    T.inst(T.merge(tg), T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `${JM} vec3 p=position; float d=-p.y; p.x+=sin(d*4.-t*1.1+p.z*9.)*.13*d; p.z+=cos(d*3.4-t+p.x*7.)*.13*d; p.xz*=1.+.18*b*(1.-d*.5); p*=(.8+.8*aSeed.w)*clearK(o,.3); vN=normal; vK=aSeed.w; vL=d; vP=o+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: 'uniform float uDim; varying float vK,vL; void main(){ vec3 c=mix(vec3(1.,.72,.90),vec3(.70,.88,1.),step(.5,vK)); gl_FragColor=vec4(c*uDim,.5*(1.-vL/1.5)); }' }), js.map(() => new THREE.Matrix4()), js, 7);
    // kelp behind the reef, sea grass near the road
    const strip = (w, h, n) => { const g = new THREE.PlaneGeometry(w, h, 2, n); g.translate(0, h / 2, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i) / h; P.setX(i, P.getX(i) * (0.35 + 1.3 * Math.sin(PI * Math.min(1, v * 0.9 + 0.08))) * (1 - v * v * v * 0.9)); P.setZ(i, Math.abs(P.getX(i)) * 0.4); } g.computeVertexNormals(); return g; };
    const weed = (geo, mats, seeds, c0, c1, h, amp) => T.inst(geo, T.mat({ side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(...c0) }, uD: { value: new THREE.Color(...c1) } }, vertexShader: `${CLEAR} attribute vec4 aSeed; uniform float uT; varying float vV; varying vec3 vP,vN; void main(){ vec3 o=instanceMatrix[3].xyz; float v=position.y/${h.toFixed(2)}; vec3 p=(instanceMatrix*vec4(position*clearK(o,-.9),1.)).xyz; float s=uT*.8+o.x*.35+o.z*.3; p.x+=(sin(s*(.8+.4*aSeed.z)+v*(2.2+2.5*aSeed.w)+aSeed.x*6.)*.8+sin(uT*.33+o.z*.2)*.6)*${amp.toFixed(2)}*v*v; p.z+=cos(s*.8+v*2.6+aSeed.y*6.)*${amp.toFixed(2)}*.6*v*v; vV=v; vP=p; vN=mat3(instanceMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `uniform float uT,uDim; uniform vec3 uC,uD; varying float vV; varying vec3 vP,vN; ${LIT} void main(){ vec3 c=mix(uC,uD,vV); c*=.85+.3*abs(normalize(vN).x); gl_FragColor=vec4(sea(c*1.35,vec3(0.,.8,.2),vP)*uDim,1.); }` }), mats, seeds, -1);
    let m = [], s = []; for (let k = 0; k < 13; k++) { const a = 0.62 + k * 0.42, q = 13.4 + r() * 2.2; if (a > 5.75) break; const cx = Math.sin(a) * q, cz = -Math.cos(a) * q; for (let i = 0; i < 9; i++) { const x = cx + (r() - 0.5) * 1.5, z = cz + (r() - 0.5) * 1.5; m.push(T.M(x, S.floorY - 0.05, z, r() * TAU, 0.6 + 0.65 * r())); s.push([r(), r(), r(), r()]); } }
    weed(strip(0.19, 5, 16), m, s, [0.12, 0.26, 0.10], [0.62, 0.68, 0.22], 5, 0.85);
    m = []; s = []; let n = 0; while (m.length < 620 && n++ < 9000) { const q = 3.9 + 7.5 * Math.pow(r(), 0.8), a = r() * TAU, x = Math.sin(a) * q, z = -Math.cos(a) * q; if (Math.abs(x) < 2.1 || Math.sin(x * 1.1 + 2) * Math.cos(z * 0.9) < 0.25) continue; m.push(T.M(x, T.height(x, z) - 0.02, z, r() * TAU, 0.6 + 0.7 * r())); s.push([r(), r(), r(), r()]); }
    weed(strip(0.055, 0.62, 6), m, s, [0.10, 0.34, 0.22], [0.50, 0.86, 0.46], 0.62, 0.16);
    // sun shafts, bubbles, drifting plankton
    const sh = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.2, q = 7 + (i * 37 % 10); const x = Math.sin(a) * q, z = -Math.cos(a) * q - 4; sh.push({ a: [x + 3.2, 15, z - 2.2], b: [x - 0.6, -0.2, z + 0.8], w0: 0.7, w1: 1.9 + (i % 3) * 0.5 }); }
    T.shafts(sh, [0.55, 0.95, 0.92], 0.20);
    const B = []; for (let i = 0; i < 170; i++) { const k = i % 9, a = k * 0.72 + 0.5, q = 4.6 + (k * 5 % 7); B.push({ p: [Math.sin(a) * q + (r() - 0.5) * 0.35, S.floorY, -Math.cos(a) * q + (r() - 0.5) * 0.35], c: [0.85, 1, 1], s: [0.035 + 0.13 * r() * r(), r(), 0.05 + 0.05 * r(), r()] }); }
    T.dots(B, { blend: THREE.NormalBlending, move: 'float t=fract(aSeed.y+uT*aSeed.z); p.y+=t*11.; p.x+=sin(t*22.+aSeed.w*20.)*(.08+.25*t); p.z+=cos(t*19.+aSeed.w*30.)*(.08+.25*t); z*=.7+.6*t; a=smoothstep(0.,.03,t)*smoothstep(1.,.85,t)*.9;', look: 'float r=length(q); a=smoothstep(1.,.86,r)*(.16+.75*smoothstep(.62,.95,r)); a=max(a,smoothstep(.26,.08,length(q-vec2(-.38,.42)))); c=mix(vec3(.55,.88,.95),vec3(1.),smoothstep(.3,.1,length(q-vec2(-.38,.42))));' });
    const pl = []; for (let i = 0; i < 150; i++) pl.push({ p: [(r() - 0.5) * 22, r() * 7, (r() - 0.5) * 22], c: [0.8, 1, 0.95], s: [0.035 + 0.04 * r(), r() * TAU, 0.3 + r(), r()] });
    T.dots(pl, { move: 'p+=vec3(sin(uT*.1*aSeed.z+aSeed.y)*1.5,sin(uT*.13+aSeed.y*2.)*.8,cos(uT*.09+aSeed.y)*1.5); a=.4+.2*sin(uT*aSeed.z+aSeed.y);' });
    T.glints(0.6, 1.2);
    const v = new THREE.Vector3();
    return (t, cam) => beasts.forEach(([o, trk, s2]) => { const p = trk(t), q = trk(t + 0.4); o.position.set(...p); o.lookAt(v.set(...q)); o.visible = S.clear(o.position, cam, s2); });
  }

  const LIVE = { emerald, jewel, palace };

  // ---------- loading ----------
  const image = (url) => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('picture not loaded: ' + url)); i.src = url; });
  const pack = async (url) => { const q = await fetch(url); if (!q.ok) throw new Error('file not loaded: ' + url); const b = await q.arrayBuffer(), n = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array, int8: Int8Array, uint8: Uint8Array }; return { meta, arr: (k) => new T[meta[k][2]](b, 4 + n + meta[k][0], meta[k][1]) }; };
  // Phones with little memory get half-size pictures: an iPhone reloads the page when a tab's graphics memory runs out.
  const small = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // Returns at once with an empty group; `ready` settles when it can be shown.
  function build(id, THREE, floorY, renderer, { calm = false } = {}) {
    const group = new THREE.Group(); group.name = id + 'World';
    const S = { id, def: MORE[id], group, floorY, trash: [], crowds: [], tex: {}, uniforms: { uT: { value: 0 }, uDim: { value: 0 }, uH: { value: 800 }, uFoot: { value: 1 } } };
    let live = null, t = 20, last = 0, gone = false, slow = 0, frames = 0, cut = false;
    const cap = Math.min(renderer.capabilities.maxTextureSize, small() ? 2048 : 4096);
    const texture = (img, mip) => {
      let src = img; const k = cap / Math.max(img.width, img.height);
      if (k < 1) { src = document.createElement('canvas'); src.width = Math.round(img.width * k); src.height = Math.round(img.height * k); src.getContext('2d').drawImage(img, 0, 0, src.width, src.height); }
      const x = new THREE.Texture(src); x.generateMipmaps = mip; x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.anisotropy = mip ? 8 : 1; x.needsUpdate = true; S.trash.push(x); return x;
    };
    // is the straight view from the camera to Chibion free of this thing?
    const a = new THREE.Vector3(), d = new THREE.Vector3(); S.clear = (p, cam, r) => { a.set(0, 1.2, 0).sub(cam.position); const L = a.length(); a.divideScalar(L); d.copy(p).sub(cam.position); const k = d.dot(a); return k < 0 || k > L + r || d.addScaledVector(a, -k).length() > 1.9 + r; };
    const dir = ROOT + id + '/', names = ['front', 'back', 'floor', 'mid'].concat(id === 'emerald' ? ['sky'] : [], (S.def && S.def.files) || []);
    const ready = (async () => {
      const [geo, animals, ...img] = await Promise.all([pack(dir + 'geo.bin'), id === 'palace' || (S.def && S.def.animals) ? pack(dir + 'animals.bin') : null, ...names.map((n) => image(dir + n + '.webp'))]);
      if (gone) throw new Error('left before it was ready');
      Object.assign(S, geo, { animals, eyeY: geo.meta.eye + floorY });
      names.forEach((n, i) => { S.tex[n] = texture(img[i], n === 'floor' || n === 'mid' || n === 'big' || n === 'ceil'); if (n === 'sky') S.tex[n].wrapS = S.tex[n].image.width & (S.tex[n].image.width - 1) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; });
      const T = makeTools(THREE, S); S.top = tops(S, T); shell(THREE, S, T, id); live = (S.def ? S.def.live : LIVE[id])(THREE, S, T);
      group.traverse((o) => { o.castShadow = o.receiveShadow = false; o.raycast = () => {}; });
      Object.values(S.tex).forEach((x) => renderer.initTexture(x)); // upload now, not in the first visible frame
    })();
    group.userData = { ready, state: S,
      update(cam, { footing = true } = {}) {
        if (!live) return; const now = performance.now(), dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        const real = last ? now - last : 0; last = now; // the fade-in counts real time: a slow phone must not stay in the dark
        t += dt * (calm ? 0.35 : 1); S.uniforms.uT.value = t; S.uniforms.uDim.value += (1 - S.uniforms.uDim.value) * Math.min(1, real / 1000 * 3.2); S.uniforms.uH.value = renderer.domElement.height; S.uniforms.uFoot.value = footing ? 1 : 0; live(t, cam);
        // a phone that stays under ~24 frames a second gets half of the small things
        frames++; slow = slow * 0.97 + dt * 0.03; if (!cut && frames > 200 && slow > 0.042) { cut = true; S.crowds.forEach((o) => { if (o.userData.full > 60) o.count = Math.ceil(o.userData.full / 2); }); }
      },
      dispose() { gone = true; live = null; if (group.parent) group.parent.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); S.trash.forEach((x) => x.dispose()); S.trash.length = 0; }
    };
    return group;
  }

  // Adds a world. def: bounds, tint, live(THREE, S, T) -> (t, cam) => {}, body/floor/head(S) = GLSL of the wide picture, the ground and shared helpers,
  // mid = GLSL for the near objects, files = more pictures, venue = one of the casino halls, animals = has animals.bin, see = the wide picture has openings, beyond = what is behind them
  // venue = one of the three casino halls (hall-worlds.js): open to everyone, so it is kept out of the list of backgrounds to be earned.
  const VENUES = {};
  const add = (id, def) => { MORE[id] = def; if (def.venue) { VENUES[id] = def.bounds; return; } BOUNDS[id] = def.bounds; TINT[id] = def.tint; };
  window.ChibionWorlds = { VENUES, BOUNDS, TINT, build, add, GLSL: { NOISE, CAUSTIC, CLEAR } };
})();
