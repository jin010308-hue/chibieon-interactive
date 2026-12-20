(function (root) {
  "use strict";

  // Procedural, tileable resin nebula maps. Keep this as a browser module:
  // Chibieon is a no-build Three.js r128 page, not a TypeScript/R3F project.
  const textureCache = new Map();
  const activeTextureSets = new Set();

  function seededRandom(seed) {
    let s = (Math.floor(Number(seed) || 777) % 2147483647);
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function normalHex(value, fallback) {
    const v = String(value || fallback || "#ffffff").trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : fallback;
  }

  function rgb(hex) {
    const h = normalHex(hex, "#ffffff").slice(1);
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }

  function rgba(hex, alpha) {
    const c = rgb(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + alpha + ")";
  }

  function mixHex(a, b, amount) {
    const ca = rgb(a), cb = rgb(b);
    const t = Math.max(0, Math.min(1, Number(amount) || 0));
    return "#" + ca.map(function (v, i) {
      return Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, "0");
    }).join("").toUpperCase();
  }

  function wrapOffsets(coord, radius, size) {
    const out = [0];
    if (coord - radius < 0) out.push(size);
    if (coord + radius > size) out.push(-size);
    return out;
  }

  function drawWrapped(ctx, x, y, radius, size, draw) {
    const xs = wrapOffsets(x, radius, size);
    const ys = wrapOffsets(y, radius, size);
    for (let i = 0; i < xs.length; i++) {
      for (let j = 0; j < ys.length; j++) draw(x + xs[i], y + ys[j]);
    }
  }

  function drawNebula(ctx, x, y, rx, ry, rotation, color, alpha, size) {
    const reach = Math.max(rx, ry) + 4;
    drawWrapped(ctx, x, y, reach, size, function (dx, dy) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rotation);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1);
      g.addColorStop(0, rgba(color, alpha));
      g.addColorStop(0.27, rgba(color, alpha * 0.82));
      g.addColorStop(0.58, rgba(color, alpha * 0.28));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawNebulaSwirl(ctx, x, y, rx, ry, rotation, color, alpha, size, phase) {
    const reach = Math.max(rx, ry) + 4;
    drawWrapped(ctx, x, y, reach, size, function (dx, dy) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rotation);
      ctx.scale(rx, ry);
      for (let arm = 0; arm < 2; arm++) {
        ctx.beginPath();
        for (let step = 0; step <= 96; step++) {
          const u = step / 96;
          const angle = u * Math.PI * 2.18 + arm * Math.PI + phase;
          const radius = 0.12 + u * 0.76;
          const px = Math.cos(angle) * radius;
          const py = Math.sin(angle) * radius * 0.58;
          if (step === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = rgba(color, alpha * 0.34);
        ctx.lineWidth = 0.027 + arm * 0.009;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowColor = rgba(color, alpha * 1.2);
        ctx.shadowBlur = 0.085;
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawSparkle(ctx, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2.4);
    ctx.quadraticCurveTo(x, y - r * 0.18, x + r * 0.22, y - r * 0.14);
    ctx.quadraticCurveTo(x + r * 2.4, y, x + r * 0.18, y + r * 0.18);
    ctx.quadraticCurveTo(x, y + r * 2.4, x - r * 0.18, y + r * 0.18);
    ctx.quadraticCurveTo(x - r * 2.4, y, x - r * 0.18, y - r * 0.18);
    ctx.quadraticCurveTo(x, y - r * 2.4, x, y - r * 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width * 0.5, height * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Continuous casino-chip inlay strip. The only visible transitions are the 16
  // intended gold/crimson sectors. No drawn glint bars, horizontal fades or glow bands:
  // physical clearcoat supplies the smooth resin reflection in 3D.
  // Soft, layered marbling made from overlapping radial clouds. No stroked paths:
  // avoiding line geometry here prevents the ring from acquiring artificial parallel streaks.
  function drawResinChipMarbling(ctx, x, top, width, height, baseColor, accentColor, lightColor, rand, size) {
    const deep = mixHex(baseColor, "#210B25", 0.44);
    const pearl = mixHex(baseColor, "#FFF4D8", 0.72);
    const glow = mixHex(baseColor, lightColor, 0.76);
    const warm = mixHex(baseColor, accentColor, 0.32);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, top, width, height);
    ctx.clip();
    ctx.globalCompositeOperation = "screen";

    // Broad cloudy pools create the translucent, poured-resin depth seen in the reference.
    for (let i = 0; i < 3; i++) {
      const cx = x + width * (0.18 + rand() * 0.64);
      const cy = top + height * (0.16 + rand() * 0.68);
      const rx = width * (0.24 + rand() * 0.18);
      const ry = height * (0.10 + rand() * 0.08);
      const color = i === 1 ? pearl : (i === 2 ? warm : glow);
      drawNebula(ctx, cx, cy, rx, ry, rand() * Math.PI, color, 0.23 + rand() * 0.08, size);
    }

    // An interrupted spiral of soft cloud lobes suggests a galaxy without drawing visible lines.
    const centerX = x + width * (0.34 + rand() * 0.32);
    const centerY = top + height * (0.34 + rand() * 0.32);
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const angle = phase + t * Math.PI * 1.72;
      const orbitX = width * (0.035 + t * 0.20);
      const orbitY = height * (0.018 + t * 0.13);
      drawNebula(
        ctx,
        centerX + Math.cos(angle) * orbitX,
        centerY + Math.sin(angle) * orbitY,
        width * (0.12 + rand() * 0.035),
        height * (0.045 + rand() * 0.03),
        angle + Math.PI * 0.5,
        i % 2 ? pearl : glow,
        0.25 + rand() * 0.08,
        size
      );
    }

    // Dark amber/burgundy inclusions add depth, but remain diffuse rather than linear.
    ctx.globalCompositeOperation = "multiply";
    drawNebula(
      ctx,
      x + width * (0.24 + rand() * 0.52),
      top + height * (0.22 + rand() * 0.56),
      width * 0.38,
      height * 0.19,
      rand() * Math.PI,
      deep,
      0.10,
      size
    );
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 3; i++) {
      drawNebula(
        ctx,
        x + width * (0.15 + rand() * 0.70),
        top + height * (0.15 + rand() * 0.70),
        width * 0.09,
        height * 0.045,
        rand() * Math.PI,
        i % 2 ? pearl : glow,
        0.20,
        size
      );
    }
    ctx.restore();
  }

  // Continuous casino-chip inlay with softly feathered inner/outer edges.
  // The two old full-width rectangular beds are intentionally gone: they produced
  // a pair of visible concentric lines at the V=0.30 and V=0.70 boundaries.
  function drawResinChipRing(ctx, options, size, rand) {
    const colors = options.stripeColors || [options.baseColor, "#790024"];
    const count = Math.max(8, Number(options.stripeCount) || 16);
    const segment = size / count;
    const top = size * 0.30;
    const bottom = size * 0.70;
    const height = bottom - top;
    const lightColor = (options.nebulaColors && options.nebulaColors[0]) || "#FFD15A";

    for (let k = 0; k < count; k++) {
      const color = colors[k % colors.length];
      const accent = colors[(k + 1) % colors.length] || lightColor;
      const inset = segment * 0.035;
      const x = k * segment + inset;
      const width = segment - inset * 2;
      const tileCanvas = document.createElement("canvas");
      tileCanvas.width = Math.max(2, Math.ceil(width));
      tileCanvas.height = Math.ceil(height);
      const tileCtx = tileCanvas.getContext("2d");
      if (!tileCtx) continue;

      tileCtx.fillStyle = color;
      tileCtx.fillRect(0, 0, tileCanvas.width, tileCanvas.height);

      // Multiply two smooth alpha masks instead of cutting a rectangular band:
      // X separates chip sectors; Y rolls the pigment into the ring bevel without a hard line.
      const xMask = tileCtx.createLinearGradient(0, 0, tileCanvas.width, 0);
      xMask.addColorStop(0, "rgba(255,255,255,0)");
      xMask.addColorStop(0.075, "rgba(255,255,255,0.90)");
      xMask.addColorStop(0.16, "rgba(255,255,255,1)");
      xMask.addColorStop(0.84, "rgba(255,255,255,1)");
      xMask.addColorStop(0.925, "rgba(255,255,255,0.90)");
      xMask.addColorStop(1, "rgba(255,255,255,0)");
      tileCtx.globalCompositeOperation = "destination-in";
      tileCtx.fillStyle = xMask;
      tileCtx.fillRect(0, 0, tileCanvas.width, tileCanvas.height);

      const yMask = tileCtx.createLinearGradient(0, 0, 0, tileCanvas.height);
      yMask.addColorStop(0, "rgba(255,255,255,0)");
      yMask.addColorStop(0.08, "rgba(255,255,255,0.68)");
      yMask.addColorStop(0.19, "rgba(255,255,255,1)");
      yMask.addColorStop(0.81, "rgba(255,255,255,1)");
      yMask.addColorStop(0.92, "rgba(255,255,255,0.68)");
      yMask.addColorStop(1, "rgba(255,255,255,0)");
      tileCtx.fillStyle = yMask;
      tileCtx.fillRect(0, 0, tileCanvas.width, tileCanvas.height);
      tileCtx.globalCompositeOperation = "source-over";

      ctx.drawImage(tileCanvas, x, top, width, height);
      drawResinChipMarbling(ctx, x, top, width, height, color, accent, lightColor, rand, size);
      tileCanvas.width = 0;
      tileCanvas.height = 0;
    }

    // Fine suspended foil particles: round micro-flakes only, never streaks or crosses.
    const flakes = Math.round(options.starCount * 0.52);
    for (let i = 0; i < flakes; i++) {
      const sector = Math.floor(rand() * count);
      const x = sector * segment + segment * (0.12 + rand() * 0.76);
      const y = top + height * (0.08 + rand() * 0.84);
      const radius = 0.26 + rand() * 0.62;
      const color = i % 5 === 0 ? "#FFF7DD" : (i % 2 ? "#F1C96E" : "#DDA84C");
      ctx.save();
      ctx.globalAlpha = 0.18 + rand() * 0.30;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawResinChipRingGlow(ctx, options, size) {
    const top = size * 0.30;
    const bottom = size * 0.70;
    const height = bottom - top;
    const count = Math.max(8, Number(options.stripeCount) || 16);
    const segment = size / count;
    const rand = seededRandom((Number(options.seed) || 777) + 1907);
    const glowColors = ["#FFF7DA", "#FFE9A8", "#FFD078"];

    // Local diffuse glows follow the resin clouds. No full-width fillRect, so neither
    // boundary produces a continuous emissive contour around the head.
    for (let k = 0; k < count; k++) {
      const x = k * segment + segment * 0.04;
      const width = segment * 0.92;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, top, width, height);
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        drawNebula(
          ctx,
          x + width * (0.22 + rand() * 0.56),
          top + height * (0.24 + rand() * 0.52),
          width * (0.18 + rand() * 0.06),
          height * (0.07 + rand() * 0.04),
          rand() * Math.PI,
          glowColors[i],
          0.055 + rand() * 0.025,
          size
        );
      }
      ctx.restore();
    }

    const pinpricks = Math.max(18, Math.round(options.starCount * 0.018));
    for (let i = 0; i < pinpricks; i++) {
      const x = rand() * size;
      const y = top + height * (0.10 + rand() * 0.80);
      const radius = 0.38 + rand() * 0.18;
      ctx.fillStyle = i % 4 === 0
        ? "rgba(255,248,220,0.19)"
        : "rgba(232,180,74,0.14)";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function createTextureSet(THREE, options) {
    const size = options.size || 768;
    const cacheKey = JSON.stringify({
      baseColor: options.baseColor,
      nebulaColors: options.nebulaColors,
      starColors: options.starColors,
      nebulaCount: options.nebulaCount,
      starCount: options.starCount,
      repeatX: options.repeatX,
      repeatY: options.repeatY,
      flowSpeedX: options.flowSpeedX,
      flowSpeedY: options.flowSpeedY,
      seed: options.seed,
      stripeColors: options.stripeColors || [],
      stripeCount: options.stripeCount || 0,
      stripeCoverage: options.stripeCoverage || 0,
      ringPattern: !!options.ringPattern,
      roughness: options.roughness,
      metalness: options.metalness,
      clearcoat: options.clearcoat,
      clearcoatRoughness: options.clearcoatRoughness,
      envMapIntensity: options.envMapIntensity
    });
    const existing = textureCache.get(cacheKey);
    if (existing) {
      existing.refs++;
      activeTextureSets.add(existing);
      return existing;
    }

    const rand = seededRandom(options.seed);
    const colorCanvas = document.createElement("canvas");
    const emissiveCanvas = document.createElement("canvas");
    const roughnessCanvas = document.createElement("canvas");
    [colorCanvas, emissiveCanvas, roughnessCanvas].forEach(function (canvas) {
      canvas.width = size;
      canvas.height = size;
    });

    const colorCtx = colorCanvas.getContext("2d");
    const emissiveCtx = emissiveCanvas.getContext("2d");
    const roughCtx = roughnessCanvas.getContext("2d");
    if (!colorCtx || !emissiveCtx || !roughCtx) throw new Error("Galaxy canvas context unavailable");

    // Ring material keeps the casino's alternating 16-part silhouette underneath the nebula.
    colorCtx.fillStyle = options.baseColor;
    colorCtx.fillRect(0, 0, size, size);
    if (options.ringPattern) {
      drawResinChipRing(colorCtx, options, size, rand);
    } else if (options.stripeColors && options.stripeColors.length && options.stripeCount > 0) {
      const segment = size / options.stripeCount;
      const coverage = Math.max(0.25, Math.min(1, options.stripeCoverage || 1));
      for (let k = 0; k < options.stripeCount; k++) {
        colorCtx.fillStyle = options.stripeColors[k % options.stripeColors.length];
        colorCtx.fillRect(k * segment, 0, Math.ceil(segment) + 1, size * coverage);
      }
    }

    emissiveCtx.fillStyle = "#000000";
    emissiveCtx.fillRect(0, 0, size, size);
    if (options.ringPattern) drawResinChipRingGlow(emissiveCtx, options, size);
    roughCtx.fillStyle = "rgb(34,34,34)";
    roughCtx.fillRect(0, 0, size, size);

    // Fine resin depth: subtle, deterministic base grain, with matching non-color height response.
    for (let i = 0; i < 12500; i++) {
      const x = rand() * size, y = rand() * size;
      const bright = rand() > 0.48;
      const a = 0.025 + rand() * 0.09;
      colorCtx.fillStyle = bright ? "rgba(255,255,255," + a + ")" : "rgba(4,3,18," + a + ")";
      colorCtx.fillRect(x, y, 1, 1);
      const v = bright ? 78 + Math.floor(rand() * 35) : 22 + Math.floor(rand() * 18);
      roughCtx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      roughCtx.fillRect(x, y, 1, 1);
    }

    // Layered elliptical clouds form drifting Milky Way bands rather than flat colored dots.
    colorCtx.globalCompositeOperation = "screen";
    emissiveCtx.globalCompositeOperation = "lighter";
    const nebulaLayers = options.ringPattern ? 0 : Math.max(1, Math.round(options.nebulaCount * 1.42));
    for (let i = 0; i < nebulaLayers; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 54 + rand() * 142;
      const ry = 22 + rand() * 66;
      const color = options.nebulaColors[Math.floor(rand() * options.nebulaColors.length)];
      const alpha = 0.22 + rand() * 0.18;
      const rot = rand() * Math.PI;
      const phase = rand() * Math.PI * 2;
      drawNebula(colorCtx, x, y, rx, ry, rot, color, alpha, size);
      if (!options.ringPattern) {
        drawNebulaSwirl(colorCtx, x, y, rx * 0.94, ry * 0.94, rot, color, alpha * 0.78, size, phase);
      }
      drawNebula(emissiveCtx, x, y, rx * 0.40, ry * 0.40, rot, color, alpha * 0.72, size);
      if (!options.ringPattern) {
        drawNebulaSwirl(emissiveCtx, x, y, rx * 0.62, ry * 0.62, rot, color, alpha * 0.52, size, phase);
      }
      drawNebula(roughCtx, x, y, rx * 0.72, ry * 0.72, rot, "#8C8C8C", 0.13, size);
    }
    colorCtx.globalCompositeOperation = "source-over";
    emissiveCtx.globalCompositeOperation = "source-over";

    // Wrapped stars: every mark touching one edge is repeated on the opposite edge.
    const stars = options.starColors;
    const glitterLayers = Math.max(1, Math.round(options.starCount * (options.ringPattern ? 0.045 : 1.85)));
    for (let i = 0; i < glitterLayers; i++) {
      const x = rand() * size;
      const y = options.ringPattern ? size * (0.30 + rand() * 0.40) : rand() * size;
      const color = stars[Math.floor(rand() * stars.length)];
      const tier = rand();
      if (options.ringPattern) {
        const r = 0.38 + rand() * 0.48;
        const alpha = 0.18 + rand() * 0.28;
        drawWrapped(colorCtx, x, y, r + 1, size, function (dx, dy) {
          colorCtx.fillStyle = rgba(color, alpha);
          colorCtx.beginPath();
          colorCtx.arc(dx, dy, r, 0, Math.PI * 2);
          colorCtx.fill();
        });
      } else if (tier < 0.77) {
        const r = 0.65 + rand() * 1.25;
        const alpha = 0.46 + rand() * 0.50;
        drawWrapped(colorCtx, x, y, r + 2, size, function (dx, dy) {
          colorCtx.fillStyle = rgba(color, alpha);
          colorCtx.beginPath(); colorCtx.arc(dx, dy, r, 0, Math.PI * 2); colorCtx.fill();
        });
        drawWrapped(roughCtx, x, y, r + 2, size, function (dx, dy) {
          roughCtx.fillStyle = "rgb(20,20,20)";
          roughCtx.beginPath(); roughCtx.arc(dx, dy, r, 0, Math.PI * 2); roughCtx.fill();
        });
      } else if (tier < 0.945) {
        const r = 1.55 + rand() * 1.65;
        drawWrapped(colorCtx, x, y, r * 2.5, size, function (dx, dy) {
          colorCtx.save();
          colorCtx.shadowColor = color; colorCtx.shadowBlur = r * 2.8;
          colorCtx.fillStyle = color;
          colorCtx.beginPath(); colorCtx.arc(dx, dy, r, 0, Math.PI * 2); colorCtx.fill();
          colorCtx.restore();
        });
        drawWrapped(emissiveCtx, x, y, r * 2.5, size, function (dx, dy) {
          emissiveCtx.fillStyle = rgba(color, 0.82);
          emissiveCtx.beginPath(); emissiveCtx.arc(dx, dy, r * 1.35, 0, Math.PI * 2); emissiveCtx.fill();
        });
      } else {
        const r = 2.4 + rand() * 2.8;
        drawWrapped(colorCtx, x, y, r * 2.6, size, function (dx, dy) {
          colorCtx.save();
          colorCtx.shadowColor = color; colorCtx.shadowBlur = r * 3.8;
          drawSparkle(colorCtx, dx, dy, r, color);
          colorCtx.restore();
        });
        drawWrapped(emissiveCtx, x, y, r * 2.8, size, function (dx, dy) {
          emissiveCtx.save();
          emissiveCtx.shadowColor = color; emissiveCtx.shadowBlur = r * 4;
          drawSparkle(emissiveCtx, dx, dy, r * 0.82, color);
          emissiveCtx.restore();
        });
      }
    }

    // A small number of brighter gold/cyan flecks create the resin's suspended glitter depth.
    if (!options.ringPattern) for (let i = 0; i < Math.floor(options.starCount * 0.075); i++) {
      const x = rand() * size, y = rand() * size, r = 0.7 + rand() * 1.3;
      const color = i % 2 ? "#FFE8A3" : "#B8E7FF";
      drawWrapped(colorCtx, x, y, r + 2, size, function (dx, dy) {
        colorCtx.fillStyle = rgba(color, 0.7);
        colorCtx.beginPath(); colorCtx.arc(dx, dy, r, 0, Math.PI * 2); colorCtx.fill();
      });
      drawWrapped(emissiveCtx, x, y, r + 2, size, function (dx, dy) {
        emissiveCtx.fillStyle = rgba(color, 0.42);
        emissiveCtx.beginPath(); emissiveCtx.arc(dx, dy, r * 1.4, 0, Math.PI * 2); emissiveCtx.fill();
      });
    }

    const makeTexture = function (canvas, colorMap) {
      const texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(options.repeatX, options.repeatY);
      texture.anisotropy = 4;
      // Three.js r128 uses encoding, not the later colorSpace API.
      if (colorMap) texture.encoding = THREE.sRGBEncoding;
      texture.needsUpdate = true;
      return texture;
    };

    const set = {
      key: cacheKey,
      map: makeTexture(colorCanvas, true),
      emissiveMap: makeTexture(emissiveCanvas, true),
      roughnessMap: makeTexture(roughnessCanvas, false),
      speedX: options.flowSpeedX,
      speedY: options.flowSpeedY,
      phaseX: 0,
      phaseY: 0,
      refs: 1
    };
    textureCache.set(cacheKey, set);
    activeTextureSets.add(set);
    return set;
  }

  function createGalaxyMaterial(THREE, suppliedOptions) {
    const options = Object.assign({
      baseColor: "#15143A",
      nebulaColors: ["#4B2B8C", "#38B6FF", "#B565D9"],
      starColors: ["#FFFFFF", "#FFE8A3", "#B8E7FF", "#F8C8FF"],
      starCount: 520,
      nebulaCount: 30,
      emissiveIntensity: 0.42,
      repeatX: 1,
      repeatY: 1,
      flowSpeedX: 0.012,
      flowSpeedY: 0.006,
      seed: 777,
      size: 768
    }, suppliedOptions || {});
    options.baseColor = normalHex(options.baseColor, "#15143A");
    options.nebulaColors = (options.nebulaColors || []).map(function (c) { return normalHex(c, "#4B2B8C"); });
    options.starColors = (options.starColors || []).map(function (c) { return normalHex(c, "#FFFFFF"); });
    options.stripeColors = (options.stripeColors || []).map(function (c) { return normalHex(c, options.baseColor); });
    options.repeatX = Math.max(0.01, Number(options.repeatX) || 1);
    options.repeatY = Math.max(0.01, Number(options.repeatY) || 1);
    options.flowSpeedX = Number(options.flowSpeedX) || 0.012;
    options.flowSpeedY = Number(options.flowSpeedY) || 0.006;

    const set = createTextureSet(THREE, options);
    const material = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      map: set.map,
      emissive: new THREE.Color("#FFFFFF"),
      emissiveMap: set.emissiveMap,
      emissiveIntensity: options.emissiveIntensity,
      roughnessMap: set.roughnessMap,
      roughness: Number.isFinite(options.roughness) ? options.roughness : 0.14,
      metalness: Number.isFinite(options.metalness) ? options.metalness : 0.08,
      clearcoat: Number.isFinite(options.clearcoat) ? options.clearcoat : 1.0,
      clearcoatRoughness: Number.isFinite(options.clearcoatRoughness) ? options.clearcoatRoughness : 0.06,
      envMapIntensity: Number.isFinite(options.envMapIntensity) ? options.envMapIntensity : 0.9
    });
    // Smooth spectral tint only. The old custom softbox half-vector created
    // sharp highlight bands along the rear bevel; standard clearcoat now handles gloss.
    const facingTint = options.ringPattern ? "0.022" : "0.065";
    material.onBeforeCompile = function (shader) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <output_fragment>",
        "float chibiGalaxyFacing = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n" +
        "vec3 chibiGalaxyIri = mix(vec3(0.18, 0.46, 0.92), vec3(0.84, 0.30, 0.72), smoothstep(0.08, 0.92, chibiGalaxyFacing));\n" +
        "outgoingLight = mix(outgoingLight, outgoingLight * 0.72 + chibiGalaxyIri * 0.28, " + facingTint + " * (1.0 - chibiGalaxyFacing));\n" +
        "#include <output_fragment>"
      );
    };
    material.customProgramCacheKey = function () {
      return "chibion-galaxy-resin-r128-v2-smooth" + (options.ringPattern ? "-chip-ring" : "-nebula-surface");
    };
    material.userData = Object.assign({}, material.userData, {
      galaxyMaterial: true,
      galaxyTextureKey: set.key,
      galaxyBaseColor: options.baseColor,
      galaxyFlowSpeedX: set.speedX,
      galaxyFlowSpeedY: set.speedY,
      galaxyStripeCount: options.stripeCount || 0,
      galaxyStripeColors: (options.stripeColors || []).slice(),
      galaxyEmissiveIntensity: options.emissiveIntensity,
      galaxyRingPattern: !!options.ringPattern,
      galaxyRingNebula: !!options.ringPattern,
      galaxyRingNebulaClouds: options.ringPattern ? Math.max(8, Number(options.stripeCount) || 16) * 12 : 0
    });
    return material;
  }

  function createGoldFeatureMaterial(THREE) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color("#F5D061").convertSRGBToLinear(),
      metalness: 0.92,
      roughness: 0.16,
      emissive: new THREE.Color("#8A6314").convertSRGBToLinear(),
      emissiveIntensity: 0.25,
      envMapIntensity: 0.95
    });
  }

  function updateGalaxyAnimation(delta, elapsed) {
    const dt = Math.max(0, Math.min(Number(delta) || 0, 0.05));
    const time = Number.isFinite(elapsed) ? elapsed : 0;
    activeTextureSets.forEach(function (set) {
      // The subtle pulse prevents all nebula layers from looking like one rigid scrolling sheet.
      const pulse = 1 + 0.035 * Math.sin(time * 0.42 + (set.key.length % 17));
      set.phaseX = (set.phaseX + set.speedX * dt * pulse) % 1;
      set.phaseY = (set.phaseY + set.speedY * dt * pulse) % 1;
      [set.map, set.emissiveMap, set.roughnessMap].forEach(function (texture) {
        texture.offset.set(set.phaseX, set.phaseY);
      });
    });
  }

  function releaseGalaxyMaterial(material) {
    if (!material || !material.userData || !material.userData.galaxyMaterial) return;
    const key = material.userData.galaxyTextureKey;
    const set = textureCache.get(key);
    material.dispose();
    material.userData.galaxyMaterial = false;
    if (!set) return;
    set.refs--;
    if (set.refs > 0) return;
    set.map.dispose();
    set.emissiveMap.dispose();
    set.roughnessMap.dispose();
    activeTextureSets.delete(set);
    textureCache.delete(key);
  }

  function disposeGalaxyTextures() {
    textureCache.forEach(function (set) {
      set.map.dispose();
      set.emissiveMap.dispose();
      set.roughnessMap.dispose();
    });
    textureCache.clear();
    activeTextureSets.clear();
  }

  root.ChibionGalaxy = Object.freeze({
    createGalaxyMaterial: createGalaxyMaterial,
    createGoldFeatureMaterial: createGoldFeatureMaterial,
    updateGalaxyAnimation: updateGalaxyAnimation,
    releaseGalaxyMaterial: releaseGalaxyMaterial,
    disposeGalaxyTextures: disposeGalaxyTextures,
    stats: function () {
      let refs = 0;
      textureCache.forEach(function (set) { refs += set.refs; });
      return { cachedTextureSets: textureCache.size, activeTextureSets: activeTextureSets.size, references: refs };
    }
  });
})(window);
