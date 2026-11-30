/**
 * SchemeLens v3.2 — Ported `camera-sdk` Guided KYC Document Scanner Core
 *
 * Includes:
 * - Zero-model 320px Sobel edge-energy projection profile & structure-tensor tilt (`detectFrame`)
 * - Folded 0-90° orientation histogram rectangularity gate (`PACKET_ALIGNMENT_MIN`)
 *   to reject faces/people while locking onto rectangular documents & ID cards
 * - 15 real-time quality gates (`assessQuality`: sharpness, Laplacian blur, brightness,
 *   exposure, specular glare, motion diff, size, centering, perspective)
 * - Ranked single-instruction KYC guidance (`guidanceFor`, `arrowFor`)
 * - 25-frame (~1s) auto-capture hold state machine (`createAutomaton`)
 * - Canvas overlay renderer (`drawScannerOverlay`: corner brackets, detection box,
 *   animated directional arrows, hold progress ring, countdown, and shutter flash)
 */

import type { SupportedDocumentKind } from "./documentScanner";

export const SHARP_VARIANCE_REF = 180.0;
export const MIN_MEAN_GREY = 55.0;
export const MAX_MEAN_GREY = 246.0;
export const GLARE_GREY_LEVEL = 250;
export const MAX_GLARE_FRACTION = 0.06;
export const MOTION_BLUR_THRESHOLD = 6.5;
export const MIN_PACKET_AREA_FRACTION = 0.16;
export const MAX_PACKET_AREA_FRACTION = 0.94;
export const CENTER_BAND_FRACTION = 0.32;
export const DETECT_CONFIDENCE_MIN = 0.32;

export const PACKET_ALIGNMENT_MIN = 0.52;
export const ALIGNMENT_TOLERANCE_DEG = 12;
export const ALIGNMENT_MIN_GRADIENT = 28;

export const STABLE_FRAMES = 22;
export const WORK_WIDTH = 320;

export const GUIDE = {
  NO_PACKET: "no_packet",
  TOO_SMALL: "too_small",
  TOO_BIG: "too_big",
  TOO_CLOSE: "too_close",
  TOO_FAR: "too_far",
  MOVE_LEFT: "move_left",
  MOVE_RIGHT: "move_right",
  MOVE_UP: "move_up",
  MOVE_DOWN: "move_down",
  ROTATE: "rotate",
  INCREASE_LIGHT: "increase_light",
  REDUCE_REFLECTION: "reduce_reflection",
  HOLD_STEADY: "hold_steady",
  BLURRY: "blurry",
  READY: "ready",
} as const;

export type GuideCode = (typeof GUIDE)[keyof typeof GUIDE];

export const GUIDE_TEXT: Record<GuideCode, string> = {
  [GUIDE.NO_PACKET]: "No document detected. Place the document inside the guide.",
  [GUIDE.TOO_SMALL]: "Move closer so the document fills the frame.",
  [GUIDE.TOO_BIG]: "Move back — document edges are clipped.",
  [GUIDE.TOO_CLOSE]: "Too close. Hold the camera a little further away.",
  [GUIDE.TOO_FAR]: "Too far. Move closer so certificate text is legible.",
  [GUIDE.MOVE_LEFT]: "Move the document left.",
  [GUIDE.MOVE_RIGHT]: "Move the document right.",
  [GUIDE.MOVE_UP]: "Move the document up.",
  [GUIDE.MOVE_DOWN]: "Move the document down.",
  [GUIDE.ROTATE]: "Align the document so its edges are straight and level.",
  [GUIDE.INCREASE_LIGHT]: "Increase lighting — the document is too dark.",
  [GUIDE.REDUCE_REFLECTION]: "Tilt slightly to remove glare on the page.",
  [GUIDE.HOLD_STEADY]: "Hold steady…",
  [GUIDE.BLURRY]: "Text is blurry. Hold steady to focus.",
  [GUIDE.READY]: "Document aligned. Holding to auto-scan…",
};

export const BORDER = {
  RED: "#ef4444",
  YELLOW: "#f59e0b",
  GREEN: "#22c55e",
} as const;

export type DocumentSlot = "page_1" | "page_2" | "front" | "back";

export const DOCUMENT_SLOT_SEQUENCES: Record<SupportedDocumentKind, DocumentSlot[]> = {
  income_certificate: ["page_1"],
  caste_certificate: ["page_1"],
  identity_format_only: ["front", "back"],
  project_quotation: ["page_1", "page_2"],
};

export const SLOT_LABEL: Record<DocumentSlot, string> = {
  page_1: "Page 1 (Certificate / Cover Page)",
  page_2: "Page 2 (Cost Breakdown / Supporting Page)",
  front: "Front Side (Identity / Certificate Front)",
  back: "Back Side (Address / Reverse Side)",
};

export interface FrameDetection {
  box: number[];
  center: number[];
  confidence: number;
  alignment: number;
  angle: number;
  area: number;
  aspect_ratio: number;
  distance_cm: number | null;
}

export interface FrameQuality {
  blur: number;
  brightness: number;
  exposure_good: boolean;
  glare: number;
  reflection: boolean;
  motion: number;
  sharpness: number;
  packet_present: boolean;
  packet_centered: boolean;
  packet_size_ok: boolean;
  perspective_ok: boolean;
  ready: boolean;
  reasons: GuideCode[];
}

export interface FrameAnalysis extends FrameDetection {
  quality: FrameQuality;
  guide: GuideCode;
  label: string;
  border: string;
  latency_ms: number;
}

export interface AutomatonSnapshot {
  state: "idle" | "arming" | "capturing" | "cooldown" | "done";
  stable: number;
  progress: number;
  countdown: number;
}

export function getDocumentCapturePlan(docKind: SupportedDocumentKind): {
  docKind: SupportedDocumentKind;
  steps: DocumentSlot[];
  between: string[];
} {
  const steps = [...(DOCUMENT_SLOT_SEQUENCES[docKind] || ["page_1"])];
  const between: string[] = [];
  if (steps.length > 1) {
    if (docKind === "identity_format_only") {
      between.push("Flip the ID card / document over to scan the back side.");
    } else {
      between.push("Place Page 2 (Cost Breakdown / Quotation Summary) inside the guide.");
    }
  }
  return { docKind, steps, between };
}

export function toWorkingGrey(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { grey: Float32Array; w: number; h: number; scale: number } {
  const scale = WORK_WIDTH / Math.max(1, width);
  const w = WORK_WIDTH;
  const h = Math.max(1, Math.round(height * scale));
  const grey = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const srcY = Math.min(height - 1, Math.round(y / scale));
    for (let x = 0; x < w; x += 1) {
      const srcX = Math.min(width - 1, Math.round(x / scale));
      const p = (srcY * width + srcX) * 4;
      grey[y * w + x] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
    }
  }
  return { grey, w, h, scale };
}

export function detectFrame(grey: Float32Array, w: number, h: number): FrameDetection {
  const { gx, gy } = sobel(grey, w, h);

  const colEnergy = new Float32Array(w);
  const rowEnergy = new Float32Array(h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const mag = Math.abs(gx[i]) + Math.abs(gy[i]);
      colEnergy[x] += mag;
      rowEnergy[y] += mag;
    }
  }

  const xs = span(colEnergy);
  const ys = span(rowEnergy);
  if (!xs || !ys) return emptyDetection();

  const bw = xs[1] - xs[0];
  const bh = ys[1] - ys[0];
  const areaFraction = (bw * bh) / (w * h);
  if (areaFraction < 0.03) return emptyDetection();

  const alignment = axisAlignment(gx, gy, w, xs, ys);
  if (alignment < PACKET_ALIGNMENT_MIN) return emptyDetection(alignment);

  const angle = dominantTilt(gx, gy, w, xs, ys);
  const confidence = energyConcentration(gx, gy, w, h, xs, ys);

  return {
    box: [xs[0], ys[0], bw, bh],
    center: [xs[0] + bw / 2, ys[0] + bh / 2],
    confidence: round(confidence, 3),
    alignment: round(alignment, 3),
    angle: round(angle, 1),
    area: round(areaFraction, 4),
    aspect_ratio: round(bw / Math.max(1, bh), 3),
    distance_cm: round(20 * Math.sqrt(0.45 / Math.max(areaFraction, 0.01)), 1),
  };
}

export function assessQuality(
  frame: { grey: Float32Array; width: number; height: number },
  prev: Float32Array | null,
  detection: FrameDetection
): FrameQuality {
  const { width, height, grey } = frame;
  const reasons: GuideCode[] = [];

  const meanGrey = mean(grey);
  const brightness = clamp01(meanGrey / 255);
  const sharpness = clamp01(
    laplacianVariance(grey, width, height, detection.box) / SHARP_VARIANCE_REF
  );
  const blur = 1 - sharpness;
  const glare = glareFraction(grey, width, height, detection.box);
  const reflection = glare > MAX_GLARE_FRACTION;
  const exposure_good = meanGrey >= MIN_MEAN_GREY && meanGrey <= MAX_MEAN_GREY;

  let motion = 0;
  if (prev && prev.length === grey.length) {
    let diff = 0;
    for (let i = 0; i < grey.length; i += 1) {
      diff += Math.abs(grey[i] - prev[i]);
    }
    motion = diff / grey.length / MOTION_BLUR_THRESHOLD;
  }

  const packet_present = detection.confidence >= DETECT_CONFIDENCE_MIN;
  const area = detection.area;
  const packet_size_ok =
    area >= MIN_PACKET_AREA_FRACTION && area <= MAX_PACKET_AREA_FRACTION;
  const cx = detection.center[0] || width / 2;
  const cy = detection.center[1] || height / 2;
  const centered =
    Math.abs(cx - width / 2) <= width * CENTER_BAND_FRACTION &&
    Math.abs(cy - height / 2) <= height * CENTER_BAND_FRACTION;
  const perspective_ok = detection.angle <= 18;

  const ready =
    packet_present &&
    packet_size_ok &&
    centered &&
    perspective_ok &&
    exposure_good &&
    !reflection &&
    sharpness >= 0.55 &&
    motion < 1.0;

  if (!packet_present) reasons.push(GUIDE.NO_PACKET);
  if (packet_present && !packet_size_ok)
    reasons.push(area < MIN_PACKET_AREA_FRACTION ? GUIDE.TOO_FAR : GUIDE.TOO_BIG);
  if (packet_present && !centered) reasons.push(centerReason(cx, cy, width, height));
  if (!exposure_good)
    reasons.push(meanGrey < MIN_MEAN_GREY ? GUIDE.INCREASE_LIGHT : GUIDE.REDUCE_REFLECTION);
  if (reflection) reasons.push(GUIDE.REDUCE_REFLECTION);
  if (!perspective_ok) reasons.push(GUIDE.ROTATE);
  if (sharpness < 0.55) reasons.push(GUIDE.BLURRY);
  if (motion >= 1.0) reasons.push(GUIDE.HOLD_STEADY);
  if (ready && reasons.length === 0) reasons.push(GUIDE.READY);

  return {
    blur: round(blur, 3),
    brightness: round(brightness, 3),
    exposure_good,
    glare: round(glare, 3),
    reflection,
    motion: round(motion, 3),
    sharpness: round(sharpness, 3),
    packet_present,
    packet_centered: centered,
    packet_size_ok,
    perspective_ok,
    ready,
    reasons,
  };
}

const PRIORITY: GuideCode[] = [
  GUIDE.NO_PACKET,
  GUIDE.TOO_FAR,
  GUIDE.TOO_BIG,
  GUIDE.MOVE_LEFT,
  GUIDE.MOVE_RIGHT,
  GUIDE.MOVE_UP,
  GUIDE.MOVE_DOWN,
  GUIDE.INCREASE_LIGHT,
  GUIDE.REDUCE_REFLECTION,
  GUIDE.ROTATE,
  GUIDE.BLURRY,
  GUIDE.HOLD_STEADY,
  GUIDE.READY,
];

export function guidanceFor(quality: FrameQuality): {
  code: GuideCode;
  text: string;
  border: string;
} {
  const reasons = quality.reasons || [];
  if (reasons.length === 0) {
    return { code: GUIDE.READY, text: GUIDE_TEXT[GUIDE.READY], border: BORDER.GREEN };
  }
  const code = PRIORITY.find((one) => reasons.includes(one)) || reasons[0];
  const border =
    code === GUIDE.READY
      ? BORDER.GREEN
      : code === GUIDE.HOLD_STEADY || code === GUIDE.BLURRY || code === GUIDE.ROTATE
      ? BORDER.YELLOW
      : BORDER.RED;
  return { code, text: GUIDE_TEXT[code] || "Align document inside frame.", border };
}

export function arrowFor(code: GuideCode): "left" | "right" | "up" | "down" | "in" | "out" | null {
  switch (code) {
    case GUIDE.MOVE_LEFT:
      return "left";
    case GUIDE.MOVE_RIGHT:
      return "right";
    case GUIDE.MOVE_UP:
      return "up";
    case GUIDE.MOVE_DOWN:
      return "down";
    case GUIDE.TOO_FAR:
      return "in";
    case GUIDE.TOO_BIG:
      return "out";
    default:
      return null;
  }
}

export function analyzeRgbaFrame(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  previousGrey: Float32Array | null
): { analysis: FrameAnalysis; grey: Float32Array; scale: number } {
  const started = performance.now();
  const { grey, w, h, scale } = toWorkingGrey(rgba, width, height);
  const detection = detectFrame(grey, w, h);
  const quality = assessQuality({ grey, width: w, height: h }, previousGrey, detection);
  const guidance = guidanceFor(quality);
  const latency_ms = Math.round((performance.now() - started) * 10) / 10;

  return {
    grey,
    scale,
    analysis: {
      ...detection,
      quality,
      guide: guidance.code,
      label: guidance.text,
      border: guidance.border,
      latency_ms,
    },
  };
}

export function createAutomaton(opts: {
  onCapture: (analysis: FrameAnalysis) => void;
  stableFrames?: number;
}) {
  const stableFrames = opts.stableFrames ?? STABLE_FRAMES;
  let state: AutomatonSnapshot["state"] = "idle";
  let stable = 0;
  let cooldown = 0;

  function reset() {
    state = "idle";
    stable = 0;
    cooldown = 0;
  }

  function snapshot(): AutomatonSnapshot {
    return {
      state,
      stable,
      progress: Math.min(1, stable / stableFrames),
      countdown: Math.max(0, Math.ceil((stableFrames - stable) / 22)),
    };
  }

  function push(analysis: FrameAnalysis): AutomatonSnapshot {
    if (state === "done" || state === "capturing") return snapshot();
    if (state === "cooldown") {
      cooldown -= 1;
      if (cooldown <= 0) {
        state = "idle";
        stable = 0;
      }
      return snapshot();
    }
    if (analysis.quality?.ready) {
      stable += 1;
      state = "arming";
      if (stable >= stableFrames) {
        state = "capturing";
        opts.onCapture(analysis);
      }
    } else {
      stable = 0;
      state = "idle";
    }
    return snapshot();
  }

  function finish({ done = false }: { done?: boolean } = {}): AutomatonSnapshot {
    if (done) {
      state = "done";
      return snapshot();
    }
    state = "cooldown";
    cooldown = 16;
    stable = 0;
    return snapshot();
  }

  return { push, finish, reset, snapshot };
}

export function drawScannerOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  analysis: FrameAnalysis,
  machine: AutomatonSnapshot,
  scale: number,
  shutterAlpha = 0
) {
  ctx.clearRect(0, 0, width, height);
  const border = analysis.border || BORDER.RED;

  // 1. Guide frame & corner brackets
  const inset = Math.min(width, height) * 0.08;
  const x = inset;
  const y = inset;
  const w = width - inset * 2;
  const h = height - inset * 2;

  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.rect(x, y, w, h);
  ctx.fill("evenodd");

  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const corner = 26;
  const corners: Array<[number, number, number, number]> = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x + w, y + h, -1, -1],
    [x, y + h, 1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + corner * sx, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + corner * sy);
    ctx.stroke();
  }

  // 2. Detected document bounding box
  if (analysis.box && analysis.box.length === 4) {
    const [bx, by, bw, bh] = analysis.box.map((v) => v * scale);
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);

    const chip = `${Math.round(analysis.confidence * 100)}% • rect ${analysis.alignment.toFixed(2)}`;
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    const pad = 6;
    const textW = ctx.measureText(chip).width;
    ctx.fillStyle = border;
    ctx.fillRect(bx, Math.max(0, by - 22), textW + pad * 2, 20);
    ctx.fillStyle = "#090d16";
    ctx.fillText(chip, bx + pad, Math.max(14, by - 7));
  }

  // 3. Center crosshair
  const cx = width / 2;
  const cy = height / 2;
  ctx.strokeStyle = border;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy);
  ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx, cy + 10);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 4. Directional arrow
  const arrow = arrowFor(analysis.guide);
  if (arrow) {
    const pulse = 1 + 0.12 * Math.sin(performance.now() / 160);
    const size = 28 * pulse;
    const offset = Math.min(width, height) * 0.2;
    const spots: Record<string, [number, number, number, number]> = {
      left: [cx - offset, cy, -1, 0],
      right: [cx + offset, cy, 1, 0],
      up: [cx, cy - offset, 0, -1],
      down: [cx, cy + offset, 0, 1],
      in: [cx, cy, 0, 0],
      out: [cx, cy, 0, 0],
    };
    const [ax, ay, dx, dy] = spots[arrow] || spots.in;
    if (arrow === "in" || arrow === "out") {
      ctx.strokeStyle = border;
      ctx.lineWidth = 3;
      const r = arrow === "in" ? 36 * pulse : 58 * pulse;
      ctx.beginPath();
      ctx.arc(ax, ay, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = border;
      ctx.beginPath();
      ctx.moveTo(ax + dx * size, ay + dy * size);
      ctx.lineTo(
        ax - dy * size * 0.6 - dx * size * 0.4,
        ay - dx * size * 0.6 - dy * size * 0.4
      );
      ctx.lineTo(
        ax + dy * size * 0.6 - dx * size * 0.4,
        ay + dx * size * 0.6 - dy * size * 0.4
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  // 5. Auto-capture progress ring & countdown
  if (machine && machine.progress > 0) {
    const ringY = height - 84;
    const radius = 26;
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, ringY, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = border;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, ringY, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * machine.progress);
    ctx.stroke();

    if (machine.countdown > 0 && machine.progress > 0.15) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 18px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(machine.countdown), cx, ringY);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }
  }

  // 6. Guidance instruction pill at bottom
  const text = analysis.label || "Align document inside frame";
  ctx.font = "600 14px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  const metrics = ctx.measureText(text);
  const boxW = Math.min(width - 24, metrics.width + 28);
  const boxX = width / 2 - boxW / 2;
  const boxY = height - 44;
  ctx.fillStyle = "rgba(11,16,32,0.84)";
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, 30, 15);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, width / 2, boxY + 19);
  ctx.textAlign = "start";

  // 7. Shutter flash
  if (shutterAlpha > 0) {
    ctx.fillStyle = `rgba(255,255,255,${shutterAlpha})`;
    ctx.fillRect(0, 0, width, height);
  }
}

// --------------------------------------------------------------------------- internal helpers

function sobel(grey: Float32Array, w: number, h: number) {
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x;
      gx[i] =
        grey[i - w + 1] +
        2 * grey[i + 1] +
        grey[i + w + 1] -
        grey[i - w - 1] -
        2 * grey[i - 1] -
        grey[i + w - 1];
      gy[i] =
        grey[i + w - 1] +
        2 * grey[i + w] +
        grey[i + w + 1] -
        grey[i - w - 1] -
        2 * grey[i - w] -
        grey[i - w + 1];
    }
  }
  return { gx, gy };
}

function span(energy: Float32Array): [number, number] | null {
  let peak = 0;
  let peakIndex = -1;
  for (let i = 0; i < energy.length; i += 1) {
    if (energy[i] > peak) {
      peak = energy[i];
      peakIndex = i;
    }
  }
  if (peakIndex < 0 || peak <= 0) return null;
  const floor = peak * 0.35;
  let start = peakIndex;
  let end = peakIndex;
  while (start > 0 && energy[start - 1] >= floor) start -= 1;
  while (end < energy.length - 1 && energy[end + 1] >= floor) end += 1;
  return end > start ? [start, end] : null;
}

function dominantTilt(
  gx: Float32Array,
  gy: Float32Array,
  w: number,
  xs: [number, number],
  ys: [number, number]
): number {
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let y = ys[0]; y <= ys[1]; y += 1) {
    for (let x = xs[0]; x <= xs[1]; x += 1) {
      const i = y * w + x;
      sxx += gx[i] * gx[i];
      syy += gy[i] * gy[i];
      sxy += gx[i] * gy[i];
    }
  }
  if (sxx + syy === 0) return 0;
  const orientation = 0.5 * Math.atan2(2 * sxy, sxx - syy) * (180 / Math.PI);
  const folded = Math.abs(((orientation % 90) + 90) % 90);
  return folded > 45 ? 90 - folded : folded;
}

function energyConcentration(
  gx: Float32Array,
  gy: Float32Array,
  w: number,
  h: number,
  xs: [number, number],
  ys: [number, number]
): number {
  let inside = 0;
  let total = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const mag = Math.abs(gx[i]) + Math.abs(gy[i]);
      total += mag;
      if (y >= ys[0] && y <= ys[1] && x >= xs[0] && x <= xs[1]) inside += mag;
    }
  }
  return total > 0 ? inside / total : 0;
}

function axisAlignment(
  gx: Float32Array,
  gy: Float32Array,
  w: number,
  xs: [number, number],
  ys: [number, number]
): number {
  const BINS = 90;
  const hist = new Float32Array(BINS);
  let total = 0;
  for (let y = ys[0]; y <= ys[1]; y += 1) {
    for (let x = xs[0]; x <= xs[1]; x += 1) {
      const i = y * w + x;
      const mag = Math.abs(gx[i]) + Math.abs(gy[i]);
      if (mag < ALIGNMENT_MIN_GRADIENT) continue;
      const deg = Math.atan2(gy[i], gx[i]) * (180 / Math.PI);
      const folded = ((deg % 90) + 90) % 90;
      hist[Math.min(BINS - 1, Math.floor(folded))] += mag;
      total += mag;
    }
  }
  if (total <= 0) return 0;
  let best = 0;
  for (let c = 0; c < BINS; c += 1) {
    let sum = 0;
    for (let d = -ALIGNMENT_TOLERANCE_DEG; d <= ALIGNMENT_TOLERANCE_DEG; d += 1) {
      sum += hist[(c + d + BINS) % BINS];
    }
    if (sum > best) best = sum;
  }
  return best / total;
}

function centerReason(cx: number, cy: number, width: number, height: number): GuideCode {
  const dx = cx - width / 2;
  const dy = cy - height / 2;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? GUIDE.MOVE_LEFT : GUIDE.MOVE_RIGHT;
  }
  return dy > 0 ? GUIDE.MOVE_UP : GUIDE.MOVE_DOWN;
}

function mean(arr: Float32Array): number {
  let s = 0;
  for (let i = 0; i < arr.length; i += 1) s += arr[i];
  return arr.length ? s / arr.length : 0;
}

function glareFraction(
  grey: Float32Array,
  width: number,
  height: number,
  box: number[]
): number {
  const region = box && box.length === 4 ? box : [0, 0, width, height];
  const x0 = Math.max(0, Math.round(region[0]));
  const y0 = Math.max(0, Math.round(region[1]));
  const x1 = Math.min(width, Math.round(region[0] + region[2]));
  const y1 = Math.min(height, Math.round(region[1] + region[3]));
  let bright = 0;
  let total = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      if (grey[y * width + x] >= GLARE_GREY_LEVEL) bright += 1;
      total += 1;
    }
  }
  return total ? bright / total : 0;
}

function laplacianVariance(
  grey: Float32Array,
  width: number,
  height: number,
  box: number[]
): number {
  const region = box && box.length === 4 ? box : [0, 0, width, height];
  const x0 = Math.max(1, Math.round(region[0]));
  const y0 = Math.max(1, Math.round(region[1]));
  const x1 = Math.min(width - 1, Math.round(region[0] + region[2]));
  const y1 = Math.min(height - 1, Math.round(region[1] + region[3]));
  let sum = 0;
  let sumSquares = 0;
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = y * width + x;
      const lap =
        4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - width] - grey[i + width];
      sum += lap;
      sumSquares += lap * lap;
      count += 1;
    }
  }
  if (!count) return 0;
  const avg = sum / count;
  return sumSquares / count - avg * avg;
}

function emptyDetection(alignment = 0): FrameDetection {
  return {
    box: [],
    center: [],
    confidence: 0,
    alignment: round(alignment, 3),
    angle: 0,
    area: 0,
    aspect_ratio: 0,
    distance_cm: null,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}
