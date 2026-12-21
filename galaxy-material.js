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

  // Casino-chip ring maps for the galaxy resin skin (user reference 2026-12-21:
  // gold glitter ring with deep crimson inlay tiles, each filled with a swirling galaxy,
  // on the face AND on the outer side wall).
  //
  // Layout: U = 16 chip sectors around the ring; V = the ring's whole cross-section
  // profile by arc length (front face -> outer wall -> rear face -> hole wall), so every
  // sector is one continuous, vertically tileable column. Gold fills every column; the
  // crimson tile of every other sector covers one V range (ringJewelBand) that runs from
  // the front face's middle, over the outer wall, to the rear face's middle.
  // Old approach (removed): pigment lived in a V=.30-.70 band with alpha-feathered
  // edges and the UV profile jumped .30 -> .70 at each bevel/wall junction. Those two
  // feather rows rendered as the two unwanted lines running around the ring's side,
  // and the faint marbling did not read as a galaxy.
  function drawResinChipRingMaps(colorCtx, emissiveCtx, roughCtx, options, width, height, rand) {
    const colors = options.stripeColors.length ? options.stripeColors : [options.baseColor, "#790024"];
    const count = Math.max(8, Number(options.stripeCount) || 16);
    const segW = width / count;
    const band = Array.isArray(options.ringJewelBand) ? options.ringJewelBand : [0, 1];
    const light = (options.nebulaColors && options.nebulaColors[0]) || "#FFD15A";
    // Draw each sector in an isotropic work space (1 px = same world length in U and V),
    // then stretch it onto the texture, so clouds and stars are not squashed on the model.
    const aspect = Math.max(0.2, Math.min(8, Number(options.ringAspect) || 1.4));
    const work = document.createElement("canvas");
    work.width = Math.ceil(segW);
    work.height = Math.max(64, Math.round(height / aspect));
    const ctx = work.getContext("2d");
    if (!ctx) return;
    const W = work.width, H = work.height;

    // Vertically wrapped primitives (V wraps on the hidden hole wall).
    const wrapY = function (y, reach, draw) {
      draw(y);
      if (y - reach < 0) draw(y + H);
      if (y + reach > H) draw(y - H);
    };
    const cloud = function (x, y, rx, ry, rot, color, alpha) {
      wrapY(y, Math.max(rx, ry), function (yy) {
        ctx.save();
        ctx.translate(x, yy);
        ctx.rotate(rot);
        ctx.scale(rx, ry);
        const g = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1);
        g.addColorStop(0, rgba(color, alpha));
        g.addColorStop(0.35, rgba(color, alpha * 0.66));
        g.addColorStop(0.7, rgba(color, alpha * 0.2));
        g.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    };
    // A spiral arm built from many small, elongated soft lobes along a log spiral:
    // reads as a swirl, but has no stroked line that could become a hard streak.
    const arm = function (cx, cy, radius, phase, color, alpha, tilt) {
      const lobes = 16;
      for (let i = 0; i < lobes; i++) {
        const t = i / (lobes - 1);
        const a = phase + t * Math.PI * 1.7;
        const rr = radius * (0.10 + t * 0.9);
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * tilt;
        const lobe = radius * (0.17 - t * 0.09);
        cloud(cx + x, cy + y, lobe * 1.9, lobe * 0.55, a + Math.PI * 0.5, color, alpha * (1 - t * 0.6));
      }
    };
    const dot = function (x, y, r, color, alpha) {
      wrapY(y, r + 1, function (yy) {
        ctx.fillStyle = rgba(color, alpha);
        ctx.beginPath();
        ctx.arc(x, yy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    // Paint one sector look into the work canvas and return its draw plan for the
    // emissive/roughness passes (same random layout, so glow sits on the bright swirls).
    const paint = function (pigment, jewel, r) {
      const base = jewel ? mixHex(pigment, "#14020C", 0.18) : mixHex(pigment, light, 0.38);
      const deep = jewel ? mixHex(pigment, "#0E0110", 0.6) : mixHex(pigment, "#7A3A00", 0.35);
      // Crimson tiles get the reference's pink/orange/violet nebula; other Color Studio
      // themes (green, blue...) glow in lighter tints of their own pigment instead.
      const pc = rgb(pigment);
      const reddish = pc[0] > pc[1] * 1.6 && pc[0] > pc[2] * 1.2;
      const glows = jewel
        ? (reddish
          ? [mixHex(pigment, "#FF2E62", 0.70), mixHex(pigment, "#FF4FB0", 0.72), mixHex(pigment, "#FF8A3A", 0.66), mixHex(pigment, "#C060FF", 0.5)]
          : [mixHex(pigment, "#FFFFFF", 0.5), mixHex(pigment, light, 0.55), mixHex(pigment, "#FFFFFF", 0.32), mixHex(pigment, "#B8E7FF", 0.42)])
        : [mixHex(light, "#FFF1A0", 0.5), mixHex(light, "#FFFFFF", 0.3), mixHex(pigment, "#FFB21E", 0.6)];
      const core = jewel ? "#FFD6EC" : "#FFFBEA";
      const plan = { glows: [], flakes: [] };

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "multiply";
      for (let i = 0; i < 8; i++) {
        cloud(r() * W, r() * H, W * (0.3 + r() * 0.4), W * (0.14 + r() * 0.2), r() * Math.PI, deep, jewel ? (reddish ? 0.8 : 0.45) : 0.38);
      }
      ctx.globalCompositeOperation = "screen";
      const galaxies = Math.max(2, Math.round(H / (W * 1.25)));
      for (let g = 0; g < galaxies; g++) {
        const cx = W * (0.25 + r() * 0.5), cy = (g + 0.2 + r() * 0.6) * H / galaxies;
        const rad = W * (0.5 + r() * 0.2), phase = r() * Math.PI * 2, tilt = 0.55 + r() * 0.4;
        const ga = glows[g % glows.length], gb = glows[(g + 1) % glows.length];
        cloud(cx, cy, rad * 0.85, rad * 0.85 * tilt, 0, ga, jewel ? 0.22 : 0.14);
        arm(cx, cy, rad, phase, ga, jewel ? 0.62 : 0.3, tilt);
        arm(cx, cy, rad, phase + Math.PI, gb, jewel ? 0.55 : 0.26, tilt);
        cloud(cx, cy, rad * 0.13, rad * 0.11, 0, core, jewel ? 0.9 : 0.45);
        plan.glows.push([cx, cy, rad * 0.7, rad * 0.7 * tilt, ga]);
      }
      for (let i = 0; i < (jewel ? 16 : 10); i++) {
        const c = glows[i % glows.length];
        const args = [r() * W, r() * H, W * (0.14 + r() * 0.26), W * (0.04 + r() * 0.07), r() * Math.PI];
        cloud(args[0], args[1], args[2], args[3], args[4], c, 0.22 + r() * 0.18);
      }
      ctx.globalCompositeOperation = "source-over";
      // Glitter: dense fine gold/white flakes on gold, sparser bright stars on crimson.
      const flakes = Math.round((jewel ? 0.014 : 0.09) * W * H / 10);
      for (let i = 0; i < flakes; i++) {
        const x = r() * W, y = r() * H, rad = 0.35 + r() * (jewel ? 0.6 : 0.9);
        const c = jewel ? (r() < 0.7 ? "#FFFFFF" : "#FFC7E0")
          : (r() < 0.35 ? "#FFFFFF" : (r() < 0.5 ? "#FFF3A8" : mixHex(pigment, "#3A1A00", 0.3)));
        const a = 0.35 + r() * 0.6;
        dot(x, y, rad, c, a);
        if (a > 0.75) plan.flakes.push([x, y, rad, c]);
      }
      for (let i = 0; i < (jewel ? 5 : 3); i++) {
        const x = W * (0.1 + r() * 0.8), y = r() * H, rad = 1.0 + r() * 1.3;
        wrapY(y, rad * 3, function (yy) {
          ctx.save();
          ctx.shadowColor = "#FFFFFF";
          ctx.shadowBlur = rad * 3;
          drawSparkle(ctx, x, yy, rad, "#FFFFFF");
          ctx.restore();
        });
        plan.flakes.push([x, y, rad * 1.4, "#FFFFFF"]);
      }
      return plan;
    };
    const paintGlow = function (plan) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      plan.glows.forEach(function (g) { cloud(g[0], g[1], g[2], g[3], 0, g[4], 0.24); });
      plan.flakes.forEach(function (f) { dot(f[0], f[1], f[2], f[3], 0.7); });
      ctx.globalCompositeOperation = "source-over";
    };
    const paintRough = function (plan) {
      ctx.fillStyle = "rgb(30,30,30)";
      ctx.fillRect(0, 0, W, H);
      plan.flakes.forEach(function (f) { dot(f[0], f[1], f[2], "#0A0A0A", 1); });
    };
    // Copy work -> map. With a band, only that V range (front face middle .. rear face
    // middle) is copied, which gives the crimson tile its crisp inlay edge.
    // CanvasTexture uses flipY, so V=0 is the canvas bottom row.
    const blit = function (target, k, v0, v1) {
      const top = 1 - v1, span = v1 - v0;
      target.drawImage(work, 0, top * H, W, span * H, k * segW, top * height, segW, span * height);
    };

    for (let k = 0; k < count; k++) {
      const pigment = colors[k % colors.length];
      const jewel = (k % colors.length) === 1;
      // Every sector gets the gold glitter galaxy over its full column...
      const goldPigment = jewel ? colors[0] : pigment;
      let plan = paint(goldPigment, false, rand);
      blit(colorCtx, k, 0, 1);
      paintGlow(plan); blit(emissiveCtx, k, 0, 1);
      paintRough(plan); blit(roughCtx, k, 0, 1);
      if (!jewel) continue;
      // ...and jewel sectors get the crimson galaxy tile on top, inside the band.
      plan = paint(pigment, true, rand);
      blit(colorCtx, k, band[0], band[1]);
      paintGlow(plan); blit(emissiveCtx, k, band[0], band[1]);
      paintRough(plan); blit(roughCtx, k, band[0], band[1]);
    }
    work.width = 0;
    work.height = 0;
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
      ringAspect: options.ringAspect || 0,
      ringJewelBand: options.ringJewelBand || null,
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
    // The ring texture is twice as wide: 16 sectors around U need more texels than V.
    const width = options.ringPattern ? size * 2 : size;
    [colorCanvas, emissiveCanvas, roughnessCanvas].forEach(function (canvas) {
      canvas.width = width;
      canvas.height = size;
    });

    const colorCtx = colorCanvas.getContext("2d");
    const emissiveCtx = emissiveCanvas.getContext("2d");
    const roughCtx = roughnessCanvas.getContext("2d");
    if (!colorCtx || !emissiveCtx || !roughCtx) throw new Error("Galaxy canvas context unavailable");

    if (options.ringPattern) {
      // The ring draws all three maps itself (sector galaxies, glow, gloss) and skips
      // the body's grain/nebula/star passes, which assume a square tile.
      drawResinChipRingMaps(colorCtx, emissiveCtx, roughCtx, options, width, size, rand);
    } else {
      colorCtx.fillStyle = options.baseColor;
      colorCtx.fillRect(0, 0, size, size);
      if (options.stripeColors && options.stripeColors.length && options.stripeCount > 0) {
        const segment = size / options.stripeCount;
        const coverage = Math.max(0.25, Math.min(1, options.stripeCoverage || 1));
        for (let k = 0; k < options.stripeCount; k++) {
          colorCtx.fillStyle = options.stripeColors[k % options.stripeColors.length];
          colorCtx.fillRect(k * segment, 0, Math.ceil(segment) + 1, size * coverage);
        }
      }

      emissiveCtx.fillStyle = "#000000";
      emissiveCtx.fillRect(0, 0, size, size);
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
      const nebulaLayers = Math.max(1, Math.round(options.nebulaCount * 1.42));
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
        drawNebulaSwirl(colorCtx, x, y, rx * 0.94, ry * 0.94, rot, color, alpha * 0.78, size, phase);
        drawNebula(emissiveCtx, x, y, rx * 0.40, ry * 0.40, rot, color, alpha * 0.72, size);
        drawNebulaSwirl(emissiveCtx, x, y, rx * 0.62, ry * 0.62, rot, color, alpha * 0.52, size, phase);
        drawNebula(roughCtx, x, y, rx * 0.72, ry * 0.72, rot, "#8C8C8C", 0.13, size);
      }
      colorCtx.globalCompositeOperation = "source-over";
      emissiveCtx.globalCompositeOperation = "source-over";

      // Wrapped stars: every mark touching one edge is repeated on the opposite edge.
      const stars = options.starColors;
      const glitterLayers = Math.max(1, Math.round(options.starCount * 1.85));
      for (let i = 0; i < glitterLayers; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const color = stars[Math.floor(rand() * stars.length)];
        const tier = rand();
        if (tier < 0.77) {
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
      for (let i = 0; i < Math.floor(options.starCount * 0.075); i++) {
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
    // Chip sectors are tied to the ring geometry: a scrolling U offset would slide the
    // 16 sectors around the ring and shift their seams, so the ring map stays still.
    if (options.ringPattern) { options.flowSpeedX = 0; options.flowSpeedY = 0; }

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
      galaxyRingJewelBand: options.ringPattern && Array.isArray(options.ringJewelBand) ? options.ringJewelBand.slice() : null,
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
