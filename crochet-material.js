(function (root) {
  "use strict";

  // Procedural amigurumi stitches: one deterministic, tileable CanvasTexture set per colour/scale.
  // Three r128 predates the built-in PhysicalMaterial sheen shader, so a restrained view-space
  // rim term below supplies wool sheen without introducing a plastic clearcoat highlight.
  const textureCache = new Map();
  const materialCache = new Map();

  function normalHex(value, fallback) {
    const s = String(value || fallback || "#ffffff").trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toUpperCase() : fallback;
  }
  function rgb(hex) {
    const h = normalHex(hex, "#ffffff").slice(1);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function blend(a, b, t) {
    return a.map((v, i) => Math.round(v + (b[i] - v) * t));
  }
  function cssColor(v) {
    return "rgb(" + v.map((n) => Math.max(0, Math.min(255, Math.round(n)))).join(",") + ")";
  }
  function textureKey(hex, repeatX, repeatY, neutral) {
    return [hex, repeatX, repeatY, neutral ? 1 : 0].join("|");
  }
  // Deterministic PRNG so every tile (and every theme rebuild) draws identical yarn fibres.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // One single-crochet stitch as seen on the reference amigurumi: two plump, slightly twisted
  // yarn legs leaning into a V, a dark notch between them and a deep groove to the next row.
  // kind: 'color' | 'bump' | 'rough'. palette: { groove, dark, mid, light } as [r,g,b].
  // Old approach: a thin stroked V/U outline on a flat fill read as an embossed print, not yarn.
  function paintStitch(ctx, cx, cy, w, h, palette, kind, seed) {
    const r = rng(seed || 1);
    // Work in a unit cell (1 x 1 = one stitch) so the V keeps its shape on non-square canvas cells.
    const px = 1 / Math.min(w, h);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(w, h);
      ctx.translate(side * 0.205, 0.0);
      ctx.rotate(side * 0.42);
      const rx = 0.215, ry = 0.50;
      let fill;
      if (kind === "color") {
        fill = ctx.createRadialGradient(-0.05 * side, -0.16, 0.02, 0, 0, 0.5);
        fill.addColorStop(0, cssColor(palette.light));
        fill.addColorStop(0.36, cssColor(palette.mid));
        fill.addColorStop(0.78, cssColor(palette.dark));
        fill.addColorStop(1, cssColor(palette.groove));
      } else if (kind === "bump") {
        fill = ctx.createRadialGradient(0, -0.06, 0.02, 0, 0, 0.5);
        fill.addColorStop(0, "#F4F4F4");
        fill.addColorStop(0.5, "#C4C4C4");
        fill.addColorStop(0.85, "#6A6A6A");
        fill.addColorStop(1, "#303030");
      } else {
        fill = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 0.5);
        fill.addColorStop(0, "#DCDCDC");
        fill.addColorStop(1, "#FFFFFF");
      }
      ctx.save();
      ctx.scale(rx / ry, 1);
      ctx.beginPath();
      ctx.arc(0, 0, ry, 0, Math.PI * 2);
      ctx.restore();
      ctx.fillStyle = fill;
      ctx.fill();
      // Ply twist: diagonal strands across each leg make it read as spun yarn.
      if (kind !== "rough") {
        ctx.save();
        ctx.clip();
        for (let k = -4; k <= 4; k++) {
          const y0 = k * 0.12 + (r() - 0.5) * 0.02;
          ctx.globalAlpha = kind === "color" ? 0.10 : 0.22;
          ctx.strokeStyle = kind === "color" ? cssColor(palette.dark) : "#4A4A4A";
          ctx.lineWidth = Math.max(0.018, px * 1.1);
          ctx.beginPath();
          ctx.moveTo(-rx, y0 + 0.07);
          ctx.lineTo(rx, y0 - 0.07);
          ctx.stroke();
          if (kind === "color") {
            ctx.globalAlpha = 0.10;
            ctx.strokeStyle = cssColor(palette.light);
            ctx.beginPath();
            ctx.moveTo(-rx, y0 + 0.12);
            ctx.lineTo(rx, y0 - 0.02);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
    // Soft halo of loose fibres (fuzz) crossing the grooves a little.
    if (kind === "color") {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(w, h);
      for (let i = 0; i < 30; i++) {
        const a = r() * Math.PI * 2, d = 0.2 + r() * 0.34;
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        const len = 0.05 + r() * 0.09, dir = a + (r() - 0.5) * 1.8;
        ctx.globalAlpha = 0.10 + r() * 0.18;
        ctx.strokeStyle = cssColor(r() < 0.6 ? palette.light : palette.mid);
        ctx.lineWidth = Math.max(0.008, px * 0.7);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(dir) * len * 0.5 + (r() - 0.5) * len * 0.4, y + Math.sin(dir) * len * 0.5, x + Math.cos(dir) * len, y + Math.sin(dir) * len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function stitchPalette(hex) {
    const yarn = rgb(hex);
    return {
      groove: blend(yarn, [38, 26, 18], 0.52),
      dark: blend(yarn, [48, 34, 22], 0.24),
      mid: yarn,
      light: blend(yarn, [255, 253, 244], 0.30)
    };
  }

  // Paints a cols x rows block of stitches into [x0, x0+width) x [y0, y0+height).
  // wrapWidth > 0 repeats edge stitches across that period so repeat-wrapped tiles stay seamless.
  function paintStitchGrid(ctx, x0, y0, width, height, cols, rows, palette, kind, seedBase, wrapWidth) {
    const cw = width / cols, ch = height / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = x0 + (col + 0.5) * cw, cy = y0 + (row + 0.5) * ch;
        const seed = (seedBase || 0) * 7919 + row * 131 + col * 17 + 3;
        paintStitch(ctx, cx, cy, cw, ch, palette, kind, seed);
        if (wrapWidth) {
          if (col === 0) paintStitch(ctx, cx + wrapWidth, cy, cw, ch, palette, kind, seed);
          if (col === cols - 1) paintStitch(ctx, cx - wrapWidth, cy, cw, ch, palette, kind, seed);
        }
      }
    }
  }

  // Draws one seamless TILE_COLS x TILE_ROWS stitch tile (background included) on a size x size canvas.
  // Each map is painted on a 3x3 offset so fuzz and leg overscan wrap seamlessly at tile edges.
  function paintStitchTile(ctx, size, palette, kind) {
    ctx.fillStyle = kind === "color" ? cssColor(palette.groove) : kind === "bump" ? "#1E1E1E" : "#FFFFFF";
    ctx.fillRect(0, 0, size, size);
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, size, size); ctx.clip();
      paintStitchGrid(ctx, dx, dy, size, size, TILE_COLS, TILE_ROWS, palette, kind, 1, 0);
      ctx.restore();
    }
  }

  // Tile = TILE_COLS x TILE_ROWS stitches. Shader projections rely on these counts.
  const TILE_COLS = 4, TILE_ROWS = 5;
  function buildTextureSet(THREE, hex, repeatX, repeatY, neutral) {
    const key = textureKey(hex, repeatX, repeatY, neutral);
    let entry = textureCache.get(key);
    if (entry) return entry;

    const size = 512;
    const palette = neutral ? stitchPalette("#F7F4EB") : stitchPalette(hex);
    const colorCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    [colorCanvas, bumpCanvas, roughCanvas].forEach((c) => { c.width = size; c.height = size; });
    const cc = colorCanvas.getContext("2d");
    const bc = bumpCanvas.getContext("2d");
    const rc = roughCanvas.getContext("2d");
    paintStitchTile(cc, size, palette, "color");
    paintStitchTile(bc, size, palette, "bump");
    paintStitchTile(rc, size, palette, "rough");

    const configure = (canvas, srgb) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = 8;
      tex.generateMipmaps = true;
      if (srgb) tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      return tex;
    };
    entry = {
      key: key,
      refs: 0,
      map: configure(colorCanvas, true),
      bumpMap: configure(bumpCanvas, false),
      roughnessMap: configure(roughCanvas, false)
    };
    textureCache.set(key, entry);
    return entry;
  }

  function colorObject(THREE, value) {
    if (value && value.isColor) return value.clone();
    const c = new THREE.Color(value || "#ffffff");
    if (typeof c.convertSRGBToLinear === "function") c.convertSRGBToLinear();
    return c;
  }

  function glslFloat(n) {
    const v = Number(n);
    return Number.isInteger(v) ? v.toFixed(1) : String(v);
  }
  function glslVec3(a) { return "vec3(" + a.map(glslFloat).join(", ") + ")"; }

  // Replaces the UV lookups of map / roughnessMap / bumpMap with an object-space stitch projection.
  // Old approach: planar/radial mesh UVs. The planar XY projection smeared stitches into stripes on
  // every side wall, and the atan2 UV of the rear mane interpolated a whole texture row across the
  // 0/1 wrap, drawing a straight line from the centre to the rim on the back of the head.
  function injectStitchProjection(THREE, shader, projection, stitchesPerUnit, center, radii) {
    const spu = glslFloat(stitchesPerUnit);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCrochetPos;\nvarying vec3 vCrochetNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCrochetPos = transformed;\nvCrochetNormal = objectNormal;");
    const common = [
      "varying vec3 vCrochetPos;",
      "varying vec3 vCrochetNormal;",
      "const float CROCHET_SPU = " + spu + ";",
      "const vec2 CROCHET_TILE = vec2(" + glslFloat(TILE_COLS) + ", " + glslFloat(TILE_ROWS) + ");"
    ];
    let lib;
    if (projection === "triplanar") {
      lib = [
        // Tile spans TILE_COLS stitches horizontally; rows are 0.8 stitch widths tall.
        "vec3 crochetWeights() {",
        "  vec3 w = pow(abs(normalize(vCrochetNormal)), vec3(6.0));",
        "  return w / max(w.x + w.y + w.z, 1e-4);",
        "}",
        "vec4 crochetSample(sampler2D tex, vec3 p) {",
        "  vec3 w = crochetWeights();",
        "  vec3 q = p * CROCHET_SPU / CROCHET_TILE.x;",
        "  vec4 c = vec4(0.0);",
        "  if (w.x > 0.002) c += w.x * texture2D(tex, vec2(q.z, q.y));",
        "  if (w.y > 0.002) c += w.y * texture2D(tex, vec2(q.x, q.z) + vec2(0.37, 0.21));",
        "  if (w.z > 0.002) c += w.z * texture2D(tex, vec2(q.x, q.y));",
        "  return c;",
        "}"
      ];
    } else {
      lib = [
        "uniform vec3 crochetRoundsCenter;",
        "uniform vec3 crochetRoundsRadii;",
        // Rows = concentric rounds measured as arc length from the apex (-z) of the ellipsoid,
        // so the dome's side walls keep square stitches. Each round holds a whole number of stitches,
        // so the angle wrap lands exactly on a stitch boundary (no seam).
        "vec2 crochetRoundsCoord(vec3 p, out float n) {",
        "  vec3 q = (p - crochetRoundsCenter) / crochetRoundsRadii;",
        "  float rxy = length(q.xy);",
        "  float phi = atan(rxy, -q.z);",
        "  float arcR = (crochetRoundsRadii.x + crochetRoundsRadii.y) * 0.5;",
        "  float s = phi * arcR * CROCHET_SPU / 0.8;",
        "  float row = floor(s);",
        "  float circ = 6.2831853 * arcR * sin(min(1.5707963, (row + 0.5) / (arcR * CROCHET_SPU / 0.8)));",
        // Magic-ring start: at least 6 stitches in the first round, then one stitch per stitch width.
        // Only the tile's first column is sampled, so any whole count wraps cleanly at the angle seam.
        "  n = max(6.0, floor(circ * CROCHET_SPU + 0.5));",
        "  float theta = atan(q.y, q.x) / 6.2831853;",
        "  float u = theta * n + fract(row * 0.618034);",
        "  return vec2(fract(u) / CROCHET_TILE.x, s / CROCHET_TILE.y);",
        "}",
        "vec2 crochetRoundsGrad(vec3 p, vec3 dp, float n) {",
        "  vec3 q = (p - crochetRoundsCenter) / crochetRoundsRadii;",
        "  vec3 dq = dp / crochetRoundsRadii;",
        "  float r2 = max(dot(q.xy, q.xy), 1e-6);",
        "  float dTheta = (q.x * dq.y - q.y * dq.x) / r2 / 6.2831853;",
        "  float rxy = sqrt(r2);",
        "  float drxy = dot(q.xy, dq.xy) / rxy;",
        "  float den = rxy * rxy + q.z * q.z;",
        "  float dPhi = (-q.z * drxy + rxy * dq.z) / max(den, 1e-6);",
        "  float arcR = (crochetRoundsRadii.x + crochetRoundsRadii.y) * 0.5;",
        "  return vec2(dTheta * n / CROCHET_TILE.x, dPhi * arcR * CROCHET_SPU / 0.8 / CROCHET_TILE.y);",
        "}",
        "vec4 crochetSample(sampler2D tex, vec3 p) {",
        "  float n;",
        "  vec2 uv = crochetRoundsCoord(p, n);",
        "  vec2 gx = crochetRoundsGrad(p, dFdx(p), n);",
        "  vec2 gy = crochetRoundsGrad(p, dFdy(p), n);",
        "  return texture2DGradEXT(tex, uv, gx, gy);",
        "}"
      ];
      shader.uniforms.crochetRoundsCenter = { value: new THREE.Vector3(center[0], center[1], center[2]) };
      shader.uniforms.crochetRoundsRadii = { value: new THREE.Vector3(radii[0], radii[1], radii[2]) };
    }
    const bump = [
      "#ifdef USE_BUMPMAP",
      "uniform sampler2D bumpMap;",
      "uniform float bumpScale;",
      "vec2 dHdxy_fwd() {",
      "  vec3 dpx = dFdx(vCrochetPos), dpy = dFdy(vCrochetPos);",
      "  float Hll = bumpScale * crochetSample(bumpMap, vCrochetPos).x;",
      "  float dBx = bumpScale * crochetSample(bumpMap, vCrochetPos + dpx).x - Hll;",
      "  float dBy = bumpScale * crochetSample(bumpMap, vCrochetPos + dpy).x - Hll;",
      "  return vec2(dBx, dBy);",
      "}",
      THREE_PERTURB,
      "#endif"
    ];
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + common.join("\n") + "\n" + lib.join("\n"))
      .replace("#include <bumpmap_pars_fragment>", bump.join("\n"))
      .replace("#include <map_fragment>", [
        "#ifdef USE_MAP",
        "  vec4 texelColor = mapTexelToLinear(crochetSample(map, vCrochetPos));",
        "  diffuseColor *= texelColor;",
        "#endif"
      ].join("\n"))
      .replace("#include <roughnessmap_fragment>", [
        "float roughnessFactor = roughness;",
        "#ifdef USE_ROUGHNESSMAP",
        "  roughnessFactor *= crochetSample(roughnessMap, vCrochetPos).g;",
        "#endif"
      ].join("\n"));
  }
  const THREE_PERTURB = [
    "vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {",
    "  vec3 vSigmaX = vec3( dFdx( surf_pos.x ), dFdx( surf_pos.y ), dFdx( surf_pos.z ) );",
    "  vec3 vSigmaY = vec3( dFdy( surf_pos.x ), dFdy( surf_pos.y ), dFdy( surf_pos.z ) );",
    "  vec3 vN = surf_norm;",
    "  vec3 R1 = cross( vSigmaY, vN );",
    "  vec3 R2 = cross( vN, vSigmaX );",
    "  float fDet = dot( vSigmaX, R1 ) * faceDirection;",
    "  vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );",
    "  return normalize( abs( fDet ) * surf_norm - vGrad );",
    "}"
  ].join("\n");

  function createCrochetMaterial(THREE, options) {
    options = options || {};
    const color = normalHex(options.color, "#F5E6B8");
    const repeatX = Number.isFinite(options.repeatX) ? options.repeatX : 4;
    const repeatY = Number.isFinite(options.repeatY) ? options.repeatY : 4;
    const bumpScale = Number.isFinite(options.bumpScale) ? options.bumpScale : 0.04;
    const neutral = !!options.neutralColorMap;
    const mapBase = neutral ? "#FFFFFF" : color;
    const mapOverride = options.mapOverride || null;
    const bumpMapOverride = options.bumpMapOverride || null;
    const roughnessMapOverride = options.roughnessMapOverride || null;
    const materialColor = options.materialColor || (neutral ? color : "#FFFFFF");
    const sheenColor = options.sheenColor || "#FFF0D0";
    const sheen = Number.isFinite(options.sheen) ? options.sheen : 0.85;
    const sheenRoughness = Number.isFinite(options.sheenRoughness) ? options.sheenRoughness : 0.72;
    const roughness = Number.isFinite(options.roughness) ? options.roughness : 0.92;
    const part = options.part || "crochet";
    // projection: 'uv' (mesh UVs, used by the ring maps), 'triplanar' (object-space stitches with no
    // UV seams or stretching) or 'rounds' (concentric amigurumi rounds around an ellipsoid apex).
    const projection = options.projection === "triplanar" || options.projection === "rounds" ? options.projection : "uv";
    const stitchesPerUnit = Number.isFinite(options.stitchesPerUnit) ? options.stitchesPerUnit : 21;
    const roundsCenter = Array.isArray(options.roundsCenter) ? options.roundsCenter.slice(0, 3) : [0, 0, 0];
    const roundsRadii = Array.isArray(options.roundsRadii) ? options.roundsRadii.slice(0, 3) : [1, 1, 1];

    const key = [
      color, repeatX, repeatY, bumpScale, neutral ? 1 : 0,
      mapOverride && mapOverride.uuid ? mapOverride.uuid : "procedural",
      bumpMapOverride && bumpMapOverride.uuid ? bumpMapOverride.uuid : "procedural-bump",
      roughnessMapOverride && roughnessMapOverride.uuid ? roughnessMapOverride.uuid : "procedural-rough",
      String(materialColor && materialColor.isColor ? materialColor.getHexString() : materialColor),
      sheenColor && sheenColor.isColor ? sheenColor.getHexString() : sheenColor,
      sheen, sheenRoughness, roughness, options.vertexColors ? 1 : 0, part,
      projection, stitchesPerUnit, roundsCenter.join(","), roundsRadii.join(",")
    ].join("|");
    let cached = materialCache.get(key);
    if (cached) {
      cached.refs++;
      return cached.material;
    }

    const textures = buildTextureSet(THREE, mapBase, repeatX, repeatY, neutral);
    textures.refs++;
    const material = new THREE.MeshPhysicalMaterial({
      color: colorObject(THREE, materialColor),
      map: mapOverride || textures.map,
      bumpMap: bumpMapOverride || textures.bumpMap,
      bumpScale: bumpScale,
      roughnessMap: roughnessMapOverride || textures.roughnessMap,
      roughness: roughness,
      metalness: 0,
      vertexColors: !!options.vertexColors
    });
    // Three r128 stores the physical sheen tint in material.sheen as a Color.
    // Represent the requested sheen strength by scaling that tint, and keep the main
    // yarn roughness independent from the sheen BRDF roughness.
    const rimColor = colorObject(THREE, sheenColor);
    const sheenRoughnessLiteral = Number(sheenRoughness).toFixed(4);
    const physicalSheenColor = rimColor.clone().multiplyScalar(sheen);
    material.sheen = physicalSheenColor;
    material.sheenRoughness = sheenRoughness; // explicit inspectable preset value; r128 uses shader chunk override below
    material.envMapIntensity = 0.14;
    material.userData = Object.assign({}, material.userData, {
      crochet: true,
      crochetPart: part,
      crochetBaseColor: color,
      crochetSheen: sheen,
      crochetSheenRoughness: sheenRoughness,
      crochetSheenColor: [rimColor.r, rimColor.g, rimColor.b],
      crochetTextureKey: textures.key,
      crochetProjection: projection,
      crochetStitchesPerUnit: stitchesPerUnit
    });
    if (projection === "rounds") material.extensions = Object.assign({}, material.extensions, { shaderTextureLOD: true });
    material.onBeforeCompile = function (shader) {
      const physicalPars = THREE.ShaderChunk && THREE.ShaderChunk.lights_physical_pars_fragment;
      const nativeSheenCall = "BRDF_Specular_Sheen(\n\t\t\tmaterial.specularRoughness,";
      if (physicalPars && physicalPars.indexOf(nativeSheenCall) !== -1) {
        const adjustedSheenPars = physicalPars.replace(
          nativeSheenCall,
          "BRDF_Specular_Sheen(\n\t\t\t" + sheenRoughnessLiteral + ","
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <lights_physical_pars_fragment>",
          adjustedSheenPars
        );
      }
      if (projection !== "uv") injectStitchProjection(THREE, shader, projection, stitchesPerUnit, roundsCenter, roundsRadii);
    };
    material.customProgramCacheKey = function () { return "chibion-crochet-v1-" + key; };
    material.needsUpdate = true;

    materialCache.set(key, { material: material, refs: 1, textureKey: textures.key });
    return material;
  }

  function releaseCrochetMaterial(material) {
    if (!material || !material.userData || !material.userData.crochet) return;
    const key = materialCache.has(material.customProgramCacheKey && material.customProgramCacheKey().replace("chibion-crochet-v1-", ""))
      ? material.customProgramCacheKey().replace("chibion-crochet-v1-", "") : null;
    let entry = key ? materialCache.get(key) : null;
    if (!entry) {
      for (const pair of materialCache.entries()) if (pair[1].material === material) { entry = pair[1]; break; }
    }
    if (!entry) return;
    entry.refs--;
    if (entry.refs > 0) return;
    materialCache.delete(material.customProgramCacheKey().replace("chibion-crochet-v1-", ""));
    material.dispose();
    const textureEntry = textureCache.get(entry.textureKey);
    if (textureEntry) {
      textureEntry.refs--;
      if (textureEntry.refs <= 0) {
        textureEntry.map.dispose();
        textureEntry.bumpMap.dispose();
        textureEntry.roughnessMap.dispose();
        textureCache.delete(entry.textureKey);
      }
    }
  }

  function disposeCrochetTextures() {
    materialCache.forEach((entry) => entry.material.dispose());
    materialCache.clear();
    textureCache.forEach((entry) => {
      entry.map.dispose();
      entry.bumpMap.dispose();
      entry.roughnessMap.dispose();
    });
    textureCache.clear();
  }

  root.ChibionCrochet = Object.freeze({
    createCrochetMaterial: createCrochetMaterial,
    releaseCrochetMaterial: releaseCrochetMaterial,
    disposeCrochetTextures: disposeCrochetTextures,
    // Shared stitch painter so the ring and rear-mane maps in index.html draw the same yarn.
    stitchPalette: stitchPalette,
    paintStitchGrid: paintStitchGrid,
    paintStitchTile: paintStitchTile,
    TILE_COLS: TILE_COLS,
    TILE_ROWS: TILE_ROWS,
    stats: function () {
      let materials = 0, textureSets = 0;
      materialCache.forEach((entry) => { materials += entry.refs; });
      textureCache.forEach(() => { textureSets++; });
      return { cachedMaterials: materialCache.size, materialReferences: materials, cachedTextureSets: textureSets };
    }
  });
})(window);
