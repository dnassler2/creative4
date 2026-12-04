(() => {
  const canvas = document.getElementById("collage-canvas");
  const ctx = canvas.getContext("2d");
  const regenBtn = document.getElementById("regen-btn");
  const lessBtn = document.getElementById("less-btn");
  const moreBtn = document.getElementById("more-btn");
  const countLabel = document.getElementById("count-label");
  const borderSlider = document.getElementById("border-slider");
  const borderValue = document.getElementById("border-value");
  const zoomBtn = document.getElementById("zoom-btn");
  const resetZoomBtn = document.getElementById("reset-zoom-btn");
  const autoBtn = document.getElementById("auto-btn");
  const bwBtn = document.getElementById("bw-btn");
  const saveBtn = document.getElementById("save-btn");
  const exportBtn = document.getElementById("export-btn");
  const importBtn = document.getElementById("import-btn");
  const importInput = document.getElementById("import-input");
  const hideBtn = document.getElementById("hide-btn");
  const hud = document.querySelector(".hud");

  /**
   * Curated paper-cut & risograph-inspired palettes.
   * Each has a paper background tone and solid pigment colors.
   */
  const PALETTES = [
    {
      name: "Bauhaus Primary",
      bg: "#F3EFE4",
      colors: ["#D63A2F", "#1E4E8C", "#EBB629", "#1E1E1C", "#E87A48", "#3B7A57"],
      bwColors: ["#A6A6A4", "#545452", "#E6E6E3", "#F5F5F3", "#C4C4C1", "#787875"],
    },
    {
      name: "Risograph Coral",
      bg: "#FAF3EB",
      colors: ["#FF5E4D", "#0E7C7B", "#F4B942", "#273043", "#F29CA3", "#3D5A80"],
      bwColors: ["#B5B5B2", "#686866", "#EAEAE7", "#343432", "#D9D9D6", "#878784"],
    },
    {
      name: "Mid-Century Ochre",
      bg: "#EFE7DA",
      colors: ["#C86432", "#2E4057", "#D9A441", "#5E7461", "#8C3B2B", "#1F2421"],
      bwColors: ["#A8A8A5", "#4D4D4B", "#DFDFDC", "#7C7C7A", "#636360", "#F2F2EF"],
    },
    {
      name: "Constructivist",
      bg: "#ECE6D8",
      colors: ["#C42B27", "#191919", "#6E6A61", "#D9822B", "#324A5F"],
      bwColors: ["#B0B0AD", "#F5F5F2", "#757572", "#D8D8D5", "#464644"],
    },
    {
      name: "Cobalt & Vermilion",
      bg: "#F6F4EF",
      colors: ["#183A9E", "#E64833", "#F3C13A", "#78B7BB", "#1B1B1E", "#E98A7A"],
      bwColors: ["#4F4F4D", "#A3A3A0", "#EBEBE8", "#C8C8C5", "#F4F4F1", "#7E7E7B"],
    },
    {
      name: "Nordic Studio",
      bg: "#F0EDE5",
      colors: ["#3D5A6C", "#C97B63", "#E2B15B", "#7A918D", "#2B2D42", "#D8A48F"],
      bwColors: ["#5E5E5C", "#B0B0AD", "#E5E5E2", "#8C8C89", "#383836", "#CFCFCC"],
    },
    {
      name: "Forest & Clay",
      bg: "#F2ECE1",
      colors: ["#264653", "#2A9D8F", "#E9C46A", "#F4A261", "#E76F51", "#1D2D2B"],
      bwColors: ["#484846", "#8A8A87", "#EAEAE7", "#CFCFCC", "#ADADAA", "#F2F2EF"],
    },
  ];

  const GRID_STYLES = ["classicQuilt", "chevronFlow", "quarterGrid", "boldBlocks"];

  let currentArtwork = null;
  let grainPattern = null;
  let borderRatio = 0.06;
  let dragState = null;
  let camera = { scale: 1, cx: 0.5, cy: 0.5 };
  let targetCamera = { scale: 1, cx: 0.5, cy: 0.5 };
  let zoomAnimId = null;
  let lastZoomFrame = 0;
  let autoMode = true;
  let bwMode = false;
  let autoTimerId = null;
  let hudIdleTimerId = null;
  let hudManuallyHidden = false;
  const HUD_IDLE_DELAY_MS = 2000;
  const MAX_HISTORY = 150;
  let history = [];
  let historyIndex = -1;

  const rand = (min, max) => Math.random() * (max - min) + min;
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /**
   * Build a subtle, tileable offscreen paper-grain pattern once.
   */
  function createGrainPattern() {
    const size = 128;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    const img = octx.createImageData(size, size);
    const data = img.data;

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(Math.random() * 14);
    }

    octx.putImageData(img, 0, 0);
    return ctx.createPattern(off, "repeat");
  }

  /**
   * Return the 3 vertices of a right triangle spanning [x, x+w] x [y, y+h]
   * for orientation 0..3 (TL, TR, BR, BL).
   */
  function cellRightTriangle(x, y, w, h, orientation) {
    if (orientation === 0) return [[x, y], [x + w, y], [x, y + h]];
    if (orientation === 1) return [[x + w, y], [x + w, y + h], [x, y]];
    if (orientation === 2) return [[x + w, y + h], [x, y + h], [x + w, y]];
    return [[x, y + h], [x, y], [x, y + h]];
  }

  /**
   * Return quarter triangles inside a cell meeting at the cell center (cx, cy).
   * side: 0=top, 1=right, 2=bottom, 3=left.
   */
  function cellQuarterTriangle(x, y, w, h, side) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (side === 0) return [[x, y], [x + w, y], [cx, cy]];
    if (side === 1) return [[x + w, y], [x + w, y + h], [cx, cy]];
    if (side === 2) return [[x + w, y + h], [x, y + h], [cx, cy]];
    return [[x, y + h], [x, y], [cx, cy]];
  }

  /**
   * Generate a strictly grid-based triangle collage in normalized [0..1]
   * coordinates so it can be re-rendered crisply at any viewport size.
   */
  function generateArtwork() {
    const palette = pick(PALETTES);
    const style = pick(GRID_STYLES);
    const triangles = [];

    const cols = randInt(5, 9);
    const rows = randInt(4, 7);
    const marginX = borderRatio;
    const marginY = borderRatio;

    const gridW = 1 - marginX * 2;
    const gridH = 1 - marginY * 2;
    const stepW = gridW / cols;
    const stepH = gridH / rows;
    const cellW = stepW;
    const cellH = stepH;
    const padX = 0;
    const padY = 0;

    // Track occupied cells so multi-cell spans align cleanly
    const occupied = Array.from({ length: rows }, () => Array(cols).fill(false));

    const cellPos = (r, c) => [
      marginX + c * stepW + padX,
      marginY + r * stepH + padY,
    ];

    const pickDistinctColor = (avoid) => {
      const choices = palette.colors.filter((col) => col !== avoid);
      return choices.length ? pick(choices) : pick(palette.colors);
    };

    // Place larger 2x2 or 2x1 / 1x2 grid-aligned blocks first in boldBlocks / classicQuilt
    if (style === "boldBlocks" || style === "classicQuilt") {
      const spanChance = style === "boldBlocks" ? 0.35 : 0.16;
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          if (occupied[r][c] || Math.random() > spanChance) continue;
          const spanC = Math.random() < 0.75 ? 2 : 1;
          const spanR = spanC === 1 || Math.random() < 0.75 ? 2 : 1;

          let free = true;
          for (let dr = 0; dr < spanR; dr++) {
            for (let dc = 0; dc < spanC; dc++) {
              if (occupied[r + dr][c + dc]) free = false;
            }
          }
          if (!free) continue;

          for (let dr = 0; dr < spanR; dr++) {
            for (let dc = 0; dc < spanC; dc++) {
              occupied[r + dr][c + dc] = true;
            }
          }

          const [x, y] = cellPos(r, c);
          const w = stepW * (spanC - 1) + cellW;
          const h = stepH * (spanR - 1) + cellH;
          const orient = randInt(0, 3);
          const c1 = pick(palette.colors);

          triangles.push({
            points: cellRightTriangle(x, y, w, h, orient),
            color: c1,
            shadow: 1.15,
          });

          // Occasionally pair with the opposite triangle to fill the multi-cell block
          if (Math.random() < 0.3) {
            triangles.push({
              points: cellRightTriangle(x, y, w, h, (orient + 2) % 4),
              color: pickDistinctColor(c1),
              shadow: 0.9,
            });
          }
        }
      }
    }

    const baseOrient = randInt(0, 3);

    // Fill remaining grid cells strictly on the grid
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (occupied[r][c]) continue;
        occupied[r][c] = true;

        // Leave some negative space on the paper background
        const emptyChance = style === "boldBlocks" ? 0.16 : 0.22;
        if (Math.random() < emptyChance) continue;

        const [x, y] = cellPos(r, c);

        if (style === "quarterGrid" && Math.random() < 0.65) {
          // 2 or 4 clean quarter triangles inside the grid cell
          const sides = [0, 1, 2, 3];
          const count = pick([2, 3, 4]);
          let prevColor = null;
          for (let i = 0; i < count; i++) {
            const idx = randInt(0, sides.length - 1);
            const side = sides.splice(idx, 1)[0];
            const color = pickDistinctColor(prevColor);
            prevColor = color;
            triangles.push({
              points: cellQuarterTriangle(x, y, cellW, cellH, side),
              color,
              shadow: 0.75,
            });
          }
          continue;
        }

        let orient;
        if (style === "chevronFlow") {
          // Alternating directional rhythm along rows/columns
          const parity = (r + c) % 2;
          orient = (baseOrient + (parity === 0 ? 0 : 1)) % 4;
          if (Math.random() < 0.18) orient = (orient + 2) % 4;
        } else {
          orient = randInt(0, 3);
        }

        const primaryColor = pick(palette.colors);
        triangles.push({
          points: cellRightTriangle(x, y, cellW, cellH, orient),
          color: primaryColor,
          shadow: 0.95,
        });

        // Split-cell diagonal pair for crisp geometric contrast
        if (Math.random() < 0.34) {
          triangles.push({
            points: cellRightTriangle(x, y, cellW, cellH, (orient + 2) % 4),
            color: pickDistinctColor(primaryColor),
            shadow: 0.75,
          });
        }
      }
    }

    return {
      palette,
      mode: style,
      triangles,
      grid: { cols, rows, marginX, marginY, stepW, stepH },
    };
  }

  /**
   * Map a palette color to its black/white/grey equivalent when bwMode is active.
   */
  function getDisplayColor(color, palette) {
    if (!bwMode) return color;
    const idx = palette?.colors?.indexOf(color);
    if (idx !== undefined && idx !== -1 && palette.bwColors?.[idx]) {
      return palette.bwColors[idx];
    }
    // Fallback for imported custom colors: clamp luminance so pieces stay visible on #000000
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const v = Math.max(42, Math.min(244, lum)).toString(16).padStart(2, "0");
    return `#${v}${v}${v}`;
  }

  /**
   * Render the current collage onto the HiDPI canvas.
   */
  function render() {
    if (!currentArtwork) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background (black in B&W mode, palette paper tone in regular mode)
    ctx.fillStyle = bwMode ? "#000000" : currentArtwork.palette.bg;
    ctx.fillRect(0, 0, width, height);

    // Draw each solid triangular shape with camera zoom/pan + subtle cut-paper shadow
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.cx * width, -camera.cy * height);

    const minDim = Math.min(width, height);
    for (const tri of currentArtwork.triangles) {
      ctx.save();
      ctx.shadowColor = bwMode ? "rgba(0, 0, 0, 0.5)" : "rgba(18, 16, 14, 0.14)";
      ctx.shadowBlur = Math.max(4, minDim * 0.012) * tri.shadow;
      ctx.shadowOffsetX = Math.max(1, minDim * 0.003) * tri.shadow;
      ctx.shadowOffsetY = Math.max(2, minDim * 0.005) * tri.shadow;

      ctx.beginPath();
      tri.points.forEach(([nx, ny], idx) => {
        const px = nx * width;
        const py = ny * height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      ctx.fillStyle = getDisplayColor(tri.color, currentArtwork.palette);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Subtle paper grain overlay
    if (!grainPattern) {
      grainPattern = createGrainPattern();
    }
    if (grainPattern) {
      ctx.save();
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  function updateCountLabel() {
    if (countLabel && currentArtwork) {
      countLabel.textContent = String(currentArtwork.triangles.length);
    }
  }

  function animateCameraTo(nextTarget) {
    targetCamera = nextTarget;
    if (resetZoomBtn) {
      resetZoomBtn.hidden = nextTarget.scale <= 1.01;
    }

    if (zoomAnimId !== null) return;
    lastZoomFrame = performance.now();

    const step = (now) => {
      const dt = Math.min((now - lastZoomFrame) / 1000, 0.05);
      lastZoomFrame = now;
      const t = 1 - Math.exp(-8 * dt);

      camera.scale += (targetCamera.scale - camera.scale) * t;
      camera.cx += (targetCamera.cx - camera.cx) * t;
      camera.cy += (targetCamera.cy - camera.cy) * t;

      const done =
        Math.abs(targetCamera.scale - camera.scale) < 0.001 &&
        Math.abs(targetCamera.cx - camera.cx) < 0.0005 &&
        Math.abs(targetCamera.cy - camera.cy) < 0.0005;

      if (done) {
        camera = { ...targetCamera };
        zoomAnimId = null;
        render();
        return;
      }

      render();
      zoomAnimId = requestAnimationFrame(step);
    };

    zoomAnimId = requestAnimationFrame(step);
  }

  function zoomRandom() {
    if (!currentArtwork) return;
    const { cols, rows, marginX, marginY, stepW, stepH } = currentArtwork.grid;
    const r = randInt(0, rows - 1);
    const c = randInt(0, cols - 1);
    const scale = rand(2.1, 3.4);

    // Center on the chosen grid cell, clamped so the viewport stays within [0..1]
    const rawCx = marginX + (c + 0.5) * stepW;
    const rawCy = marginY + (r + 0.5) * stepH;
    const halfView = 0.5 / scale;
    const cx = Math.max(halfView, Math.min(1 - halfView, rawCx));
    const cy = Math.max(halfView, Math.min(1 - halfView, rawCy));

    animateCameraTo({ scale, cx, cy });
  }

  function resetZoom() {
    animateCameraTo({ scale: 1, cx: 0.5, cy: 0.5 });
  }

  function cloneArtwork(art) {
    return {
      palette: art.palette,
      mode: art.mode,
      grid: { ...art.grid },
      triangles: art.triangles.map((tri) => ({
        color: tri.color,
        shadow: tri.shadow,
        points: tri.points.map(([x, y]) => [x, y]),
      })),
    };
  }

  function pushHistory(art) {
    if (!art) return;
    if (historyIndex < history.length - 1) {
      history = history.slice(0, historyIndex + 1);
    }
    history.push(cloneArtwork(art));
    if (history.length > MAX_HISTORY) {
      history.shift();
    }
    historyIndex = history.length - 1;
  }

  function syncCurrentHistory() {
    if (currentArtwork && historyIndex >= 0 && historyIndex < history.length) {
      history[historyIndex] = cloneArtwork(currentArtwork);
    }
  }

  function navigateHistory(delta) {
    const nextIndex = historyIndex + delta;
    if (nextIndex < 0 || nextIndex >= history.length) return;
    historyIndex = nextIndex;
    currentArtwork = cloneArtwork(history[historyIndex]);

    const borderPct = Math.round(currentArtwork.grid.marginX * 100);
    borderRatio = currentArtwork.grid.marginX;
    if (borderSlider) borderSlider.value = String(borderPct);
    if (borderValue) borderValue.textContent = `${borderPct}%`;

    camera = { scale: 1, cx: 0.5, cy: 0.5 };
    targetCamera = { scale: 1, cx: 0.5, cy: 0.5 };
    if (zoomAnimId !== null) {
      cancelAnimationFrame(zoomAnimId);
      zoomAnimId = null;
    }
    if (resetZoomBtn) resetZoomBtn.hidden = true;

    updateCountLabel();
    render();
    if (autoMode && delta < 0) {
      autoMode = false;
      if (autoBtn) autoBtn.setAttribute("aria-pressed", "false");
      clearAutoTimer();
    } else if (autoMode) {
      planSceneAutoSteps();
    }
  }

  function regenerate() {
    currentArtwork = generateArtwork();
    pushHistory(currentArtwork);
    camera = { scale: 1, cx: 0.5, cy: 0.5 };
    targetCamera = { scale: 1, cx: 0.5, cy: 0.5 };
    if (zoomAnimId !== null) {
      cancelAnimationFrame(zoomAnimId);
      zoomAnimId = null;
    }
    if (resetZoomBtn) resetZoomBtn.hidden = true;
    updateCountLabel();
    render();
    if (autoMode) {
      planSceneAutoSteps();
    }
  }

  function clearAutoTimer() {
    if (autoTimerId !== null) {
      clearTimeout(autoTimerId);
      autoTimerId = null;
    }
  }

  function scheduleNextAutoStep(delayMs) {
    clearAutoTimer();
    if (!autoMode) return;
    autoTimerId = setTimeout(() => {
      if (!autoMode) return;
      if (Math.random() < 0.45) {
        updateBorder(randInt(0, 15), false);
      }
      regenerate();
    }, delayMs);
  }

  function planSceneAutoSteps() {
    scheduleNextAutoStep(rand(5200, 8200));
  }

  function toggleAutoMode() {
    autoMode = !autoMode;
    if (autoBtn) autoBtn.setAttribute("aria-pressed", String(autoMode));
    if (autoMode) {
      planSceneAutoSteps();
    } else {
      clearAutoTimer();
    }
  }

  function toggleBwMode() {
    bwMode = !bwMode;
    if (bwBtn) bwBtn.setAttribute("aria-pressed", String(bwMode));
    render();
  }

  function addTriangle() {
    if (!currentArtwork) return;
    const { cols, rows, marginX, marginY, stepW, stepH } = currentArtwork.grid;
    const r = randInt(0, rows - 1);
    const c = randInt(0, cols - 1);
    const x = marginX + c * stepW;
    const y = marginY + r * stepH;

    const points =
      currentArtwork.mode === "quarterGrid" && Math.random() < 0.5
        ? cellQuarterTriangle(x, y, stepW, stepH, randInt(0, 3))
        : cellRightTriangle(x, y, stepW, stepH, randInt(0, 3));

    currentArtwork.triangles.push({
      points,
      color: pick(currentArtwork.palette.colors),
      shadow: 0.95,
    });
    syncCurrentHistory();
    updateCountLabel();
    render();
  }

  function removeTriangle() {
    if (!currentArtwork || currentArtwork.triangles.length <= 1) return;
    currentArtwork.triangles.pop();
    syncCurrentHistory();
    updateCountLabel();
    render();
  }

  function updateBorder(newPercent, applyToCurrent = true) {
    const clamped = Math.max(0, Math.min(15, newPercent));
    const newMargin = clamped / 100;
    borderRatio = newMargin;
    if (borderSlider) borderSlider.value = String(clamped);
    if (borderValue) borderValue.textContent = `${clamped}%`;

    if (applyToCurrent && currentArtwork) {
      const { cols, rows, marginX, marginY } = currentArtwork.grid;
      const oldSpanX = 1 - marginX * 2;
      const oldSpanY = 1 - marginY * 2;
      const newSpan = 1 - newMargin * 2;

      for (const tri of currentArtwork.triangles) {
        tri.points = tri.points.map(([nx, ny]) => [
          newMargin + ((nx - marginX) / oldSpanX) * newSpan,
          newMargin + ((ny - marginY) / oldSpanY) * newSpan,
        ]);
      }

      currentArtwork.grid.marginX = newMargin;
      currentArtwork.grid.marginY = newMargin;
      currentArtwork.grid.stepW = newSpan / cols;
      currentArtwork.grid.stepH = newSpan / rows;
      syncCurrentHistory();
      render();
    }
  }

  function setHudHidden(hidden) {
    if (!hud) return;
    hud.classList.toggle("is-hidden", hidden);
    hud.setAttribute("aria-hidden", String(hidden));
    document.body.classList.toggle("is-cursor-hidden", hidden);
  }

  function clearHudIdleTimer() {
    if (hudIdleTimerId !== null) {
      clearTimeout(hudIdleTimerId);
      hudIdleTimerId = null;
    }
  }

  function scheduleHudHide() {
    clearHudIdleTimer();
    if (hudManuallyHidden) return;
    hudIdleTimerId = setTimeout(() => {
      hudIdleTimerId = null;
      if (!hudManuallyHidden) {
        setHudHidden(true);
      }
    }, HUD_IDLE_DELAY_MS);
  }

  function handleMouseActivity() {
    if (hudManuallyHidden) return;
    setHudHidden(false);
    scheduleHudHide();
  }

  function toggleHud() {
    if (!hud) return;
    hudManuallyHidden = !hudManuallyHidden;
    setHudHidden(hudManuallyHidden);
    if (hudManuallyHidden) {
      clearHudIdleTimer();
    } else {
      scheduleHudHide();
    }
  }

  function isValidArtwork(art) {
    return (
      art &&
      typeof art === "object" &&
      art.palette &&
      typeof art.palette.bg === "string" &&
      art.grid &&
      typeof art.grid.marginX === "number" &&
      Array.isArray(art.triangles) &&
      art.triangles.length > 0
    );
  }

  function exportJson() {
    if (!history.length) return;
    const payload = {
      version: 1,
      historyIndex,
      history,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `triangle-collage-history-${Date.now()}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }

  function applyImportedData(data) {
    let nextHistory = null;
    let nextIndex = 0;

    if (Array.isArray(data)) {
      nextHistory = data.filter(isValidArtwork).slice(-MAX_HISTORY);
      nextIndex = nextHistory.length - 1;
    } else if (data && Array.isArray(data.history)) {
      nextHistory = data.history.filter(isValidArtwork).slice(-MAX_HISTORY);
      const rawIdx = typeof data.historyIndex === "number" ? data.historyIndex : nextHistory.length - 1;
      nextIndex = Math.max(0, Math.min(nextHistory.length - 1, rawIdx));
    } else if (isValidArtwork(data)) {
      nextHistory = [data];
      nextIndex = 0;
    }

    if (!nextHistory || !nextHistory.length) return false;

    history = nextHistory.map(cloneArtwork);
    historyIndex = nextIndex;
    currentArtwork = cloneArtwork(history[historyIndex]);

    const borderPct = Math.round(currentArtwork.grid.marginX * 100);
    borderRatio = currentArtwork.grid.marginX;
    if (borderSlider) borderSlider.value = String(borderPct);
    if (borderValue) borderValue.textContent = `${borderPct}%`;

    camera = { scale: 1, cx: 0.5, cy: 0.5 };
    targetCamera = { scale: 1, cx: 0.5, cy: 0.5 };
    if (zoomAnimId !== null) {
      cancelAnimationFrame(zoomAnimId);
      zoomAnimId = null;
    }
    if (resetZoomBtn) resetZoomBtn.hidden = true;

    if (autoMode) {
      autoMode = false;
      if (autoBtn) autoBtn.setAttribute("aria-pressed", "false");
      clearAutoTimer();
    }

    updateCountLabel();
    render();
    return true;
  }

  function importJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        applyImportedData(parsed);
      } catch {
        // Ignore invalid JSON files
      }
    };
    reader.readAsText(file);
  }

  function savePng() {
    const link = document.createElement("a");
    link.download = `triangle-collage-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function pointInTriangle(px, py, pts) {
    const [[x1, y1], [x2, y2], [x3, y3]] = pts;
    const d1 = (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2);
    const d2 = (px - x3) * (y2 - y3) - (x2 - x3) * (py - y3);
    const d3 = (px - x1) * (y3 - y1) - (x3 - x1) * (py - y1);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  }

  function findTriangleIndexAt(nx, ny) {
    if (!currentArtwork) return -1;
    const tris = currentArtwork.triangles;
    for (let i = tris.length - 1; i >= 0; i--) {
      if (pointInTriangle(nx, ny, tris[i].points)) return i;
    }
    return -1;
  }

  function toNormalized(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / rect.width;
    const sy = (e.clientY - rect.top) / rect.height;
    return [
      camera.cx + (sx - 0.5) / camera.scale,
      camera.cy + (sy - 0.5) / camera.scale,
    ];
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !currentArtwork) return;
    const [nx, ny] = toNormalized(e);
    const idx = findTriangleIndexAt(nx, ny);
    if (idx === -1) return;

    // Bring dragged triangle to top so it moves cleanly above neighbors
    const [tri] = currentArtwork.triangles.splice(idx, 1);
    currentArtwork.triangles.push(tri);

    dragState = {
      tri,
      startX: nx,
      startY: ny,
      origPoints: tri.points.map(([x, y]) => [x, y]),
      origShadow: tri.shadow,
      pointerId: e.pointerId,
    };
    tri.shadow = 1.6;
    canvas.classList.add("is-dragging");
    canvas.setPointerCapture(e.pointerId);
    render();
  });

  canvas.addEventListener("pointermove", (e) => {
    const [nx, ny] = toNormalized(e);
    if (dragState) {
      const dx = nx - dragState.startX;
      const dy = ny - dragState.startY;
      dragState.tri.points = dragState.origPoints.map(([px, py]) => [px + dx, py + dy]);
      render();
      return;
    }
    canvas.style.cursor = findTriangleIndexAt(nx, ny) !== -1 ? "grab" : "default";
  });

  function finishDrag(e) {
    if (!dragState || !currentArtwork) return;
    const [nx, ny] = toNormalized(e);
    const { stepW, stepH, marginX, marginY } = currentArtwork.grid;

    let snapDx = Math.round((nx - dragState.startX) / stepW) * stepW;
    let snapDy = Math.round((ny - dragState.startY) / stepH) * stepH;

    // Clamp snapped position so the triangle remains inside the grid bounds
    const xs = dragState.origPoints.map(([x]) => x);
    const ys = dragState.origPoints.map(([, y]) => y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const minDx = Math.ceil((marginX - minX - 1e-6) / stepW) * stepW;
    const maxDx = Math.floor((1 - marginX - maxX + 1e-6) / stepW) * stepW;
    const minDy = Math.ceil((marginY - minY - 1e-6) / stepH) * stepH;
    const maxDy = Math.floor((1 - marginY - maxY + 1e-6) / stepH) * stepH;

    snapDx = Math.max(minDx, Math.min(maxDx, snapDx));
    snapDy = Math.max(minDy, Math.min(maxDy, snapDy));

    dragState.tri.points = dragState.origPoints.map(([px, py]) => [px + snapDx, py + snapDy]);
    dragState.tri.shadow = dragState.origShadow;

    if (canvas.hasPointerCapture(dragState.pointerId)) {
      canvas.releasePointerCapture(dragState.pointerId);
    }
    dragState = null;
    canvas.classList.remove("is-dragging");
    syncCurrentHistory();
    render();
  }

  canvas.addEventListener("pointerup", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);

  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      regenerate();
    } else if (e.key === "z" || e.key === "Z") {
      e.preventDefault();
      zoomRandom();
    } else if (e.key === "a" || e.key === "A") {
      e.preventDefault();
      toggleAutoMode();
    } else if (e.key === "b" || e.key === "B") {
      e.preventDefault();
      toggleBwMode();
    } else if (e.key === "0" || e.key === "Escape") {
      e.preventDefault();
      resetZoom();
    } else if (e.key === "+" || e.key === "=" || e.key === "ArrowUp") {
      e.preventDefault();
      addTriangle();
    } else if (e.key === "-" || e.key === "_" || e.key === "ArrowDown") {
      e.preventDefault();
      removeTriangle();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      navigateHistory(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      navigateHistory(1);
    } else if (e.key === "s" || e.key === "S") {
      e.preventDefault();
      savePng();
    } else if (e.key === "e" || e.key === "E") {
      e.preventDefault();
      exportJson();
    } else if (e.key === "i" || e.key === "I") {
      e.preventDefault();
      if (importInput) importInput.click();
    } else if (e.key === "h" || e.key === "H") {
      e.preventDefault();
      toggleHud();
    }
  });

  regenBtn.addEventListener("click", regenerate);
  lessBtn.addEventListener("click", removeTriangle);
  moreBtn.addEventListener("click", addTriangle);
  borderSlider.addEventListener("input", (e) => {
    updateBorder(Number(e.target.value));
  });
  zoomBtn.addEventListener("click", zoomRandom);
  resetZoomBtn.addEventListener("click", resetZoom);
  autoBtn.addEventListener("click", toggleAutoMode);
  bwBtn.addEventListener("click", toggleBwMode);
  saveBtn.addEventListener("click", savePng);
  exportBtn.addEventListener("click", exportJson);
  importBtn.addEventListener("click", () => {
    if (importInput) importInput.click();
  });
  importInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    importJsonFile(file);
    importInput.value = "";
  });
  window.addEventListener("dragover", (e) => {
    e.preventDefault();
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file && file.name.endsWith(".json")) {
      importJsonFile(file);
    }
  });
  hideBtn.addEventListener("click", toggleHud);

  window.addEventListener("mousemove", handleMouseActivity);

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 60);
  });

  // Initial render
  if (autoBtn) autoBtn.setAttribute("aria-pressed", String(autoMode));
  regenerate();
  scheduleHudHide();
})();
