// COEX, DRAGON and LOTTE rebuilt in the way of the secret and level backgrounds (user request 2026-12-27, with nine more venue photos).
// The rooms are modelled in metres after the photos and lit offline (Blender/Cycles, own scripts); secret-worlds.js loads and draws them:
//   front/back.webp = walls and ceiling on the exact plan of the room (geo.bin `dome`), floor.webp = the carpet with its shadows
//   mid.webp        = tables, chairs, slot machines: one real mesh of each kind, repeated at every place
//   big.webp        = what stands free in the room or hangs from the ceiling: the ring lamp, the gold dome, columns, roofs, signs
// Screens, light rings, reels and the polished aisle of LOTTE are drawn live here. No real person or brand art is on any screen.
// The older halls of venue-halls.js stay as the fallback: index.html shows them when these files cannot be loaded.
(function () {
  'use strict';
  const W = window.ChibionWorlds, { NOISE, CLEAR } = W.GLSL, U = 1.2, TAU = Math.PI * 2; // U = scene units in a metre
  const HUE = 'vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }';

  // ---------- furniture and scenery ----------
  function furnish(THREE, S, T, { shine = '', lamp = '' }) {
    const M = S.meta;
    Object.keys(M.parts).forEach((n) => {
      const big = M.parts[n] === 'big', at = S.arr(n + 'M'), g = new THREE.BufferGeometry(), seeds = [];
      g.setAttribute('position', new THREE.BufferAttribute(S.arr(n + 'P'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.arr(n + 'N'), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(S.arr(n + 'U'), 2, true)); g.setIndex(new THREE.BufferAttribute(S.arr(n + 'I'), 1));
      for (let i = 0; i < at.length; i += 4) seeds.push([at[i], S.floorY + at[i + 1], at[i + 2], at[i + 3]]);
      // chairs and tables step aside as a whole; of the big things only the piece between the camera and Chibion is left out
      const o = T.inst(g, T.mat({ side: THREE.DoubleSide, uniforms: { uMap: { value: S.tex[big ? 'big' : 'mid'] } },
        vertexShader: `${CLEAR} attribute vec4 aSeed; varying vec2 vUv; varying vec3 vP,vN; void main(){ float c=cos(aSeed.w),s=sin(aSeed.w); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vUv=uv; vN=R*normal.xyz; vP=R*position*${U}${big ? '' : '*clearK(aSeed.xyz+vec3(0.,.7,0.),.35)'}+aSeed.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uT,uDim; varying vec2 vUv; varying vec3 vP,vN; ${CLEAR} void main(){ ${big ? 'if(clearK(vP,-.5)<.5) discard;' : ''} vec3 c=texture2D(uMap,vUv).rgb; ${big ? lamp : `vec3 V=normalize(cameraPosition-vP); float sp=pow(max(0.,dot(normalize(vN),normalize(V+vec3(.2,1.1,-.35)))),28.); c+=c*sp*.55; ${shine}`} gl_FragColor=vec4(c*uDim,1.); }` }), seeds.map(() => new THREE.Matrix4()), seeds, 1);
      o.name = n; S.crowds.pop(); // furniture is never thinned out on slow phones: half of the chairs would be gone
    });
  }

  // ---------- slot machines: the reels turn and stop one after the other ----------
  function reels(THREE, S, T) {
    const SY = 128, strip = T.canvas(SY, SY * 6, (x) => {
      const mid = SY / 2; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i < 6; i++) {
        const y = i * SY + mid; x.fillStyle = '#f7f2e6'; x.fillRect(0, i * SY, SY, SY); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, i * SY, SY, 3);
        if (i === 0) { x.strokeStyle = '#2f8f3a'; x.lineWidth = 6; x.beginPath(); x.moveTo(44, y + 18); x.quadraticCurveTo(52, y - 24, 82, y - 38); x.quadraticCurveTo(84, y - 6, 84, y + 14); x.stroke(); x.fillStyle = '#d3202e'; [[42, y + 24], [84, y + 22]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 20, 0, TAU); x.fill(); }); }
        if (i === 1) { x.font = '900 104px Arial'; x.lineWidth = 8; x.strokeStyle = '#7a0a14'; x.strokeText('7', mid, y + 6); x.fillStyle = '#ef2233'; x.fillText('7', mid, y + 6); }
        if (i === 2) { x.fillStyle = '#f0ad18'; x.beginPath(); x.moveTo(30, y + 24); x.quadraticCurveTo(38, y + 8, 38, y - 10); x.arc(64, y - 12, 26, Math.PI, 0); x.quadraticCurveTo(90, y + 8, 98, y + 24); x.closePath(); x.fill(); x.fillStyle = '#a4650c'; x.beginPath(); x.arc(64, y + 32, 10, 0, TAU); x.fill(); }
        if (i === 3) { x.fillStyle = '#ffc928'; x.strokeStyle = '#b8750a'; x.lineWidth = 4; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 19 : 45, a = -Math.PI / 2 + k * Math.PI / 5; x.lineTo(64 + r * Math.cos(a), y + r * Math.sin(a)); } x.closePath(); x.fill(); x.stroke(); }
        if (i === 4) { x.fillStyle = '#2fb0f8'; x.beginPath(); x.moveTo(64, y - 44); x.lineTo(104, y - 8); x.lineTo(64, y + 44); x.lineTo(24, y - 8); x.closePath(); x.fill(); x.fillStyle = '#9fe4ff'; x.beginPath(); x.moveTo(64, y - 44); x.lineTo(80, y - 8); x.lineTo(64, y + 44); x.lineTo(48, y - 8); x.closePath(); x.fill(); }
        if (i === 5) { x.fillStyle = '#14205e'; x.fillRect(12, y - 24, 104, 48); x.strokeStyle = '#ffd75a'; x.lineWidth = 5; x.strokeRect(12, y - 24, 104, 48); x.fillStyle = '#fff'; x.font = '900 38px Arial'; x.fillText('BAR', 64, y + 2); }
      }
    });
    strip.wrapT = THREE.RepeatWrapping; strip.needsUpdate = true;
    const seeds = []; for (let k = 0; k < 4; k++) { const at = S.meta.parts['slot' + k] ? S.arr('slot' + k + 'M') : []; for (let i = 0; i < at.length; i += 4) seeds.push([at[i], S.floorY, at[i + 2], at[i + 3]]); }
    // corners of the reel window on the leaning screen, in the machine's own metres (halls.py SLOT_SCREEN; height 1.02 to 1.82)
    const p = (u, v) => [-0.29 + 0.58 * u, 1.02 + 0.8 * v, 0.150 - 0.185 * v + 0.006], a = 16 / 768, b = 750 / 768, lo = 82 / 1024, hi = 494 / 1024, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...p(a, lo), ...p(b, lo), ...p(b, hi), ...p(a, hi)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 5, 0, 5, 3, 0, 3], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    T.inst(g, T.mat({ side: THREE.DoubleSide, uniforms: { uS: { value: strip } },
      vertexShader: `${CLEAR} attribute vec4 aSeed; varying vec2 vUv; varying float vK; void main(){ float c=cos(aSeed.w),s=sin(aSeed.w); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vUv=uv; vK=fract(aSeed.x*3.17+aSeed.z*1.73); vec3 q=R*position*${U}*clearK(aSeed.xyz+vec3(0.,.7,0.),.35)+aSeed.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `uniform sampler2D uS; uniform float uT,uDim; varying vec2 vUv; varying float vK; float h(float n){ return fract(sin(n*91.7)*4375.8); }
        void main(){ float col=floor(vUv.x),x=fract(vUv.x),t=uT/8.5+vK*7.,n=floor(t),f=fract(t)*8.5; float a=floor(h(n-1.+col*7.3+vK*50.)*6.),b=floor(h(n+col*7.3+vK*50.)*6.)+18.; float k=clamp(f/(1.6+col*.38),0.,1.); k=1.-pow(1.-k,2.2); float y=vUv.y+mix(a,b,k); float sp=1.-k;
          vec3 c=texture2D(uS,vec2(clamp(x,.02,.98),y/6.)).rgb; if(k<.97) c=mix(c,(texture2D(uS,vec2(x,y/6.+.03)).rgb+texture2D(uS,vec2(x,y/6.-.03)).rgb)*.5,.6);
          c*=.62+.38*sin(vUv.y/3.*3.1416); c*=smoothstep(0.,.03,x)*smoothstep(1.,.97,x); float win=step(.72,h(n*3.1+vK*9.))*step(3.4,f)*(.5+.5*sin(f*16.)); c+=vec3(1.,.75,.25)*win*.35*step(1.,vUv.y)*step(vUv.y,2.); gl_FragColor=vec4(c*uDim,1.); }` }), seeds.map(() => new THREE.Matrix4()), seeds, 2); S.crowds.pop();
  }
  // r in `bounds` stays inside the nearest wall: 9.8 m on the right of LOTTE, 9.75 m on the left of COEX
  const quad = (THREE, c, u = [0, 0, 1, 0, 1, 1, 0, 1]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const FLAT = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
  // a screen that plays: `look` sets vec3 c from vUv and uT
  const screen = (THREE, T, g, look, uniforms) => T.add(g, T.mat({ side: THREE.DoubleSide, uniforms, vertexShader: FLAT, fragmentShader: `uniform float uT,uDim; ${Object.keys(uniforms || {}).map((k) => `uniform sampler2D ${k};`).join('')} varying vec2 vUv; varying vec3 vP; ${NOISE}${HUE}${CLEAR} void main(){ if(clearK(vP,-.5)<.5) discard; vec3 c=vec3(0.); ${look} gl_FragColor=vec4(c*uDim,1.); }` }), 2);
  // the ceiling is open where the lamp or the dome goes up into it: hole = [z, radius, height of the ceiling] in metres
  const WALL = (S, hole) => `void main(){ ${hole ? `if(vP.y>${(S.floorY + (hole[2] - 0.1) * U).toFixed(3)}&&length(vP.xz-vec2(0.,${(hole[0] * U).toFixed(3)}))<${(hole[1] * U).toFixed(3)}) discard;` : ''} vec3 c=texture2D(uMap,vec2(vUv.x,clamp(vUv.y,.001,.999))).rgb;`;

  // ---------- DRAGON ----------
  W.add('casino', {
    venue: true, files: ['big'], bounds: { r: 12.6, ceil: 5.7 * U },
    body: (S) => `${WALL(S, [-12.2, 5.86, 6.4])} gl_FragColor=vec4(c*uDim,1.); }`,
    floor: () => '',
    live(THREE, S, T) {
      const Y = S.floorY, H = 6.4 * U, CZ = -12.2 * U, r = T.rng(5);
      // light runs down the rings towards the round screen
      furnish(THREE, S, T, { lamp: `float R=length(vP.xz-vec2(0.,${CZ.toFixed(2)})); float hot=smoothstep(.62,.95,c.g); c*=1.-hot*.30*(.5+.5*sin(R*1.9+uT*1.5)); c+=c*vec3(.30,.16,.02)*pow(.5+.5*sin(R*.9+uT*.8),6.);` });
      reels(THREE, S, T);
      // the ribbons of screens on both walls: a night sky with drifting stars, and slow rose-coloured lights
      S.meta.led.forEach((L, k) => {
        const n = L.length / 2, p = [], u = [], ix = []; let s = 0;
        for (let i = 0; i < n; i++) { const x = L[i], z = L[n + i], q = 1 - 0.03 / Math.hypot(x, z); if (i) s += Math.hypot(x - L[i - 1], z - L[n + i - 1]); for (const y of [3.575, 4.365]) { p.push(x * q, Y + y * U, z * q); u.push(s, (y - 3.575) * U); } if (i < n - 1) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
        screen(THREE, T, g, k === 0 ? `vec2 q=vUv*vec2(.55,.8)+vec2(uT*.05,0.); float a=fb(q*1.7),b=fb(q*2.4+vec2(9.,uT*.04)),d=fb(q*3.1+vec2(3.,-uT*.03)); c=vec3(.02,.05,.20)+vec3(.05,.45,.75)*smoothstep(.40,.80,a)+vec3(.55,.14,.80)*smoothstep(.45,.80,b)+vec3(.95,.45,.60)*smoothstep(.62,.9,d)*.6;
          for(int i=0;i<2;i++){ vec2 g=vUv*(9.+float(i)*6.)+vec2(uT*(.35+float(i)*.25),0.),id=floor(g),f=fract(g)-.5; float h=h21(id+float(i)*31.); f-=(vec2(h,fract(h*17.))-.5)*.6; c+=vec3(.85,.92,1.)*smoothstep(.16*h,.0,length(f))*step(.55,h)*(.6+.4*sin(uT*3.+h*40.)); }`
          : `c=mix(vec3(.42,.02,.10),vec3(.95,.30,.42),fb(vUv*vec2(.7,1.)+vec2(uT*.06,0.))); for(int i=0;i<3;i++){ float z=1.15+float(i)*.75; vec2 g=vUv*z+vec2(-uT*(.10+.07*float(i)),uT*.05*(float(i)-1.)),id=floor(g),f=fract(g)-.5; float h=h21(id+float(i)*17.); f-=(vec2(h,fract(h*13.))-.5)*.5; float R=.13+.22*fract(h*7.),d=length(f); vec3 k=mix(vec3(1.,.36,.50),h>.6?vec3(1.,.80,.45):vec3(1.,.90,.95),step(.3,h)); c+=k*smoothstep(R,R-.05,d)*(.28+.30*smoothstep(R-.12,R,d))*(.6+.4*sin(uT*1.1+h*30.)); } c*=.92;`);
      });
      // round screen under the lamp, and the words that run round the black drum
      const zb = Y + (6.4 - 2.12 + 0.022) * U, disc = new THREE.CircleGeometry(1.65 * U, 64); disc.rotateX(Math.PI / 2); disc.translate(0, zb, CZ + 0.24 * U);
      screen(THREE, T, disc, `vec2 q=vUv*2.-1.; float r=length(q),a=atan(q.y,q.x)+uT*.10+.9*sin(r*2.6-uT*.35); vec2 w=vec2(cos(a),sin(a))*r*2.2; float m=fb(w+vec2(uT*.07,4.)),n=fb(w*1.6-vec2(uT*.05,9.)); c=mix(vec3(.16,.02,.30),vec3(.95,.12,.42),smoothstep(.30,.72,m)); c=mix(c,vec3(.15,.55,1.),smoothstep(.52,.80,n)*.85); c+=vec3(1.,.72,.25)*pow(smoothstep(.5,.95,fb(w*2.7+uT*.06)),1.5)*1.3; c*=smoothstep(1.,.9,r)*.95;`);
      const tx = T.canvas(2048, 128, (x, w, h) => { x.fillStyle = '#05070f'; x.fillRect(0, 0, w, h); x.fillStyle = '#eef8ff'; x.font = '600 74px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 2; i++) { x.fillText('Fortune Smiles On You!', 512 + i * 1024, h / 2 + 4); x.save(); x.translate(i * 1024 + 20, h / 2); x.fillStyle = '#ffb03a'; x.beginPath(); for (let k = 0; k < 10; k++) { const R = k % 2 ? 13 : 32, a = -Math.PI / 2 + k * Math.PI / 5; x.lineTo(R * Math.cos(a), R * Math.sin(a)); } x.fill(); x.restore(); x.fillStyle = '#eef8ff'; } });
      tx.wrapS = THREE.RepeatWrapping; const dr = new THREE.CylinderGeometry(4.045 * U, 4.045 * U, 0.5 * U, 128, 1, true); dr.translate(0, Y + H - 0.36 * U, CZ);
      screen(THREE, T, dr, 'c=texture2D(uW,vec2(fract(vUv.x*2.+uT*.018),vUv.y)).rgb; vec2 g=fract(vec2(vUv.x*900.,vUv.y*22.))-.5; c*=1.-.25*smoothstep(.2,.5,max(abs(g.x),abs(g.y)));', { uW: { value: tx } });
      const mo = []; for (let i = 0; i < 70; i++) { const a = r() * TAU, q = 5 * Math.sqrt(r()); mo.push({ p: [Math.sin(a) * q, Y + 4.8 + r() * 1.2, CZ + Math.cos(a) * q], c: [1, 0.85, 0.5], s: [0.16 + 0.12 * r(), r() * TAU, 0.5 + r(), r()] }); }
      T.dots(mo, { move: 'float t=fract(aSeed.w+uT*.05*aSeed.z); p.y-=t*3.4; p.x+=sin(uT*.4+aSeed.y)*.3; a=sin(t*3.14)*pow(max(0.,sin(uT*aSeed.z*2.+aSeed.y)),6.);', look: T.STAR });
      T.glints(0.42, 1.2); return () => {};
    }
  });

  // ---------- LOTTE ----------
  W.add('lotte', {
    venue: true, files: ['big', 'ceil'], bounds: { r: 11.4, ceil: 4.7 * U },
    body: (S) => `${WALL(S, [-12.6, 3.88, 4.9])} gl_FragColor=vec4(c*uDim,1.); }`,
    floor: () => '',
    live(THREE, S, T) {
      const Y = S.floorY, r = T.rng(8), [NE, NA] = S.meta.domeSize; void NE; void NA;
      furnish(THREE, S, T, { lamp: 'float hot=smoothstep(.55,.95,c.r)*smoothstep(.02,.25,c.r-c.b); c*=1.+hot*.10*sin(uT*.9+length(vP.xz-vec2(0.,-15.1))*1.3);' });
      // The black aisle is a real mirror: the reflected ray goes on to the ceiling or a wall and is looked up in the same pictures.
      const A = 1.12 * U, z0 = 10.4 * U, z1 = -20.4 * U, y = Y + 0.013;
      T.add(quad(THREE, [[-A, y, z0], [A, y, z0], [A, y, z1], [-A, y, z1]]), T.mat({ transparent: true, side: THREE.DoubleSide, uniforms: { uFr: { value: S.tex.front }, uBk: { value: S.tex.back }, uCe: { value: S.tex.ceil } }, vertexShader: FLAT,
        fragmentShader: `uniform sampler2D uFr,uBk,uCe; uniform float uT,uDim,uFoot; varying vec2 vUv; varying vec3 vP; ${NOISE}
          vec3 room(vec3 p){ vec3 d=normalize(p-vec3(0.,${S.eyeY.toFixed(3)},0.)); float v=(asin(clamp(d.y,-1.,1.))*57.29578+22.)/112.,az=atan(d.x,-d.z)*57.29578; return abs(az)<60.?texture2D(uFr,vec2((az+60.)/120.,v)).rgb:texture2D(uBk,vec2((az<0.?az+300.:az-60.)/240.,v)).rgb; }
          void main(){ vec3 V=normalize(vP-cameraPosition); vec2 m=vec2(vP.x,-vP.z)/${U}; vec2 j=abs(vec2(m.x,mod(m.y+10.4+.6,1.2)-.6)); float ln=smoothstep(.010,.003,min(j.x,j.y)); vec2 tile=vec2(step(0.,m.x),floor((m.y+10.4)/1.2)); vec2 w=(vec2(h21(tile),h21(tile+9.))-.5)*.0030+(vec2(vn(m*5.),vn(m.yx*5.+4.))-.5)*.0009;
            vec3 Q=reflect(V,normalize(vec3(w.x,1.,w.y))); float tc=${(4.9 * U - 0.013).toFixed(3)}/max(Q.y,1e-3); float tx=((Q.x>0.?${(9.8 * U).toFixed(2)}:${(-9.2 * U).toFixed(2)})-vP.x)/(abs(Q.x)<1e-4?1e-4:Q.x),tz=((Q.z>0.?${(13 * U).toFixed(2)}:${(-24.4 * U).toFixed(2)})-vP.z)/(abs(Q.z)<1e-4?1e-4:Q.z); float t=min(tc,min(abs(tx),abs(tz))); vec3 h=vP+Q*t; vec3 rf; vec2 c2=vec2((h.x/${U}+9.)/18.,1.-(-h.z/${U}+13.)/36.);
            if(tc<=t+1e-4&&c2.x>.01&&c2.x<.99&&c2.y>.01&&c2.y<.99) rf=texture2D(uCe,c2).rgb; else rf=room(h);
            float f=.30+.55*pow(1.-clamp(-V.y,0.,1.),3.); vec3 c=vec3(.020,.017,.017)+rf*rf*(.35+.65*rf)*f*1.15; c=mix(c,vec3(.10,.09,.08),ln*.7); float e=smoothstep(.030,.022,abs(abs(m.x)-1.10)); c=mix(c,vec3(.62,.48,.24),e); float R=length(vP.xz); c*=1.-uFoot*.45*smoothstep(2.3,1.4,R); gl_FragColor=vec4(c*uDim,1.); }` }), -3);
      // the big screen behind the visitor: soft moving colour with the name
      const logo = T.canvas(1024, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#fff6e2'; x.font = 'italic 600 118px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Seven', 300, h / 2); x.fillText('Luck', 740, h / 2); x.fillStyle = '#ff7a2a'; x.beginPath(); for (let k = 0; k < 10; k++) { const R = k % 2 ? 24 : 58, a = -Math.PI / 2 + k * Math.PI / 5; x.lineTo(535 + R * Math.cos(a), h / 2 + R * Math.sin(a)); } x.fill(); });
      const zs = (13 - 0.505) * U, x0 = 2.3 * U, ya = Y + 2.68 * U, yb = Y + 4.24 * U;
      screen(THREE, T, quad(THREE, [[x0, ya, zs], [-x0, ya, zs], [-x0, yb, zs], [x0, yb, zs]]), 'vec2 q=vUv*vec2(2.9,1.); float a=fb(q*1.2+vec2(uT*.05,0.)),b=fb(q*1.7+vec2(4.,-uT*.06)); c=vec3(.30,.09,.34)+vec3(.70,.24,.42)*smoothstep(.32,.78,a)+vec3(.80,.52,.20)*smoothstep(.50,.85,b); for(int i=0;i<2;i++){ vec2 g=q*(2.6+float(i)*2.)+vec2(uT*.09,uT*(.05+.05*float(i))),id=floor(g),f=fract(g)-.5; float h=h21(id+float(i)*5.); c+=vec3(1.,.85,.6)*smoothstep(.10+.16*h,.05*h,length(f))*step(.5,h)*.35*(.6+.4*sin(uT*1.4+h*30.)); } vec4 l=texture2D(uL,vec2(vUv.x,(vUv.y-.5)*1.25*1.36+.5)); c=mix(c,l.rgb,l.a);', { uL: { value: logo } });
      const st = []; for (let i = 0; i < 60; i++) { const a = r() * TAU, q = 1.7 * Math.sqrt(r()) * U; st.push({ p: [Math.sin(a) * q, Y + 4.95 * U, -12.6 * U + Math.cos(a) * q], c: [1, 0.86, 0.52], s: [0.2 + 0.14 * r(), r() * TAU, 0.4 + 0.8 * r(), r()] }); }
      T.dots(st, { move: 'float t=fract(aSeed.w+uT*.045*aSeed.z); p.y-=t*t*4.2; p.x+=sin(uT*.35+aSeed.y)*.35*t; a=sin(t*3.14)*pow(max(0.,sin(uT*aSeed.z*2.2+aSeed.y)),5.);', look: T.STAR });
      T.glints(0.40, 1.1); return () => {};
    }
  });

  // ---------- COEX ----------
  W.add('coex', {
    venue: true, files: ['big'], bounds: { r: 11.3, ceil: 4.55 * U },
    // the blue light above the cut panels breathes slowly along the hall
    body: (S) => `${WALL(S)} float b=smoothstep(.12,.55,c.b-c.r); c+=vec3(.04,.14,.30)*b*(.5+.5*sin(uT*.7+vP.z*.35)); float m=smoothstep(.25,.6,c.r-c.g)*step(vP.y,3.9); c*=1.+m*.16*sin(uT*1.1+vP.x*.5+vP.z*.5); gl_FragColor=vec4(c*uDim,1.); }`,
    floor: () => '',
    live(THREE, S, T) {
      const Y = S.floorY, r = T.rng(9);
      furnish(THREE, S, T, { lamp: 'float hot=smoothstep(.75,1.,c.g); c*=1.-hot*.12*(.5+.5*sin(uT*2.2+vP.x*.8+vP.z*.6));' });
      reels(THREE, S, T);
      // stars over the hanging signs and gold in the glass case
      const g = [[-2.6, 10.2], [2.7, 14.6], [7.5, 2.45], [7.5, 14.5]].map(([x, y], i) => ({ p: [x * U, Y + 3.8 * U, -y * U + 0.1], c: [1, 0.72, 0.3], s: [1.5, i * 1.7, 0, 0] }));
      T.dots(g, { move: 'a=.35+.30*sin(uT*2.1+aSeed.y);' });
      const c = []; [[-2.35, 2.7, 0.16]].forEach(([x, y, w]) => { for (let i = 0; i < 26; i++) { const a = (r() - 0.5) * 1.1, b = (r() - 0.5) * 0.5; c.push({ p: [(x + a * Math.cos(w) - b * Math.sin(w)) * U, Y + (0.76 + 0.2 * r()) * U, -(y + a * Math.sin(w) + b * Math.cos(w)) * U], c: [1, 0.86, 0.45], s: [0.17 + 0.12 * r(), r() * TAU, 0.8 + r(), r()] }); } });
      T.dots(c, { move: 'a=pow(max(0.,sin(uT*aSeed.z*1.6+aSeed.y+dot(cameraPosition,vec3(.9,.4,.7)))),12.);', look: T.STAR });
      T.glints(0.42, 1.3); return () => {};
    }
  });
})();
