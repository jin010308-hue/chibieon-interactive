// Backgrounds earned by level (user request 2026-12-27): aquarium in a darker blue than SEA PALACE, plus three places of our own choice.
//   spring = a Korean garden pavilion in cherry blossom at sunset · aqua = DEEP BLUE, the hall of a giant aquarium
//   aurora = a village by a frozen lake with an ice palace        · moon = a moon base whose landing pad is a casino chip
// Levels are in level-plan.js (kind `world`). Pictures are made like those of secret-worlds.js, which also loads and draws them.
// The skies (sunset clouds, northern lights, Earth and stars) and everything that moves are drawn live here.
(function () {
  'use strict';
  const W = window.ChibionWorlds, { NOISE, CAUSTIC, CLEAR } = W.GLSL, TAU = Math.PI * 2, PI = Math.PI;
  const eye = (S) => `vec3(0.,${S.eyeY.toFixed(3)},0.)`;
  const at = (deg, r) => { const a = deg * PI / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; };
  const none = (THREE, n) => Array.from({ length: n }, () => new THREE.Matrix4());
  const seeds = (r, n) => Array.from({ length: n }, () => [r(), r(), r(), r()]);
  // a small coloured model: vertex colours, one light, a soft edge
  const toy = (T, L, amb = 0.5, rim = [0.5, 0.6, 0.8]) => T.mat({ vertexShader: 'attribute vec3 color; varying vec3 vC,vN,vP; void main(){ vC=color; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uDim; varying vec3 vC,vN,vP; void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vP),L=normalize(vec3(${L.join()})); float d=max(0.,dot(n,L)*.7+.3); vec3 c=vC*(${amb.toFixed(2)}+.62*d+.12*n.y)+vec3(1.)*pow(max(0.,dot(n,normalize(v+L))),40.)*.35; c+=vec3(${rim.join()})*pow(1.-max(0.,dot(n,v)),3.)*.35; gl_FragColor=vec4(min(c,vec3(1.6))*uDim,1.); }` });
  // wings that beat, on a wide circle; one copy per seed (x back, y side, z beat, w height)
  const flock = (THREE, T, list, { size, path, color, tip, beat = 5 }) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.62, 0.035, 0, 0.1, -0.035, 0, 0.1, 0, 0, -0.42, 0.07, 0, -0.36, -0.07, 0, -0.36, 0.05, 0, 0.14, 0.05, 0, -0.12, 0.42, 0, 0.12, 0.42, 0, -0.14, 0.86, 0, -0.10, -0.05, 0, 0.14, -0.05, 0, -0.12, -0.42, 0, 0.12, -0.42, 0, -0.14, -0.86, 0, -0.10], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 3, 4, 5, 6, 7, 8, 8, 7, 9, 8, 9, 10, 11, 13, 12, 13, 14, 12, 13, 15, 14]);
    T.inst(g, T.mat({ side: THREE.DoubleSide, vertexShader: `attribute vec4 aSeed; uniform float uT; varying float vL,vX; vec3 trk(float t){ ${path} } void main(){ vec3 c=trk(uT),f=normalize(trk(uT+.3)-c),s=normalize(cross(vec3(0.,1.,0.),f)); vec3 p=position; float q=sin(uT*${beat.toFixed(1)}+aSeed.z)*(.55+.45*sin(uT*.6+aSeed.z)); float x=abs(p.x); p.y+=x*q*.55+x*x*(.25-.35*q); p*=${size.toFixed(2)}; vec3 w=c-f*aSeed.x+s*aSeed.y+vec3(0.,aSeed.w,0.)+s*p.x+vec3(0.,p.y,0.)+f*p.z; vL=.88+.14*q; vX=max(x,position.z>.5?.9:0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uDim; varying float vL,vX; void main(){ gl_FragColor=vec4(mix(vec3(${color}),vec3(${tip}),smoothstep(.55,.8,vX))*vL*uDim,1.); }` }), none(THREE, list.length), list, 1);
  };

  // ---------- SPRING PALACE ----------
  const SUNSET = `
    vec3 sky(vec3 d){ float e=max(0.,d.y); vec3 c=mix(vec3(1.,.76,.58),vec3(.98,.64,.62),smoothstep(0.,.12,e)); c=mix(c,vec3(.80,.56,.74),smoothstep(.10,.32,e)); c=mix(c,vec3(.44,.46,.78),smoothstep(.28,.85,e));
      vec3 L=normalize(vec3(-.62,.30,-.44)); float s=max(0.,dot(d,L)); c+=vec3(.55,.30,.10)*pow(s,7.)*.8+vec3(1.,.72,.40)*pow(s,60.)*.6; c=mix(c,vec3(1.,.96,.84),smoothstep(.9988,.9993,s));
      vec2 p=d.xz/(d.y+.16); float n=fb(p*vec2(.9,1.5)+vec2(uT*.012,uT*.004)),k=smoothstep(.50,.74,n)*smoothstep(.0,.10,d.y); float lit=smoothstep(.0,.35,fb(p*vec2(.9,1.5)+vec2(uT*.012-.16,uT*.004+.06))-n+.18);
      return mix(c,mix(vec3(.74,.50,.66),vec3(1.,.82,.70),lit)+vec3(.25,.10,0.)*pow(s,5.),k*.85); }`;
  W.add('spring', {
    bounds: { r: 12.6, low: 0.9 }, tint: [0xffe2d8, 0xc9a08c, 0xffa46a],
    // the pond lies lower than the ground: its reflections waver and glitter
    body: (S) => `${NOISE}${SUNSET} void main(){ vec3 d=normalize(vP-cameraPosition); vec2 u=vec2(vUv.x,min(vUv.y,.999)); float pond=smoothstep(${(S.floorY - 0.2).toFixed(3)},${(S.floorY - 0.36).toFixed(3)},vP.y); u+=(vec2(vn(vP.xz*vec2(1.6,3.)+uT*.35),vn(vP.zx*vec2(3.,1.6)-uT*.3))-.5)*vec2(.0030,.0050)*pond;
      vec4 c=texture2D(uMap,u); c.a*=step(vUv.y,1.); vec3 g=c.rgb; float gl=vn(vP.xz*vec2(5.,9.)+vec2(uT*.7,-uT*.5))*vn(vP.xz*vec2(7.,4.)-uT*.6); g+=vec3(1.,.72,.45)*pond*smoothstep(.50,.72,gl)*.55; g*=1.-.10*smoothstep(.45,.75,fb(vP.xz*.07+uT*.04))*step(vP.y,1.)*(1.-pond);
      gl_FragColor=vec4(mix(sky(d),g,c.a)*uDim,1.); }`,
    floor: () => 'c*=1.-.10*smoothstep(.45,.75,fb(vP.xz*.07+uT*.04));',
    mid: 'vec3 V=normalize(cameraPosition-vP); c+=c*pow(max(0.,dot(normalize(vN),normalize(V+vec3(-.7,.4,-.35)))),30.)*.5;',
    live(THREE, S, T) {
      const r = T.rng(21), Y = S.floorY;
      // petals: always some on the wind, now and then a gust that carries a whole cloud of them
      const pg = new THREE.PlaneGeometry(0.075, 0.06, 2, 2); { const P = pg.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 7 * P.getX(i) ** 2 - 4 * P.getY(i) ** 2); }
      const n = 420;
      T.inst(pg, T.mat({ side: THREE.DoubleSide, vertexShader: `${CLEAR} attribute vec4 aSeed; uniform float uT; varying float vL,vK; void main(){ float sp=.030+.020*aSeed.y,t=fract(aSeed.x+uT*sp); float gust=smoothstep(.55,.95,sin(uT*.23)*.5+.5); vec3 o=vec3(mix(-13.,13.,fract(aSeed.w+t*.55)),mix(7.5,-.2,t),mix(-15.,11.,aSeed.z)); o.x+=sin(uT*.8+aSeed.y*20.)*.5+gust*sin(uT*.5+aSeed.z*9.)*1.6; o.z+=cos(uT*.6+aSeed.x*20.)*.6; o.y+=gust*sin(uT*1.3+aSeed.w*12.)*.7; o.y=max(o.y,${(Y + 0.05).toFixed(2)});
        float a=uT*(1.2+aSeed.y*2.)+aSeed.z*20.,b=uT*1.6+aSeed.x*30.; mat3 A=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)),B=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)); vec3 q=A*B*position*(.8+.9*aSeed.w)*smoothstep(0.,.04,t)*smoothstep(1.,.95,t)*clearK(o,.0); vL=.80+.25*abs((A*B*vec3(0.,0.,1.)).x); vK=aSeed.y; gl_Position=projectionMatrix*viewMatrix*vec4(o+q,1.); }`, fragmentShader: 'uniform float uDim; varying float vL,vK; void main(){ gl_FragColor=vec4(mix(vec3(1.,.72,.80),vec3(1.,.90,.92),vK)*vL*uDim,1.); }' }), none(THREE, n), seeds(r, n), 1);
      // paper lanterns set free over the pond
      const lg = new THREE.CylinderGeometry(0.17, 0.12, 0.34, 10, 4, true), ln = seeds(r, 30);
      T.inst(lg, T.mat({ side: THREE.DoubleSide, vertexShader: 'attribute vec4 aSeed; uniform float uT; varying float vV,vF; void main(){ float t=fract(aSeed.x+uT*.0075); float a=mix(-1.25,1.25,aSeed.y),R=mix(13.,20.,aSeed.z); vec3 o=vec3(sin(a)*R+sin(uT*.17+aSeed.w*9.)*1.1+t*3.,mix(-.2,15.,t),-cos(a)*R+cos(uT*.13+aSeed.w*7.)); float w=sin(uT*.6+aSeed.w*20.)*.12; vec3 p=position*(1.+.5*aSeed.w)*smoothstep(0.,.03,t)*smoothstep(1.,.9,t); p.x+=p.y*w; vV=position.y/.34+.5; vF=.9+.1*sin(uT*6.+aSeed.x*40.); gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.); }', fragmentShader: 'uniform float uDim; varying float vV,vF; void main(){ gl_FragColor=vec4(mix(vec3(1.,.93,.62),vec3(1.,.50,.22),smoothstep(0.,1.,vV))*vF*uDim,1.); }' }), none(THREE, 30), ln, 1);
      T.dots(ln.map((s) => ({ p: [0, 0, 0], c: [1, 0.55, 0.2], s })), { move: 'float t=fract(aSeed.x+uT*.0075),q=mix(-1.25,1.25,aSeed.y),R=mix(13.,20.,aSeed.z); p=vec3(sin(q)*R+sin(uT*.17+aSeed.w*9.)*1.1+t*3.,mix(-.2,15.,t),-cos(q)*R+cos(uT*.13+aSeed.w*7.)); z=1.5+aSeed.w; a=.30*smoothstep(0.,.03,t)*smoothstep(1.,.9,t);' });
      // carp in the pond, seen from above
      const kb = new THREE.SphereGeometry(1, 12, 8); kb.scale(0.13, 0.05, 0.36); const kt = new THREE.PlaneGeometry(0.26, 0.24); kt.rotateX(-PI / 2); kt.translate(0, 0, -0.45);
      const kg = T.merge([[kb, null, [1, 1, 1]], [kt, null, [0.9, 0.9, 0.9]]]), kn = 22, ks = []; for (let i = 0; i < kn; i++) ks.push([(i % 2 ? 1 : -1) * (2.6 + 5.2 * r()), -(11.6 + 5 * r()), r() * TAU, r()]);
      T.inst(kg, T.mat({ side: THREE.DoubleSide, vertexShader: `attribute vec4 aSeed; attribute vec3 color; uniform float uT; varying vec3 vP; varying float vK,vC; void main(){ float t=uT*(.22+.16*aSeed.w)+aSeed.z; vec2 o=aSeed.xy+vec2(cos(t)*1.1+sin(t*.37)*.4,sin(t)*.8),f=normalize(vec2(-sin(t)*1.1+cos(t*.37)*.15,cos(t)*.8)); vec3 p=position*(.75+.6*aSeed.w); p.x+=sin(p.z*7.-uT*5.+aSeed.z)*.06*(.4-p.z); vP=position; vK=aSeed.w; vC=color.r; gl_Position=projectionMatrix*viewMatrix*vec4(o.x+f.x*p.z+f.y*p.x,${(Y - 0.33).toFixed(3)}+p.y,o.y+f.y*p.z-f.x*p.x,1.); }`, fragmentShader: `uniform float uDim; varying vec3 vP; varying float vK,vC; ${NOISE} void main(){ float s=smoothstep(.50,.58,vn(vP.xz*vec2(7.,6.)+vK*30.)); vec3 a=vK<.7?vec3(1.,.95,.88):vec3(1.,.74,.30),b=vK<.35?vec3(.95,.33,.12):vK<.7?vec3(.92,.22,.10):vec3(1.,.80,.36); gl_FragColor=vec4(mix(a,b,s)*vC*.86*uDim,1.); }` }), none(THREE, kn), ks, 1);
      // cranes cross the evening sky
      flock(THREE, T, [0, 1, 2, 3, 4, 5, 6].map((i) => [Math.abs(i - 3) * 1.5, (i - 3) * 1.35, i * 0.8, (i % 2) * 0.35]), { size: 1.25, beat: 2.6, path: 'float a=t*.045-.5; return vec3(sin(a)*19.,8.2+.7*sin(t*.12),-cos(a)*19.);', color: '1.,.96,.93', tip: '.22,.18,.26' });
      const ff = []; for (let i = 0; i < 110; i++) { const a = r() * TAU, q = 3.6 + r() * 9; ff.push({ p: [Math.sin(a) * q, Y + 0.3 + r() * 2.6, -Math.cos(a) * q], c: [1, 0.82, 0.42], s: [0.07 + 0.06 * r(), r() * TAU, 0.4 + r(), r()] }); }
      T.dots(ff, { move: 'p+=vec3(sin(uT*.21*aSeed.z+aSeed.y)*.9,sin(uT*.33+aSeed.y*3.)*.35,cos(uT*.18+aSeed.y)*.9); a=.55*pow(.5+.5*sin(uT*aSeed.z*1.3+aSeed.y),2.);' });
      T.glints(0.5, 0.8); return () => {};
    }
  });

  // ---------- DEEP BLUE ----------
  const DEEP = 'vec3 deep(float s){ float q=clamp(s*1.25+.22,0.,1.); return vec3(.012,.055,.20)+vec3(.02,.33,.52)*pow(q,1.3)+vec3(.12,.30,.22)*pow(q,5.); }';
  // what the polished floor mirrors: the hall, and through its window the water
  const MIRROR = (S) => `
    vec3 mirror(vec3 P,vec3 N){ vec3 V=normalize(P-cameraPosition),Q=reflect(V,N); float b=dot(P.xz,Q.xz),qa=dot(Q.xz,Q.xz)+1e-4,t=(-b+sqrt(max(0.,b*b-qa*(dot(P.xz,P.xz)-201.))))/qa; t=min(t,(9.9-P.y)/max(.02,Q.y)); vec3 d=normalize(P+Q*t-${eye(S)}),w=normalize(P+Q*(t+9.)-${eye(S)});
      float el=(asin(d.y)*57.29578+22.)/72.,az=atan(d.x,-d.z)*57.29578; vec4 h=abs(az)<60.?texture2D(u_front,vec2((az+60.)/120.,min(el,.99))):texture2D(u_back,vec2((az<0.?az+300.:az-60.)/240.,min(el,.99)));
      vec3 k=texture2D(u_tank,vec2(clamp(atan(w.x,-w.z)*57.29578/180.+.5,.001,.999),clamp((asin(w.y)*57.29578+22.)/72.,.001,.99))).rgb; return mix(k,h.rgb,h.a); }
    vec3 polish(vec3 c,vec3 P){ vec2 w=(vec2(vn(P.xz*7.+3.),vn(P.zx*7.))-.5)*.012; vec3 V=normalize(cameraPosition-P); float f=.10+.62*pow(1.-clamp(V.y,0.,1.),2.6); vec3 r=mirror(P,normalize(vec3(w.x,1.,w.y))); c=mix(c,max(c*.45,r),f); c+=r*r*.14; float win=smoothstep(12.,-11.,P.z); return c+vec3(.03,.17,.34)*caus(P.xz*.30,uT*.35)*win*.55; }`;
  W.add('aqua', {
    bounds: { r: 12.4, ceil: 9.4 }, tint: [0xb9dcff, 0x2f5f9e, 0x5fb4ff], files: ['tank'], animals: true, see: true, head: MIRROR,
    body: (S) => `${NOISE}${CAUSTIC}${MIRROR(S)} void main(){ vec4 c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))); if(vUv.y>1.) c=vec4(mix(c.rgb,vec3(.03,.07,.14),smoothstep(1.,1.12,vUv.y)),1.); if(c.a<.02) discard; if(vP.y<${(S.floorY + 0.02).toFixed(3)}) c.rgb=polish(c.rgb,vP); else c.rgb*=1.+(caus(vP.xz*.22+vP.y*.18,uT*.3)-.2)*.22; gl_FragColor=vec4(c.rgb*uDim,c.a); }`,
    beyond: () => `${NOISE}${CAUSTIC}${DEEP} void main(){ vec3 d=normalize(vP-cameraPosition),c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))).rgb; float r=length(vP.xz); c*=1.+(caus(vP.xz*.34+vP.y*.2,uT*.45)-.18)*.75*exp(-max(0.,r-15.)*.05)*smoothstep(9.,2.,vP.y); float a=atan(d.x,-d.z),up=smoothstep(-.02,.40,d.y);
      float ray=vn(vec2(a*9.+d.y*2.4,uT*.12))*.6+vn(vec2(a*23.+d.y*5.,uT*.19+5.))*.4; c+=vec3(.05,.24,.38)*up*pow(ray,2.2)*1.5; c+=vec3(.20,.45,.50)*smoothstep(.30,.62,d.y)*caus(d.xz/max(.2,d.y)*.7,uT*.3)*.5; gl_FragColor=vec4(c*uDim,1.); }`,
    floor: () => 'c=polish(c,vP);',
    mid: 'c*=1.+(caus(vP.xz*.35+vP.y*.3,uT*.4)-.2)*.45*clamp(vN.y*.7+.5,0.,1.); vec3 V=normalize(cameraPosition-vP); c+=vec3(.25,.55,.9)*pow(max(0.,dot(normalize(vN),normalize(V+vec3(0.,.3,-1.)))),30.)*.35;',
    live(THREE, S, T) {
      const r = T.rng(15), A = S.animals, V3 = THREE.Vector3;
      const beast = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A.arr(n + 'P'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(A.arr(n + 'N'), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(A.arr(n + 'C'), 4, true)); g.setIndex(new THREE.BufferAttribute(A.arr(n + 'I'), 1)); return g; };
      // light from above and from the hall; the farther from the glass, the bluer
      const LIT = `${DEEP}${CAUSTIC} vec3 sea(vec3 c,vec3 n,vec3 p){ c*=vec3(.62,.86,1.)*(.50+.62*max(0.,n.y*.65+.35))+vec3(.10,.14,.18)*max(0.,n.z); c*=1.+(caus(p.xz*.5,uT*.45)-.15)*1.1*max(0.,n.y); float k=1.-exp(-max(0.,length(p.xz)-14.5)*.055); return mix(c,deep(normalize(p-cameraPosition).y),k); }`;
      const SKIN = `vec3 n=normalize(vN),v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; vec3 c=sea(COL,n,vP)+vec3(.35,.65,.85)*pow(max(0.,dot(n,normalize(v+vec3(0.,1.,0.)))),22.)*.35; gl_FragColor=vec4(c*uDim,1.);`;
      const tone = (c) => ({ value: new THREE.Color(...c) });
      const shoal = (kind, num, col, size, path, spread) => {
        const sd = []; for (let i = 0; i < num; i++) { const a = r() * TAU, q = Math.pow(r(), 0.6); sd.push([Math.cos(a) * q * spread, (r() - 0.5) * spread * 0.8, Math.sin(a) * q * spread * 1.6, r()]); }
        T.inst(beast(kind), T.mat({ side: THREE.DoubleSide, uniforms: { uC: tone(col[0]), uD: tone(col[1]) }, vertexShader: `attribute vec4 aSeed,color; uniform float uT; uniform vec3 uC,uD; varying vec3 vC,vN,vP; vec3 trk(float t){ ${path} } void main(){ float t=uT*.9; vec3 c=trk(t-aSeed.z*.18); vec3 f=normalize(trk(t-aSeed.z*.18+.25)-c); vec3 s=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,s); vec3 o=c+s*(aSeed.x+sin(uT*.8+aSeed.w*20.)*.25)+u*(aSeed.y+cos(uT*.7+aSeed.w*30.)*.2); vec3 p=position*${size.toFixed(2)}*(.75+.5*aSeed.w); p.x+=sin(p.z*5./${size.toFixed(2)}+uT*9.+aSeed.w*40.)*.05*(1.-p.z)*${size.toFixed(2)}; vP=o+s*p.x+u*p.y+f*p.z; vN=normalize(s*normal.x+u*normal.y+f*normal.z); vC=color.rgb*mix(uC,uD,smoothstep(-.05,.12,position.y)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
          fragmentShader: `uniform float uT,uDim; varying vec3 vC,vN,vP; ${LIT} void main(){ ${SKIN.replace('COL', 'vC')} }` }), none(THREE, num), sd, 1);
      };
      shoal('tang', 46, [[1, 0.90, 0.25], [1, 0.78, 0.08]], 0.62, 'float a=sin(t*.075)*1.15; return vec3(sin(a)*17.2,2.3+.8*sin(t*.21),-cos(a)*17.2);', 1.7);
      shoal('tang', 40, [[0.45, 0.70, 1], [0.12, 0.32, 0.98]], 0.55, 'float a=sin(t*.062+2.2)*1.2; return vec3(sin(a)*18.6,4.1+.9*sin(t*.17+1.),-cos(a)*18.6);', 1.8);
      shoal('tang', 26, [[1, 0.62, 0.42], [1, 0.36, 0.20]], 0.44, 'float a=sin(t*.09+4.)*.9-.2; return vec3(sin(a)*16.4,1.3+.4*sin(t*.3),-cos(a)*16.4);', 1.1);
      // sardines: a turning ball of silver that opens and closes
      const sn = 760, sd = []; for (let i = 0; i < sn; i++) sd.push([r() * TAU, (r() + r() + r()) / 1.5 - 1, Math.sqrt(0.18 + 0.82 * r()), r()]);
      T.inst(beast('fish'), T.mat({ side: THREE.DoubleSide, vertexShader: `attribute vec4 aSeed,color; uniform float uT; varying vec3 vC,vN,vP; void main(){ float br=1.+.28*sin(uT*.23)+.16*sin(uT*.61+aSeed.y*2.); float h=aSeed.y*2.1*br,R=(.6+1.75*sqrt(max(0.,1.-aSeed.y*aSeed.y)))*aSeed.z*br; float a=aSeed.x+uT*(1.05-.22*aSeed.z)+h*.35; vec3 ctr=vec3(sin(uT*.055)*7.5,5.1+.8*sin(uT*.11),-20.5-1.6*cos(uT*.047)); vec3 o=ctr+vec3(cos(a)*R,h+.25*sin(a*2.+uT*.5),sin(a)*R); vec3 f=normalize(vec3(-sin(a),.12*cos(a*2.+uT*.5),cos(a))),s=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,s); vec3 p=position*(.44+.14*aSeed.w); p.x+=sin(position.z*6.+uT*13.+aSeed.w*40.)*.018; vP=o+s*p.x+u*p.y+f*p.z; vN=normalize(s*normal.x+u*normal.y+f*normal.z); vC=color.rgb; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
        fragmentShader: `uniform float uT,uDim; varying vec3 vC,vN,vP; ${LIT} void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n; vec3 c=sea(vC,n,vP)+vec3(.75,.92,1.)*pow(max(0.,dot(n,normalize(v+vec3(.2,.7,.3)))),9.)*.55; gl_FragColor=vec4(c*uDim,1.); }` }), none(THREE, sn), sd, 1);
      const swim = (wag, col = 'vC') => T.mat({ side: THREE.DoubleSide, uniforms: { uP: { value: r() * 9 } }, vertexShader: `attribute vec4 color; uniform float uT,uP; varying vec3 vC,vN,vP,vQ; void main(){ vec3 p=position; vQ=position; ${wag} vC=color.rgb; vN=normalize(mat3(modelMatrix)*normal.xyz); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `uniform float uT,uDim; varying vec3 vC,vN,vP,vQ; ${NOISE}${LIT} void main(){ ${SKIN.replace('COL', col)} }` });
      const beasts = [], put = (n, s, m, trk, lean = 0) => { const o = T.add(beast(n), m, 1); o.scale.setScalar(s); beasts.push([o, trk, lean]); }; // lean: banks so that the back shows from the hall
      const SIDE = (w, a) => `float k=clamp(.55-p.z,0.,2.); p.x+=sin(uT*${w}+uP+p.z*2.2)*${a}*k*k;`, UPDN = 'float k=clamp(.45-p.z,0.,1.8); p.y+=sin(uT*3.2+uP+p.z*1.6)*.075*k*k;', WING = 'float q=abs(p.x); p.y+=sin(uT*1.2+uP-q*1.5)*.30*q*q;', FLIP = 'float q=smoothstep(.3,1.,abs(p.x)); p.y+=sin(uT*1.6+uP-abs(p.x)*1.4)*.34*q; p.z+=cos(uT*1.6+uP)*.12*q;';
      // rows of pale spots between pale stripes: the whale shark's own pattern
      const SPOT = '(vC*mix(1.,1.,0.)+vec3(.62,.66,.62)*step(.0,vQ.y+.03)*(1.-step(.95,vQ.z))*max(smoothstep(.36,.22,length(fract(vec2(vQ.z*15.+floor(vQ.x*18.)*.5,vQ.x*18.))-.5)+.12*(h21(floor(vec2(vQ.z*15.+floor(vQ.x*18.)*.5,vQ.x*18.)))-.2)),.45*smoothstep(.10,.04,abs(fract(vQ.z*7.5)-.5))*step(vQ.z,.55)))';
      const loop = (cx, cz, ax, az, y, dy, w, ph, wy = 0.21) => (t) => { const a = t * w + ph; return [cx + Math.sin(a) * ax, y + dy * Math.sin(t * wy + ph * 2), cz - Math.cos(a) * az]; };
      put('whale', 6.0, swim(SIDE('1.35', '.055'), SPOT), loop(0, -22.4, 15, 3.6, 6.2, 0.9, 0.085, 2.6, 0.13));
      put('manta', 2.7, swim(WING), loop(3, -21.5, 12, 4.2, 6.9, 0.9, -0.11, 0.6), 0.022); put('manta', 2.0, swim(WING), loop(-4, -23, 13, 5, 3.6, 0.8, 0.10, 4.4), 0.022);
      put('hammer', 2.5, swim(SIDE('3.1', '.075')), loop(-2, -24, 16, 6, 4.4, 1, -0.13, 2.2)); put('hammer', 2.1, swim(SIDE('3.4', '.075')), loop(2, -26, 17, 6, 7.2, 0.8, 0.12, 5.2));
      put('beluga', 1.9, swim(UPDN), loop(1, -19.6, 9.5, 2.9, 3.2, 1.3, 0.15, 3.3, 0.33)); put('beluga', 1.45, swim(UPDN), loop(1, -19.6, 9.7, 3.0, 3.0, 1.3, 0.15, 3.05, 0.33));
      put('mola', 1.75, swim('float k=smoothstep(.25,.8,abs(p.y)); p.x+=sin(uT*1.6+uP)*.22*k;'), loop(-7, -20.4, 5, 1.8, 5.0, 0.7, -0.07, 1.0, 0.17));
      put('turtle', 1.35, swim(FLIP), loop(-2, -19, 11, 2.4, 2.6, 1.0, -0.10, 5.6), 0.05); put('turtle', 1.0, swim(FLIP), loop(4, -18.6, 8, 1.9, 4.8, 0.9, 0.09, 1.9), 0.05);
      // jellyfish: a drifting group in the big tank, and small ones in the four lit columns behind the visitor (aSeed.w >= 2: column number)
      const js = []; for (let i = 0; i < 12; i++) { const [x, z] = at(-62 + i * 11.5 + r() * 5, 16.6 + r() * 5); js.push([x, 3 + r() * 4.5, z, r()]); }
      [-22, 22, -64, 64].forEach((d, c) => { for (let i = 0; i < 5; i++) { const [x, z] = at(180 + d + (r() - 0.5) * 4.6, 13.35); js.push([x, i / 5, z, 2 + c + r() * 0.9]); } });
      const JM = 'attribute vec4 aSeed; uniform float uT; varying vec3 vN,vP; varying float vK,vL; void main(){ float t=uT*1.4+aSeed.w*30.,b=sin(t),col=step(1.5,aSeed.w); vec3 o=aSeed.xyz+vec3(sin(uT*.12+aSeed.w*9.)*.9,sin(uT*.21+aSeed.w*20.)*.8+b*.06,cos(uT*.1+aSeed.w*7.)*.7); float lf=fract(aSeed.y+uT*.012+.3*fract(aSeed.w)); if(col>.5) o=vec3(aSeed.x,1.6+5.2*lf+b*.04,aSeed.z); float sz=mix(.9+.9*aSeed.w,.36+.22*fract(aSeed.w*7.),col)*mix(1.,smoothstep(0.,.06,lf)*smoothstep(1.,.94,lf),col);';
      const hue = 'float q=floor(vK); vec3 c=vK<1.5?mix(vec3(1.,.66,.88),vec3(.62,.86,1.),step(.5,vK)):q<2.5?vec3(.70,.88,1.):q<3.5?vec3(.86,.74,1.):q<4.5?vec3(.70,1.,.95):vec3(1.,.78,.92);';
      T.inst(new THREE.SphereGeometry(0.36, 22, 12, 0, TAU, 0, PI * 0.56), T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `${JM} vec3 p=position; float e=1.-smoothstep(-.05,.36,p.y); p.xz*=1.+(.20*b-.04)*e; p.y*=1.-.14*b; p.xz*=1.+.035*sin(atan(p.x,p.z)*12.)*e; p*=sz; vN=normal; vK=aSeed.w; vL=position.y; vP=o+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: `uniform float uT,uDim; varying vec3 vN,vP; varying float vK,vL; void main(){ vec3 v=normalize(cameraPosition-vP); float f=pow(1.-abs(dot(normalize(vN),v)),1.6); ${hue} float s=.5+.5*sin(atan(vN.x,vN.z)*16.); gl_FragColor=vec4((c*(.55+.7*f)+.25*f)*uDim,.22+.60*f+.10*s*smoothstep(.3,-.05,vL)); }` }), none(THREE, js.length), js, 7);
      const tg = []; for (let k = 0; k < 9; k++) { const g = new THREE.PlaneGeometry(0.035 + 0.05 * (k % 3 === 0), 1.5, 1, 14), P = g.attributes.position, a = k * 2.4, q = k % 3 ? 0.27 : 0.08; for (let i = 0; i < P.count; i++) P.setXYZ(i, Math.cos(a) * q + P.getX(i), P.getY(i) - 0.75, Math.sin(a) * q); tg.push([g, null, [1, 1, 1]]); }
      T.inst(T.merge(tg), T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `${JM} vec3 p=position; float d=-p.y; p.x+=sin(d*4.-t*1.1+p.z*9.)*.13*d; p.z+=cos(d*3.4-t+p.x*7.)*.13*d; p.xz*=1.+.18*b*(1.-d*.5); p*=sz; vN=normal; vK=aSeed.w; vL=d; vP=o+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: `uniform float uDim; varying float vK,vL; void main(){ ${hue} gl_FragColor=vec4(c*uDim,.5*(1.-vL/1.5)); }` }), none(THREE, js.length), js, 7);
      // light from the surface, bubbles from the sand and in the columns, plankton
      const sh = []; for (let i = 0; i < 9; i++) { const [x, z] = at(-64 + i * 16, 18 + (i * 5 % 7)); sh.push({ a: [x + 2.6, 13, z - 1.4], b: [x - 0.8, -0.6, z + 0.6], w0: 0.6, w1: 1.9 + (i % 3) * 0.6 }); }
      T.shafts(sh, [0.28, 0.66, 1.0], 0.30);
      const B = []; for (let i = 0; i < 150; i++) { const k = i % 8, [x, z] = k < 4 ? at(-48 + k * 31, 15.6 + k % 2 * 1.6) : at(180 + [-22, 22, -64, 64][k - 4] + (r() - 0.5) * 4.6, 13.35), small = k < 4 ? 1 : 0.45; B.push({ p: [x + (r() - 0.5) * 0.3, k < 4 ? S.floorY - 0.4 : 1, z + (r() - 0.5) * 0.3], c: [k < 4 ? 9 : 6, 1, 1], s: [(0.04 + 0.13 * r() * r()) * small, r(), 0.05 + 0.05 * r(), r()] }); }
      T.dots(B, { blend: THREE.NormalBlending, move: 'float t=fract(aSeed.y+uT*aSeed.z),nar=step(color.r,7.); p.y+=t*color.r; p.x+=sin(t*22.+aSeed.w*20.)*(.08+.25*t)*(1.-nar*.8); p.z+=cos(t*19.+aSeed.w*30.)*(.08+.25*t)*(1.-nar*.8); z*=.7+.6*t; a=smoothstep(0.,.03,t)*smoothstep(1.,.9,t)*.9;', look: 'float r=length(q); a=smoothstep(1.,.86,r)*(.14+.75*smoothstep(.62,.95,r)); a=max(a,smoothstep(.26,.08,length(q-vec2(-.38,.42)))); c=mix(vec3(.45,.78,1.),vec3(1.),smoothstep(.3,.1,length(q-vec2(-.38,.42))));' });
      const pl = []; for (let i = 0; i < 170; i++) { const [x, z] = at((r() - 0.5) * 150, 15 + r() * 10); pl.push({ p: [x, r() * 8, z], c: [0.6, 0.9, 1], s: [0.05 + 0.05 * r(), r() * TAU, 0.3 + r(), r()] }); }
      T.dots(pl, { move: 'p+=vec3(sin(uT*.1*aSeed.z+aSeed.y)*1.2,sin(uT*.13+aSeed.y*2.)*.8,cos(uT*.09+aSeed.y)*.5); a=.38+.2*sin(uT*aSeed.z+aSeed.y);' });
      // the glass itself: soft streaks of the hall lights and the joints between the panes
      const gg = new THREE.CylinderGeometry(14.16, 14.16, 8.1, 72, 1, true, PI - 78 * PI / 180, 156 * PI / 180); gg.translate(0, S.floorY + 4.66, 0);
      T.add(gg, T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vQ; varying vec3 vP; void main(){ vQ=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uDim,uT; varying vec2 vQ; varying vec3 vP; ${NOISE} void main(){ vec3 v=normalize(cameraPosition-vP),n=normalize(vec3(vP.x,0.,vP.z)); float f=pow(1.-abs(dot(v,n)),2.5); float seam=smoothstep(.0011,.0004,abs(fract(vQ.x*6.)-.5)/6.); float st=smoothstep(.62,.9,vn(vec2(vQ.x*13.+vQ.y*2.2+cameraPosition.x*.12,2.)))*smoothstep(.05,.9,vQ.y); gl_FragColor=vec4((vec3(.16,.34,.55)*(f*.5+st*.22)+vec3(.25,.55,.8)*seam*.5)*uDim,1.); }` }), 8);
      T.glints(0.5, 1.0);
      const v = new V3(); return (t) => beasts.forEach(([o, trk, lean]) => { const p = trk(t), q = trk(t + 0.5); o.position.set(...p); o.up.set(-p[0] * lean, 1, -p[2] * lean).normalize(); o.lookAt(v.set(...q)); });
    }
  });

  // ---------- AURORA VILLAGE ----------
  const NIGHT = `
    vec3 stars(vec3 d,float den){ vec3 c=vec3(0.); for(int k=0;k<2;k++){ float s=k==0?46.:92.; vec2 g=vec2(atan(d.x,-d.z)*s*max(.25,sqrt(1.-d.y*d.y))*.9,asin(clamp(d.y,-1.,1.))*s),i=floor(g),f=fract(g)-.5; float h=h21(i+float(k)*31.); vec2 o=(vec2(h21(i+7.),h21(i+13.))-.5)*.7; float r=length(f-o),m=step(1.-den,h); c+=m*mix(vec3(.75,.85,1.),vec3(1.,.88,.72),h21(i+3.))*smoothstep(k==0?.16:.20,.0,r)*(.55+.45*sin(uT*(1.+3.*h21(i+5.))+h*90.))*(k==0?1.15:.7); } return c; }`;
  const LIGHTS = `
    #ifndef PI
    #define PI 3.14159265
    #endif
    vec3 northern(vec3 d){ float a0=atan(d.x,-d.z),e=asin(clamp(d.y,-1.,1.)); vec3 c=vec3(0.); for(int k=0;k<3;k++){ float K=float(k),a=mod(a0+PI+2.0944*K,6.28318)-PI,w=a*(1.1+.35*K)+K*2.1,mid=k==0?exp(-a*a*1.3):0.; float base=.115-.075*mid+.105*K+.055*sin(w*2.1+uT*.075+K)+.040*sin(w*4.7-uT*.11+K*3.)+.05*(vn(vec2(w*2.3+K*9.,uT*.06))-.5);
        float h=e-base,ray=vn(vec2(w*30.+sin(w*7.+uT*.3)*1.6,uT*.32+K*5.))*.62+vn(vec2(w*76.,uT*.55+K))*.38; float on=max(smoothstep(.18,.62,vn(vec2(w*1.5+uT*.045,K*4.+uT*.03))),mid*.85)*smoothstep(3.14159,2.5,abs(a)); /* every curtain ends before its own seam, and one always hangs behind the castle */ float up=.17+.11*ray; float I=smoothstep(-.012,.014,h)*exp(-max(0.,h)/up)*(.30+1.05*ray)*on; float q=clamp(h/.26,0.,1.); c+=mix(mix(vec3(.10,1.,.52),vec3(.08,.72,.86),smoothstep(.05,.45,q)),vec3(.66,.20,.92),smoothstep(.35,.95,q))*I*(1.-.20*K); } return c*.92; }`;
  W.add('aurora', {
    bounds: { r: 12.6, low: 1.55 }, tint: [0xd6e6ff, 0x7fb6c8, 0x6df0c4], head: () => `${NIGHT}${LIGHTS}`,
    body: () => `${NOISE}${NIGHT}${LIGHTS} void main(){ vec3 d=normalize(vP-cameraPosition); vec4 c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))); c.a*=step(vUv.y,1.); float e=max(0.,d.y); vec3 k=mix(vec3(.05,.17,.27),vec3(.018,.045,.14),smoothstep(0.,.35,e)); k=mix(k,vec3(.02,.03,.09),smoothstep(.35,.9,e)); vec3 l=northern(d); k+=stars(d,.07)*(1.-min(.8,l.g))+l;
      vec3 g=c.rgb; float br=.5+.5*sin(uT*.13); g+=g*vec3(.02,.16,.11)*br*smoothstep(.25,.75,fb(vP.xz*.05+uT*.03)); gl_FragColor=vec4(mix(k,g,c.a)*uDim,1.); }`,
    // the ice mirrors the northern lights
    floor: () => 'vec3 V=normalize(vP-cameraPosition); vec2 w=(vec2(vn(vP.xz*5.),vn(vP.zx*5.))-.5)*.05; vec3 Q=reflect(V,normalize(vec3(w.x,1.,w.y))); float f=(.16+.62*pow(1.-clamp(-V.y,0.,1.),2.4))*vK*smoothstep(1.05,.55,dot(c,vec3(.333))); c+=(northern(normalize(Q+vec3(0.,.02,0.)))*.75+vec3(.01,.03,.07))*f;',
    mid: 'vec3 V=normalize(cameraPosition-vP); c+=vec3(.30,.75,.65)*pow(1.-max(0.,dot(normalize(vN),V)),3.)*.16;',
    live(THREE, S, T) {
      const r = T.rng(22), Y = S.floorY;
      // snow: big slow flakes near, fine ones far
      const sn = []; for (let i = 0; i < 760; i++) { const q = 2.4 + 17 * Math.sqrt(r()), a = r() * TAU; sn.push({ p: [Math.sin(a) * q, 0, -Math.cos(a) * q], c: [1, 1, 1], s: [0.035 + 0.05 * r(), r(), 0.028 + 0.03 * r(), r()] }); }
      T.dots(sn, { blend: THREE.NormalBlending, move: `float t=fract(aSeed.y+uT*aSeed.z); p.y=mix(11.,${(Y).toFixed(2)},t); p.x+=sin(uT*.5+aSeed.w*30.)*.45+sin(uT*.13)*1.2*(1.-t); p.z+=cos(uT*.42+aSeed.w*40.)*.45; a=smoothstep(0.,.05,t)*smoothstep(1.,.96,t)*.85;`, look: 'float r=length(q); a=smoothstep(1.,.15,r); c=vec3(.93,.97,1.);' });
      // shooting stars
      const sg = new THREE.PlaneGeometry(1, 1), st = [[0, 0.1, r(), 0.2], [1, 0.45, r(), 0.7], [2, 0.8, r(), 0.4]];
      T.inst(sg, T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aSeed; uniform float uT; varying vec2 vQ; varying float vA; void main(){ float n=uT*.085+aSeed.y,i=floor(n),f=fract(n)*9.; float h=fract(sin(i*12.9+aSeed.x*78.2)*43758.5); float a=(h-.5)*2.6; vec3 o=vec3(sin(a)*25.,15.+4.*fract(h*7.),-cos(a)*25.),v=normalize(vec3(cos(a)*(h>.5?1.:-1.),-.42,sin(a)*(h>.5?1.:-1.))); o+=v*f*9.; vec3 s=normalize(cross(v,o-cameraPosition)); vQ=uv; vA=step(f,1.)*sin(3.1416*min(1.,f)); gl_Position=projectionMatrix*viewMatrix*vec4(o+v*position.x*4.2+s*position.y*.10,1.); }', fragmentShader: 'uniform float uDim; varying vec2 vQ; varying float vA; void main(){ gl_FragColor=vec4(vec3(.85,.95,1.)*vA*uDim*pow(vQ.x,3.)*(1.-abs(vQ.y*2.-1.)),1.); }' }), none(THREE, 3), st, 3);
      // smoke from the chimneys and the fire on the shore
      const fx = -3.9, fz = 6.4, fy = T.height(fx, fz), SM = []; [[-13, 3.9, -16.2], [13.6, 3.9, -15.8], [-18.4, 4, -5.4], [18.4, 4, -4]].forEach((p, k) => { for (let i = 0; i < 12; i++) SM.push({ p, c: [0.62, 0.70, 0.82], s: [k, i / 12, r() * TAU, r()] }); });
      T.dots(SM, { blend: THREE.NormalBlending, order: 4, move: 'float t=fract(aSeed.y+uT*.045); p.y+=t*3.6; p.x+=sin(t*5.+aSeed.z)*.3+t*1.3; z=.35+1.5*t; a=smoothstep(0.,.1,t)*pow(1.-t,1.6)*.20;', look: 'float r=length(q); a=pow(max(0.,1.-r),1.5);' });
      const FL = []; for (let i = 0; i < 26; i++) FL.push({ p: [fx, fy + 0.1, fz], c: [1, 0.55, 0.14], s: [0.42, i / 26, r() * TAU, r()] }); for (let i = 0; i < 22; i++) FL.push({ p: [fx, fy + 0.4, fz], c: [1, 0.72, 0.3], s: [0.05, i / 22, r() * TAU, 2 + r()] });
      T.dots(FL, { move: 'float sp=step(1.5,aSeed.w),t=fract(aSeed.y+uT*mix(1.25,.33,sp)); p.y+=t*mix(.95,2.6,sp); p.x+=sin(aSeed.z*3.+uT*3.)*mix(.20*(1.-t),.5*t,sp); p.z+=cos(aSeed.z*5.+uT*2.3)*mix(.20*(1.-t),.5*t,sp); z=mix(.52*(1.-t*.75),.05,sp); a=mix(.55,.9,sp)*smoothstep(0.,.08,t)*(1.-t);' });
      T.dots([{ p: [fx, fy + 0.5, fz], c: [1, 0.45, 0.12], s: [3.4, 0, 0, 0] }], { move: 'a=.26+.05*sin(uT*9.)+.04*sin(uT*14.3);' });
      // penguins that slide round the ring of the snowflake
      const blk = [0.12, 0.15, 0.24], wht = [0.96, 0.97, 1], org = [1, 0.62, 0.16], sph = (x, y, z) => { const g = new THREE.SphereGeometry(1, 18, 14); g.scale(x, y, z); return g; };
      const birds = [1, 0.78, 0.7, 0.72].map((k, i) => {
        const o = new THREE.Group(); S.group.add(o); const body = sph(0.17, 0.25, 0.155), col = (j, P) => { const x = P.getX(j), y = P.getY(j), z = P.getZ(j); return z > 0.02 && Math.abs(x) < 0.115 && y < 0.16 ? wht : blk; }, scarf = [[0.85, 0.2, 0.22], [0.95, 0.72, 0.2], [0.2, 0.55, 0.9], [0.3, 0.75, 0.5]][i];
        const head = sph(0.125, 0.12, 0.12), hc = (j, P) => (P.getZ(j) > 0.055 && P.getY(j) < 0.055 && Math.abs(P.getX(j)) > 0.012 ? wht : blk), nose = new THREE.ConeGeometry(0.032, 0.09, 10); nose.rotateX(PI / 2); const sc = new THREE.TorusGeometry(0.105, 0.035, 8, 20); sc.rotateX(PI / 2);
        T.add(T.merge([[body, T.M(0, 0.27, 0), col], [head, T.M(0, 0.54, 0.01), hc], [nose, T.M(0, 0.53, 0.155), org], [sc, T.M(0, 0.455, 0.005), scarf], [sph(0.03, 0.09, 0.02), T.M(0.07, 0.38, 0.14, 0, 1, 0, 0.2), scarf], ...[-1, 1].flatMap((s) => [[sph(0.022, 0.13, 0.055), T.M(s * 0.185, 0.29, 0, 0, 1, 0, s * 0.42), blk], [sph(0.055, 0.02, 0.085), T.M(s * 0.075, 0.03, 0.05), org], [sph(0.016, 0.018, 0.01), T.M(s * 0.05, 0.565, 0.117), [0.02, 0.02, 0.03]]])]), toy(T, [-0.5, 0.7, 0.4], 0.52, [0.35, 0.9, 0.75]), 1, o);
        o.scale.setScalar(k); return o;
      });
      // a snow owl over the trees
      flock(THREE, T, [[0, 0, 0, 0], [5, 2.4, 2, 0.8]], { size: 1.35, beat: 3.1, path: 'float a=-t*.075+.4; return vec3(sin(a)*16.,7.2+.8*sin(t*.2),-cos(a)*16.);', color: '.95,.97,1.', tip: '.72,.78,.90' });
      const du = []; for (let i = 0; i < 120; i++) { const a = r() * TAU, q = 3 + r() * 10; du.push({ p: [Math.sin(a) * q, 0.1 + r() * 4, -Math.cos(a) * q], c: [0.75, 0.95, 1], s: [0.07 + 0.05 * r(), r() * TAU, 0.6 + r(), r()] }); }
      T.dots(du, { move: 'p+=vec3(sin(uT*.13*aSeed.z+aSeed.y)*.7,sin(uT*.2+aSeed.y*3.)*.4,cos(uT*.11+aSeed.y)*.7); a=pow(max(0.,sin(uT*aSeed.z+aSeed.y)),8.)*.9;', look: T.STAR });
      T.glints(0.6, 1.3);
      return (t, cam) => birds.forEach((o, i) => { const slide = Math.sin(t * 0.21) * 0.55, a = -(t * 0.16 + slide) - i * 0.30, sp = 0.16 + 0.1155 * Math.cos(t * 0.21), R = 4.5 + 0.10 * Math.sin(t * 0.5 + i * 2), fast = sp > 0.235; o.position.set(Math.sin(a) * R, Y + 0.02 + Math.abs(Math.sin(t * 5 + i)) * 0.02, -Math.cos(a) * R); const lie = i % 2 ? Math.min(1, Math.max(0, (sp - 0.215) * 40)) : 0; o.rotation.set(lie * 1.25, PI / 2 * -1 - a + PI, fast ? 0 : Math.sin(t * 5 + i) * 0.13, 'YXZ'); o.position.y += lie * 0.12; o.visible = S.clear(o.position, cam, 0.35); });
    }
  });

  // ---------- MOON BASE ----------
  const SPACE = `
    vec3 earth(vec3 d,vec3 k){ vec3 C=normalize(vec3(-.115,.178,-1.)),X=normalize(cross(C,vec3(0.,1.,0.))),Yy=cross(X,C); float R=.122; vec2 p=vec2(dot(d,X),dot(d,Yy))/R; float r=length(p); if(dot(d,C)<0.) return k; vec3 sun=normalize(vec3(-.80,.42,.62)); float halo=exp(-max(0.,r-1.)*9.)*step(1.,r); k+=vec3(.16,.42,1.)*halo*.55*(.45+.55*max(0.,dot(normalize(p),normalize(sun.xy)))); if(r>1.) return k;
      vec3 n=vec3(p,sqrt(1.-r*r)); float ti=.41; vec3 q=vec3(n.x*cos(ti)-n.y*sin(ti),n.x*sin(ti)+n.y*cos(ti),n.z); float lon=atan(q.x,q.z)+uT*.020,lat=asin(clamp(q.y,-1.,1.)); vec2 u=vec2(lon*1.7,lat*2.1); float seamless=1.; float hi=fb(u*7.+1.),land=smoothstep(.505,.535,fb(u*1.25+4.)+.10*sin(lon*2.+1.)*cos(lat)+(hi-.5)*.10); float dry=vn(u*2.3+9.); vec3 g=mix(vec3(.07,.20,.07),vec3(.50,.40,.24),smoothstep(.40,.95,dry-.35*abs(lat)+.1+(hi-.5)*.5)); g*=.72+.62*hi; vec3 c=mix(mix(vec3(.01,.09,.34),vec3(.03,.28,.58),vn(u*3.)*.6),g,land); c=mix(c,vec3(.92,.96,1.),smoothstep(1.02,1.22,abs(lat)+.15*vn(u*4.)));
      vec2 w=u*vec2(1.5,2.6)+vec2(uT*.012,0.); float cl=fb(w+vec2(fb(w*1.3+3.)*1.6,fb(w*.9)*.7))+(fb(u*9.+vec2(uT*.02,0.))-.5)*.22; c=mix(c,vec3(.95,.97,1.),smoothstep(.44,.74,cl)*.95); vec3 L=normalize(vec3(dot(sun,X),dot(sun,Yy),-dot(sun,C))); float day=smoothstep(-.12,.35,dot(n,L)); vec3 h=normalize(L+vec3(0.,0.,1.)); c+=vec3(.9,.85,.7)*pow(max(0.,dot(n,h)),50.)*(1.-land)*.45; c*=day*1.15; c+=vec3(1.,.72,.35)*land*(1.-day)*smoothstep(.45,.9,vn(u*44.)*vn(u*9.+3.)*2.)*.26; float rim=pow(1.-n.z,2.6); c=mix(c,vec3(.36,.68,1.)*max(.12,day),rim*.85); return mix(c,k,smoothstep(.985,1.,r)); }
    vec3 space(vec3 d){ vec3 k=vec3(.006,.009,.026); vec3 m=normalize(vec3(.45,.62,.38)); float b=dot(d,m); vec2 q=vec2(atan(dot(d,normalize(cross(m,vec3(0.,1.,0.)))),dot(d,normalize(cross(m,cross(m,vec3(0.,1.,0.))))))*2.4,b*5.); float n=fb(q*1.6+2.),band=exp(-b*b*11.); k+=mix(vec3(.13,.11,.30),vec3(.42,.24,.36),n)*band*smoothstep(.22,.75,n)*.85; k+=vec3(.05,.20,.30)*smoothstep(.5,.85,fb(q*vec2(1.1,.8)+vec2(9.,3.)))*exp(-b*b*4.)*.5; k*=1.-.65*band*smoothstep(.46,.66,fb(q*vec2(2.3,3.1)+17.)); k+=stars(d,.10+.12*band)*1.1; return earth(d,k); }`;
  W.add('moon', {
    bounds: { r: 12.6, low: 0.95 }, tint: [0xf3f1ff, 0x8a8794, 0x7db4ff],
    body: () => `${NOISE}${NIGHT}${SPACE} void main(){ vec3 d=normalize(vP-cameraPosition); vec4 c=texture2D(uMap,vec2(vUv.x,min(vUv.y,.999))); c.a*=step(vUv.y,1.); vec3 k=c.a<.999?space(d):vec3(0.); gl_FragColor=vec4(mix(k,c.rgb,c.a)*uDim,1.); }`,
    floor: () => 'float rr=length(vP.xz); c+=vec3(.10,.45,.75)*smoothstep(.10,.0,abs(rr-fract(uT*.16)*5.2))*smoothstep(5.,3.,rr)*.35;',
    live(THREE, S, T) {
      const r = T.rng(29), Y = S.floorY;
      // lamps on the rim of the pad run round it
      const rim = []; for (let i = 0; i < 32; i++) { const a = (i + 0.5) / 32 * TAU; rim.push({ p: [Math.sin(a) * 4.98, Y + 0.08, -Math.cos(a) * 4.98], c: i % 2 ? [0.35, 0.85, 1] : [1, 0.75, 0.35], s: [0.62, a, 0, 0] }); }
      T.dots(rim, { move: 'float w=.5+.5*cos(aSeed.y*2.-uT*1.6); a=.22+.75*pow(w,6.); z*=.7+.6*pow(w,6.);' });
      // a shuttle that comes from the Earth, stops over the base and leaves again
      const ship = new THREE.Group(); S.group.add(ship); const wh = [0.93, 0.94, 0.97], rd = [0.86, 0.2, 0.3], gy = [0.35, 0.4, 0.5], cy = new THREE.CylinderGeometry(0.42, 0.5, 1.7, 24), nose = new THREE.SphereGeometry(0.42, 24, 12, 0, TAU, 0, PI / 2); nose.scale(1, 1.7, 1);
      const parts = [[cy, null, wh], [nose, T.M(0, 0.85, 0), rd], [new THREE.CylinderGeometry(0.515, 0.515, 0.16, 24), T.M(0, -0.55, 0), rd], [new THREE.CylinderGeometry(0.22, 0.36, 0.3, 18), T.M(0, -1.0, 0), gy], [new THREE.TorusGeometry(0.2, 0.05, 8, 22), T.M(0, 0.3, 0.44), [0.9, 0.68, 0.25]], [new THREE.SphereGeometry(0.18, 14, 10), T.M(0, 0.3, 0.38), [0.55, 1.3, 1.6]]];
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, g = new THREE.BoxGeometry(0.07, 0.8, 0.5); parts.push([g, T.M(Math.sin(a) * 0.62, -0.75, Math.cos(a) * 0.62, a, 1, 0.35), rd]); }
      T.add(T.merge(parts), toy(T, [-0.8, 0.46, 0.42], 0.42, [0.3, 0.5, 1]), 1, ship);
      const plume = T.dots(Array.from({ length: 60 }, (_, i) => ({ p: [0, 0, 0], c: i % 3 ? [1, 0.62, 0.25] : [0.6, 0.85, 1], s: [0.6, i / 60, r() * TAU, r()] })), { uniforms: { uS: { value: new THREE.Vector3() }, uB: { value: 1 } }, head: 'uniform vec3 uS; uniform float uB;', move: 'float t=fract(aSeed.y+uT*1.7); p=uS+vec3(sin(aSeed.z)*.12*(1.+3.*t),-1.1-t*2.6*uB,cos(aSeed.z)*.12*(1.+3.*t)); z=.55*(1.-.55*t); a=.55*(1.-t)*uB;' });
      const way = (t) => { const q = (t % 46) / 46, e = (x) => x * x * (3 - 2 * x), far = [-15, 23, -46], stop = [-7.5, 6.6, -17], out = [26, 26, -34], mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k); return q < 0.4 ? [mix(far, stop, e(q / 0.4)), 0.5] : q < 0.62 ? [mix(stop, stop, 0), 0.45] : q < 0.95 ? [mix(stop, out, ((q - 0.62) / 0.33) ** 2), 1.3] : [far, 0]; };
      // two explorers hopping in low gravity, and two round helper robots
      const sph = (x, y, z) => { const g = new THREE.SphereGeometry(1, 18, 14); g.scale(x, y, z); return g; }, vis = [0.95, 0.66, 0.2], suit = [0.94, 0.95, 0.98], grey = [0.55, 0.6, 0.7];
      const walkers = [[0.86, 0.2, 0.3], [0.2, 0.45, 0.85]].map((c) => { const o = new THREE.Group(); S.group.add(o); const M = toy(T, [-0.8, 0.46, 0.42], 0.42, [0.3, 0.5, 1]);
        T.add(T.merge([[sph(0.19, 0.22, 0.15), T.M(0, 0.44, 0), suit], [sph(0.175, 0.17, 0.17), T.M(0, 0.78, 0), suit], [sph(0.14, 0.12, 0.10), T.M(0, 0.78, 0.095), vis], [new THREE.BoxGeometry(0.27, 0.32, 0.13), T.M(0, 0.50, -0.17), grey], [new THREE.BoxGeometry(0.13, 0.08, 0.04), T.M(0, 0.47, 0.145), c], [new THREE.TorusGeometry(0.155, 0.025, 8, 20), T.M(0, 0.65, 0, 0, 1, PI / 2), c], ...[-1, 1].flatMap((s) => [[sph(0.06, 0.15, 0.06), T.M(s * 0.23, 0.46, 0.05, 0, 1, -0.5, s * 0.55), suit], [sph(0.055, 0.055, 0.055), T.M(s * 0.30, 0.36, 0.12), c]])]), M, 1, o);
        const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.09, 0.30, 0); o.add(l); T.add(T.merge([[sph(0.075, 0.15, 0.075), T.M(0, -0.10, 0), suit], [sph(0.08, 0.05, 0.11), T.M(0, -0.24, 0.02), c]]), M, 1, l); return l; }); return [o, legs]; });
      const bots = [0, 1].map((i) => { const o = new THREE.Group(); S.group.add(o); T.add(T.merge([[sph(0.26, 0.23, 0.26), null, suit], [sph(0.20, 0.11, 0.10), T.M(0, 0.02, 0.19), [0.08, 0.11, 0.2]], ...[-1, 1].map((s) => [sph(0.035, 0.045, 0.02), T.M(s * 0.075, 0.03, 0.285), [0.5, 1.4, 1.6]]), [new THREE.TorusGeometry(0.265, 0.03, 8, 30), T.M(0, -0.06, 0, 0, 1, PI / 2), i ? [0.2, 0.45, 0.85] : [0.86, 0.2, 0.3]], [new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5), T.M(0, 0.30, 0), grey], [sph(0.035, 0.035, 0.035), T.M(0, 0.40, 0), [1.5, 0.6, 0.4]]]), toy(T, [-0.8, 0.46, 0.42], 0.45, [0.3, 0.5, 1]), 1, o); return o; });
      // steam under the waiting rocket, moon dust, satellites, meteors
      const ST = []; for (let i = 0; i < 40; i++) ST.push({ p: [13.4, Y + 0.5, -20.0], c: [0.75, 0.82, 0.95], s: [1, i / 40, r() * TAU, r()] });
      T.dots(ST, { blend: THREE.NormalBlending, order: 4, move: 'float t=fract(aSeed.y+uT*.09); p.x+=cos(aSeed.z)*t*3.6; p.z+=sin(aSeed.z)*t*2.6; p.y+=t*(1.-t)*2.4*aSeed.w; z=.5+1.5*t; a=.22*smoothstep(0.,.12,t)*pow(1.-t,1.5);', look: 'float r=length(q); a=pow(max(0.,1.-r),1.5);' });
      const du = []; for (let i = 0; i < 130; i++) { const a = r() * TAU, q = 3 + r() * 11; du.push({ p: [Math.sin(a) * q, Y + 0.1 + r() * 3, -Math.cos(a) * q], c: [0.8, 0.85, 1], s: [0.035 + 0.03 * r(), r() * TAU, 0.3 + r(), r()] }); }
      T.dots(du, { move: 'p+=vec3(sin(uT*.06*aSeed.z+aSeed.y)*1.2,sin(uT*.09+aSeed.y*3.)*.5,cos(uT*.05+aSeed.y)*1.2); a=.34+.2*sin(uT*aSeed.z+aSeed.y);' });
      T.dots([0, 1, 2].map((i) => ({ p: [0, 0, 0], c: i ? [0.8, 0.9, 1] : [1, 0.6, 0.5], s: [0.55, i * 2.1, 0.02 + 0.012 * i, i / 3] })), { move: 'float t=uT*aSeed.z+aSeed.y; p=vec3(sin(t)*30.,16.+4.*sin(t*.7+aSeed.w*6.),-cos(t)*30.); a=.5+.5*step(.7,sin(uT*3.+aSeed.y*4.));', look: T.STAR });
      T.inst(new THREE.PlaneGeometry(1, 1), T.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aSeed; uniform float uT; varying vec2 vQ; varying float vA; void main(){ float n=uT*.11+aSeed.y,i=floor(n),f=fract(n)*8.; float h=fract(sin(i*12.9+aSeed.x*78.2)*43758.5); float a=(h-.5)*3.4; vec3 o=vec3(sin(a)*25.,16.+5.*fract(h*7.),-cos(a)*25.),v=normalize(vec3(cos(a),-.55,sin(a))); o+=v*f*11.; vec3 s=normalize(cross(v,o-cameraPosition)); vQ=uv; vA=step(f,1.)*sin(3.1416*min(1.,f)); gl_Position=projectionMatrix*viewMatrix*vec4(o+v*position.x*3.6+s*position.y*.09,1.); }', fragmentShader: 'uniform float uDim; varying vec2 vQ; varying float vA; void main(){ gl_FragColor=vec4(vec3(1.,.90,.75)*vA*uDim*pow(vQ.x,3.)*(1.-abs(vQ.y*2.-1.)),1.); }' }), none(THREE, 3), [[0, 0.2, 0, 0], [1, 0.55, 0, 0], [2, 0.85, 0, 0]], 3);
      T.glints(0.55, 1.2);
      return (t, cam) => {
        const [p, b] = way(t); ship.position.set(p[0], p[1] + Math.sin(t * 0.9) * 0.12, p[2]); ship.rotation.set(Math.sin(t * 0.4) * 0.05, t * 0.1, Math.sin(t * 0.5) * 0.05); ship.visible = b > 0; plume.material.uniforms.uS.value.copy(ship.position); plume.material.uniforms.uB.value = b;
        walkers.forEach(([o, legs], i) => { const w = i ? -0.055 : 0.06, a = t * w + (i ? 2.4 : 5.4), R = 7.0 + i * 0.7, hop = Math.abs(Math.sin(t * 1.15 + i * 1.3)), x = Math.sin(a) * R, z = -Math.cos(a) * R; o.position.set(x, T.height(x, z) + hop * 0.55, z); o.rotation.set(0.12, (w > 0 ? 1 : -1) * PI / 2 - a, 0, 'YXZ'); legs[0].rotation.x = -hop * 0.7; legs[1].rotation.x = hop * 0.5; o.visible = S.clear(o.position, cam, 0.5); });
        bots.forEach((o, i) => { const a = (i ? 1 : -1) * t * 0.13 + i * 3 + 0.6, R = 4.4 + i * 0.9; o.position.set(Math.sin(a) * R, 1.5 + i * 0.7 + Math.sin(t * 0.8 + i * 2) * 0.22, -Math.cos(a) * R); o.rotation.set(0, -a + Math.sin(t * 0.3 + i) * 0.6, Math.sin(t * 0.7 + i) * 0.08, 'YXZ'); o.visible = S.clear(o.position, cam, 0.35); });
      };
    }
  });
})();
