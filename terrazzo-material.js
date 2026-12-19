(function (root) {
  "use strict";
  const textureCache = new Map();
  const materialCache = new Map();

  function seededRandom(seed) {
    let s = (Math.floor(Number(seed) || 101) % 2147483647);
    if (s <= 0) s += 2147483646;
    return () => ((s = s * 16807 % 2147483647) - 1) / 2147483646;
  }
  function polygon(ctx, x, y, points) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(x + p[0], y + p[1]) : ctx.moveTo(x + p[0], y + p[1]));
    ctx.closePath();
  }
  function wrappedOffsets(center, min, max, size) {
    const xs = [0], ys = [0];
    if (center.x + min.x < 0) xs.push(size);
    if (center.x + max.x > size) xs.push(-size);
    if (center.y + min.y < 0) ys.push(size);
    if (center.y + max.y > size) ys.push(-size);
    return [xs, ys];
  }
  function makeMaps(THREE, options) {
    const o = Object.assign({
      baseColor: "#EFE3C8",
      chipColors: ["#C45C3E", "#DFB14B", "#9A968E", "#FAF6EE"],
      chipCount: 240, repeatX: 2.5, repeatY: 2.5, seed: 101, stripeColor: null,
      chipScaleX: 1, chipScaleY: 1, chipSizeScale: 1, chipWeights: null,
      grainCount: 24000, grainOpacity: 0.085, grainScaleX: 1, grainScaleY: 1, chipOpacity: 0.88, tint: "#FFFFFF"
    }, options || {});
    const key = JSON.stringify([o.baseColor, o.chipColors, o.chipCount, o.repeatX, o.repeatY, o.seed, o.stripeColor, o.chipScaleX, o.chipScaleY, o.chipSizeScale, o.chipWeights, o.chipOpacity, o.grainCount, o.grainOpacity, o.grainScaleX, o.grainScaleY]);
    let maps = textureCache.get(key);
    if (maps) { maps.refs++; return maps; }

    const size = 512, rand = seededRandom(o.seed);
    const canvases = ["color", "roughness", "bump"].map(() => {
      const c = document.createElement("canvas"); c.width = c.height = size; return c;
    });
    const [colorCanvas, roughCanvas, bumpCanvas] = canvases;
    const color = colorCanvas.getContext("2d"), rough = roughCanvas.getContext("2d"), bump = bumpCanvas.getContext("2d");
    color.fillStyle = o.baseColor; color.fillRect(0, 0, size, size);
    rough.fillStyle = "rgb(107,107,107)"; rough.fillRect(0, 0, size, size); // honed cement region ~0.42
    bump.fillStyle = "rgb(128,128,128)"; bump.fillRect(0, 0, size, size);

    // The mane uses the original 16 alternating casino sectors: 8 red blocks over a gold base.
    // CanvasTexture.flipY maps the top 62% of this image to the ring's outer band.
    if (o.stripeColor) {
      color.fillStyle = o.baseColor; color.fillRect(0, 0, size, size);
      color.fillStyle = o.stripeColor;
      const bandH = size, segW = size / 16;
      for (let k = 0; k < 8; k++) {
        const x = k * size / 8 - segW / 2;
        color.fillRect(x, 0, segW, bandH);
        if (x < 0) color.fillRect(x + size, 0, segW, bandH);
      }
    }

    // Mineral/sand aggregate. Edge grains are copied to the opposite side for seamless wrapping.
    // Fine mineral aggregate is deliberately more frequent than the visible chips. It creates
    // the peppered stone body between larger inclusions, and grain copies cross every tile edge.
    for (let i = 0; i < o.grainCount; i++) {
      const x = rand() * size, y = rand() * size, rawR = 0.55 + rand() * 1.4;
      const rx = rawR * o.grainScaleX, ry = rawR * o.grainScaleY;
      const a = o.grainOpacity * (0.48 + rand() * 0.78);
      const tone = rand();
      color.fillStyle = tone < 0.38
        ? "rgba(255,250,239," + a + ")"
        : tone < 0.70
          ? "rgba(125,104,77," + (a * 0.72) + ")"
          : tone < 0.88
            ? "rgba(150,147,137," + (a * 0.75) + ")"
            : "rgba(190,139,91," + (a * 0.72) + ")";
      const dx = x < rx ? [0, size] : x + rx > size ? [0, -size] : [0];
      const dy = y < ry ? [0, size] : y + ry > size ? [0, -size] : [0];
      dx.forEach(px => dy.forEach(py => color.fillRect(x + px, y + py, rx, ry)));
      bump.fillStyle = tone < 0.5 ? "rgb(131,131,131)" : "rgb(124,124,124)";
      dx.forEach(px => dy.forEach(py => bump.fillRect(x + px, y + py, rx, ry)));
    }

    // Irregular 4–7 sided mineral inclusions. Most remain small, with occasional medium and
    // large quartz flecks; part-specific UV compensation prevents the casino ring from streaking.
    const weights = Array.isArray(o.chipWeights) && o.chipWeights.length === o.chipColors.length
      ? o.chipWeights.map(v => Math.max(0, Number(v) || 0))
      : o.chipColors.map(() => 1);
    const weightTotal = weights.reduce((sum, v) => sum + v, 0) || weights.length;
    function pickChipColor() {
      let pick = rand() * weightTotal;
      for (let i = 0; i < o.chipColors.length; i++) {
        pick -= weights[i] || (weightTotal === weights.length ? 1 : 0);
        if (pick <= 0) return o.chipColors[i];
      }
      return o.chipColors[o.chipColors.length - 1];
    }
    for (let i = 0; i < o.chipCount; i++) {
      const x = rand() * size, y = rand() * size, tier = rand();
      const radius = (tier < 0.38 ? 2.5 + rand() * 2.0 : tier < 0.85 ? 5.0 + rand() * 3.5 : 9.0 + rand() * 5.5) * o.chipSizeScale;
      const sides = 4 + Math.floor(rand() * 4), rotation = rand() * Math.PI * 2, points = [];
      for (let j = 0; j < sides; j++) {
        const a = rotation + j * Math.PI * 2 / sides + (rand() - 0.5) * 0.42;
        const r = radius * (0.64 + rand() * 0.48);
        points.push([Math.cos(a) * r * o.chipScaleX, Math.sin(a) * r * o.chipScaleY]);
      }
      const min = { x: Math.min(...points.map(p => p[0])), y: Math.min(...points.map(p => p[1])) };
      const max = { x: Math.max(...points.map(p => p[0])), y: Math.max(...points.map(p => p[1])) };
      const [xs, ys] = wrappedOffsets({ x, y }, min, max, size);
      const chipColor = pickChipColor();
      const roughValue = Math.round(40 + rand() * 25); // polished mineral inclusions ~0.18
      const bumpValue = Math.round(130 + rand() * 15);
      xs.forEach(dx => ys.forEach(dy => {
        polygon(color, x + dx, y + dy, points);
        color.save(); color.globalAlpha = o.chipOpacity; color.fillStyle = chipColor; color.fill();
        color.globalAlpha = o.chipOpacity * 0.42; color.strokeStyle = "rgba(73,54,43,0.16)"; color.lineWidth = 1; color.stroke(); color.restore();
        polygon(rough, x + dx, y + dy, points);
        rough.fillStyle = "rgb(" + roughValue + "," + roughValue + "," + roughValue + ")"; rough.fill();
        polygon(bump, x + dx, y + dy, points);
        bump.fillStyle = "rgb(" + bumpValue + "," + bumpValue + "," + bumpValue + ")"; bump.fill();
      }));
    }

    const texture = (canvas, srgb) => {
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(o.repeatX, o.repeatY);
      t.anisotropy = Math.min(8, 4);
      t.generateMipmaps = true;
      if (srgb) t.encoding = THREE.sRGBEncoding;
      t.needsUpdate = true;
      return t;
    };
    maps = { key, refs: 1, map: texture(colorCanvas, true), roughnessMap: texture(roughCanvas, false), bumpMap: texture(bumpCanvas, false) };
    textureCache.set(key, maps);
    return maps;
  }

  function createTerrazzoMaterial(THREE, options) {
    const o = Object.assign({
      baseColor: "#EFE3C8", chipColors: ["#C45C3E", "#DFB14B", "#9A968E", "#FAF6EE"],
      chipCount: 240, repeatX: 2.5, repeatY: 2.5, seed: 101, stripeColor: null,
      chipScaleX: 1, chipScaleY: 1, chipSizeScale: 1, chipWeights: null, chipOpacity: 0.88, grainCount: 24000, grainOpacity: 0.085, grainScaleX: 1, grainScaleY: 1, envMapIntensity: 0.36,
      roughness: 0.32, metalness: 0.02, clearcoat: 0.45, clearcoatRoughness: 0.22, bumpScale: 0.008
    }, options || {});
    const materialKey = JSON.stringify([o.baseColor, o.chipColors, o.chipCount, o.repeatX, o.repeatY, o.seed, o.stripeColor, o.chipScaleX, o.chipScaleY, o.chipSizeScale, o.chipWeights, o.chipOpacity, o.grainCount, o.grainOpacity, o.grainScaleX, o.grainScaleY, o.tint, o.envMapIntensity, o.roughness, o.metalness, o.clearcoat, o.clearcoatRoughness, o.bumpScale]);
    const cached = materialCache.get(materialKey);
    if (cached) { cached.refs++; return cached.material; }
    const maps = makeMaps(THREE, o);
    const material = new THREE.MeshPhysicalMaterial({
      map: maps.map, roughnessMap: maps.roughnessMap, bumpMap: maps.bumpMap,
      bumpScale: o.bumpScale, roughness: o.roughness, metalness: o.metalness,
      clearcoat: o.clearcoat, clearcoatRoughness: o.clearcoatRoughness,
      vertexColors: false,
      color: new THREE.Color(o.tint).convertSRGBToLinear()
    });
    material.envMapIntensity = o.envMapIntensity;
    material.userData = { terrazzo: true, terrazzoMaps: maps, terrazzoKey: maps.key, baseColor: o.baseColor, terrazzoStripeCount: o.stripeColor ? 16 : 0, terrazzoOptions: { chipColors: o.chipColors.slice(), chipCount: o.chipCount, chipScaleX: o.chipScaleX, chipScaleY: o.chipScaleY, chipSizeScale: o.chipSizeScale, chipWeights: o.chipWeights && o.chipWeights.slice(), chipOpacity: o.chipOpacity, grainCount: o.grainCount, grainOpacity: o.grainOpacity, grainScaleX: o.grainScaleX, grainScaleY: o.grainScaleY, stripeColor: o.stripeColor } };
    materialCache.set(materialKey, { material, refs: 1, mapKey: maps.key });
    return material;
  }

  function releaseTerrazzoMaterial(material) {
    if (!material || !material.userData || !material.userData.terrazzo) return;
    let cacheKey = null, entry = null;
    for (const pair of materialCache.entries()) if (pair[1].material === material) { cacheKey = pair[0]; entry = pair[1]; break; }
    if (!entry || --entry.refs > 0) return;
    materialCache.delete(cacheKey);
    const maps = material.userData.terrazzoMaps;
    material.dispose();
    if (maps && --maps.refs <= 0) {
      maps.map.dispose(); maps.roughnessMap.dispose(); maps.bumpMap.dispose();
      textureCache.delete(entry.mapKey);
    }
  }
  function disposeTerrazzoTextures() {
    materialCache.forEach(entry => entry.material.dispose()); materialCache.clear();
    textureCache.forEach(maps => {
      maps.map.dispose(); maps.roughnessMap.dispose(); maps.bumpMap.dispose();
    });
    textureCache.clear();
  }
  root.ChibionTerrazzo = Object.freeze({
    createTerrazzoMaterial, releaseTerrazzoMaterial, disposeTerrazzoTextures,
    stats: () => ({ cachedMaterials: materialCache.size, cachedTextureSets: textureCache.size })
  });
})(window);
