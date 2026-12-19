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
  function buildTextureSet(THREE, hex, repeatX, repeatY, neutral) {
    const key = textureKey(hex, repeatX, repeatY, neutral);
    let entry = textureCache.get(key);
    if (entry) return entry;

    const size = 256, cols = 8, rows = 8;
    const cellW = size / cols, cellH = size / rows;
    const yarn = neutral ? [247, 244, 235] : rgb(hex);
    const dark = neutral ? [222, 216, 204] : blend(yarn, [48, 34, 22], 0.22);
    const mid = neutral ? [247, 244, 236] : yarn;
    const light = neutral ? [255, 253, 245] : blend(yarn, [255, 255, 248], 0.24);
    const groove = neutral ? [198, 190, 177] : blend(yarn, [30, 24, 20], 0.36);

    const colorCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    [colorCanvas, bumpCanvas, roughCanvas].forEach((c) => { c.width = size; c.height = size; });
    const cc = colorCanvas.getContext("2d");
    const bc = bumpCanvas.getContext("2d");
    const rc = roughCanvas.getContext("2d");

    cc.fillStyle = cssColor(groove);
    cc.fillRect(0, 0, size, size);
    bc.fillStyle = "#414141";
    bc.fillRect(0, 0, size, size);
    rc.fillStyle = "#F4F4F4";
    rc.fillRect(0, 0, size, size);

    const drawV = (ctx, cx, cy, width, stroke, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha === undefined ? 1 : alpha;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx - cellW * 0.31, cy - cellH * 0.30);
      ctx.quadraticCurveTo(cx - cellW * 0.24, cy + cellH * 0.02, cx, cy + cellH * 0.31);
      ctx.quadraticCurveTo(cx + cellW * 0.24, cy + cellH * 0.02, cx + cellW * 0.31, cy - cellH * 0.30);
      ctx.stroke();
      ctx.restore();
    };

    // Eight rows and columns make the top/bottom stagger parity identical; overscan stitches
    // preserve the V/X pattern across all four repeat boundaries.
    for (let row = -1; row <= rows; row++) {
      const offset = ((row % 2) + 2) % 2 ? cellW * 0.5 : 0;
      for (let col = -1; col <= cols; col++) {
        const cx = (col + 0.5) * cellW + offset;
        const cy = (row + 0.5) * cellH;
        drawV(cc, cx, cy + 1, cellW * 0.43, cssColor(dark), 1);
        const yarnGradient = cc.createLinearGradient(cx, cy - cellH * 0.34, cx, cy + cellH * 0.34);
        yarnGradient.addColorStop(0, cssColor(light));
        yarnGradient.addColorStop(0.48, cssColor(mid));
        yarnGradient.addColorStop(1, cssColor(dark));
        drawV(cc, cx, cy, cellW * 0.31, yarnGradient, 1);
        drawV(cc, cx - cellW * 0.025, cy - cellH * 0.018, cellW * 0.07, cssColor(light), 0.62);

        drawV(bc, cx, cy, cellW * 0.43, "#202020", 1);
        drawV(bc, cx, cy, cellW * 0.30, "#BDBDBD", 1);
        drawV(bc, cx, cy - 1, cellW * 0.10, "#F0F0F0", 0.82);

        drawV(rc, cx, cy, cellW * 0.36, "#E8E8E8", 1);
        drawV(rc, cx, cy - 1, cellW * 0.18, "#FFFFFF", 0.94);

        // Small chain loop along the top of each stitch (the characteristic crochet X/V knot).
        [cc, bc, rc].forEach((ctx, idx) => {
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineWidth = idx === 1 ? 3 : 2.4;
          ctx.strokeStyle = idx === 0 ? cssColor(light) : idx === 1 ? "#D8D8D8" : "#FFFFFF";
          ctx.beginPath();
          ctx.moveTo(cx - cellW * 0.22, cy - cellH * 0.29);
          ctx.quadraticCurveTo(cx, cy - cellH * 0.43, cx + cellW * 0.22, cy - cellH * 0.29);
          ctx.stroke();
          ctx.restore();
        });
      }
    }

    // Low-amplitude periodic fibre grain. Integer spatial periods keep it tileable at x/y = 0/1.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const wave = Math.sin((x / size) * Math.PI * 32) * Math.cos((y / size) * Math.PI * 24);
        if (wave > 0.86) {
          cc.fillStyle = "rgba(255,255,255,0.09)";
          cc.fillRect(x, y, 1, 1);
        } else if (wave < -0.91) {
          cc.fillStyle = "rgba(20,14,10,0.055)";
          cc.fillRect(x, y, 1, 1);
        }
      }
    }
    // Fine, deterministic fibres are copied around tile edges so no random seed seam appears.
    for (let i = 0; i < 420; i++) {
      const x = (i * 73 + 19) % size, y = (i * 151 + 41) % size;
      const len = 2 + (i % 5), slope = (i % 3) - 1;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        const drawX = x + dx, drawY = y + dy;
        cc.save();
        cc.globalAlpha = 0.035 + (i % 4) * 0.008;
        cc.strokeStyle = i % 2 ? "#FFFFFF" : "#251B12";
        cc.lineWidth = 0.65;
        cc.beginPath();
        cc.moveTo(drawX, drawY);
        cc.lineTo(drawX + len, drawY + slope);
        cc.stroke();
        cc.restore();
      }
    }

    const configure = (canvas, srgb) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = Math.min(8, 4);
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

    const key = [
      color, repeatX, repeatY, bumpScale, neutral ? 1 : 0,
      mapOverride && mapOverride.uuid ? mapOverride.uuid : "procedural",
      bumpMapOverride && bumpMapOverride.uuid ? bumpMapOverride.uuid : "procedural-bump",
      roughnessMapOverride && roughnessMapOverride.uuid ? roughnessMapOverride.uuid : "procedural-rough",
      String(materialColor && materialColor.isColor ? materialColor.getHexString() : materialColor),
      sheenColor && sheenColor.isColor ? sheenColor.getHexString() : sheenColor,
      sheen, sheenRoughness, roughness, options.vertexColors ? 1 : 0, part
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
      crochetTextureKey: textures.key
    });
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
    stats: function () {
      let materials = 0, textureSets = 0;
      materialCache.forEach((entry) => { materials += entry.refs; });
      textureCache.forEach(() => { textureSets++; });
      return { cachedMaterials: materialCache.size, materialReferences: materials, cachedTextureSets: textureSets };
    }
  });
})(window);
