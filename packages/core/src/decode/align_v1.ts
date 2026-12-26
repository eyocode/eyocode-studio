// packages/core/src/decode/align_v1.ts
//
// EYOCODE Binary — Finder-square based alignment (no CV libs).
// Detects nested square finder patterns in TL/BL/BR, estimates affine, warps to 512x512.
//
// Ported from: server/visual/encoder/v1/align_v1.ts (EYOCODE main repo)
// Monochrome path only (finder-square detection). No palette logic.

export type RGBAImage = { raw: Uint8Array; width: number; height: number };
export type Point = { x: number; y: number };

export type RegMarkDetection = {
  ok: boolean;
  tl?: Point;
  bl?: Point;
  br?: Point;
  debug?: {
    cyanCount: number;
    magentaCount: number;
    cyanTopCount: number;
    cyanBottomCount: number;

    thresholds: {
      cyanMaxD2: number;
      magentaMaxD2: number;
      minAlpha: number;
      minCountTL: number;
      minCountBL: number;
      minCountBR: number;
      colorMode: "dist2" | "dominance";
      cyanDomMin: number;
      magentaDomMin: number;
      chanMinCyan: number;
      chanMinMagenta: number;

      blackMaxLuma: number;
      whiteMinLuma: number;
      minBlackCount: number;
      aspectTol: number;
      sizeTolFrac: number;
      probeEnabled: boolean;
      probeSlack: number;

      rescueEnabled: boolean;
      rescueRoiScale: number;
      rescueDomRelax: number;
      rescueChanRelax: number;
      rescueTopK: number;
      rescueMinK: number;
      rescueFallbackMode: boolean;
    };

    expected?: { tl: Point; bl: Point; br: Point };
    rois?: { tl: Roi; bl: Roi; br: Roi };
    roiHalf?: number;

    finder?: {
      tl?: FinderDebug;
      bl?: FinderDebug;
      br?: FinderDebug;
    };

    brErrPx?: number;
    maxBrErrPx?: number;
    reason?: string;
    pass?: "A_strict" | "B_rescue";
  };
};

type Affine = { a: number; b: number; c: number; d: number; e: number; f: number };
type Roi = { x0: number; y0: number; x1: number; y1: number };

type FinderDebug = {
  blackCount: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  bboxW: number;
  bboxH: number;
  aspect: number;
  sizeOk: boolean;
  probeOk: boolean;
  probes?: { border: number; ring: number; core: number };
  score?: number;
  distToExpectedPx?: number;
};

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function getPixel(raw: Uint8Array, width: number, x: number, y: number) {
  const i = (y * width + x) * 4;
  return { r: raw[i], g: raw[i + 1], b: raw[i + 2], a: raw[i + 3] };
}

function luma(r: number, g: number, b: number) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function roiAround(pt: Point, half: number, w: number, h: number): Roi {
  return {
    x0: clamp(Math.round(pt.x - half), 0, w - 1),
    y0: clamp(Math.round(pt.y - half), 0, h - 1),
    x1: clamp(Math.round(pt.x + half), 0, w - 1),
    y1: clamp(Math.round(pt.y + half), 0, h - 1),
  };
}

function dist(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function expectedRegMarksCanonical(size = 512): {
  tl: Point;
  bl: Point;
  br: Point;
  insetPx: number;
  finderSizePx: number;
  ringPx: number;
} {
  const insetPx = Math.round(size * 0.07);
  const finderSizePx = Math.round(size * 0.085);
  const ringPx = Math.max(2, Math.round(finderSizePx * 0.18));

  const cxL = insetPx + finderSizePx / 2;
  const cxR = size - insetPx - finderSizePx / 2;
  const cyT = insetPx + finderSizePx / 2;
  const cyB = size - insetPx - finderSizePx / 2;

  return {
    insetPx,
    finderSizePx,
    ringPx,
    tl: { x: cxL, y: cyT },
    bl: { x: cxL, y: cyB },
    br: { x: cxR, y: cyB },
  };
}

function sampleLumaNN(img: RGBAImage, x: number, y: number) {
  const xi = clamp(Math.round(x), 0, img.width - 1);
  const yi = clamp(Math.round(y), 0, img.height - 1);
  const p = getPixel(img.raw, img.width, xi, yi);
  return luma(p.r, p.g, p.b);
}

/**
 * Probe the nested-square signature but FORCE sampling to be INSIDE the detected bbox.
 * This prevents false negatives when the "border" probe lands outside the mark.
 */
function probeNestedSquareInBbox(
  img: RGBAImage,
  bbox: { x0: number; y0: number; x1: number; y1: number },
  blackMaxLuma: number,
  whiteMinLuma: number,
  probeSlack: number
) {
  const inset = 2;
  const xMin = bbox.x0 + inset;
  const xMax = bbox.x1 - inset;
  const yMin = bbox.y0 + inset;
  const yMax = bbox.y1 - inset;

  const cx = (bbox.x0 + bbox.x1) * 0.5;
  const cy = (bbox.y0 + bbox.y1) * 0.5;

  const bw = Math.max(1, bbox.x1 - bbox.x0 + 1);
  const bh = Math.max(1, bbox.y1 - bbox.y0 + 1);
  const s = Math.min(bw, bh);

  const borderOff = s * 0.42;
  const ringOff = s * 0.22;

  const borderX = clamp(cx + borderOff, xMin, xMax);
  const ringX = clamp(cx + ringOff, xMin, xMax);
  const coreX = clamp(cx, xMin, xMax);

  const yP = clamp(cy, yMin, yMax);

  const borderY = sampleLumaNN(img, borderX, yP);
  const ringY = sampleLumaNN(img, ringX, yP);
  const coreY = sampleLumaNN(img, coreX, yP);

  const probes = { border: borderY, ring: ringY, core: coreY };

  const blackOkBorder = borderY <= blackMaxLuma + probeSlack;
  const whiteOkRing = ringY >= whiteMinLuma - probeSlack;
  const blackOkCore = coreY <= blackMaxLuma + probeSlack;

  return { ok: blackOkBorder && whiteOkRing && blackOkCore, probes };
}

function detectFinderInRoi(
  img: RGBAImage,
  roi: Roi,
  expectedCenterInImg: Point,
  expectedFinderSizePxInImg: number,
  _expectedRingPxInImg: number,
  opts: {
    step: number;
    minAlpha: number;
    blackMaxLuma: number;
    whiteMinLuma: number;
    minBlackCount: number;
    aspectTol: number;
    sizeTolFrac: number;
    probeEnabled: boolean;
    probeSlack: number;
  }
): { ok: boolean; center?: Point; dbg: FinderDebug } {
  const step = Math.max(1, opts.step | 0);

  const rw = Math.max(1, Math.floor((roi.x1 - roi.x0 + 1) / step));
  const rh = Math.max(1, Math.floor((roi.y1 - roi.y0 + 1) / step));

  const mask = new Uint8Array(rw * rh);

  for (let gy = 0; gy < rh; gy++) {
    const y = clamp(roi.y0 + gy * step, 0, img.height - 1);
    for (let gx = 0; gx < rw; gx++) {
      const x = clamp(roi.x0 + gx * step, 0, img.width - 1);
      const p = getPixel(img.raw, img.width, x, y);
      if (p.a < opts.minAlpha) continue;
      const Y = luma(p.r, p.g, p.b);
      if (Y <= opts.blackMaxLuma) mask[gy * rw + gx] = 1;
    }
  }

  const visited = new Uint8Array(mask.length);
  const stack: number[] = [];

  type Comp = { count: number; minGX: number; minGY: number; maxGX: number; maxGY: number };
  const comps: Comp[] = [];

  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || visited[i]) continue;

    visited[i] = 1;
    stack.push(i);

    let count = 0;
    let minGX = 1e9,
      minGY = 1e9,
      maxGX = -1e9,
      maxGY = -1e9;

    while (stack.length) {
      const idx = stack.pop()!;
      const gx = idx % rw;
      const gy = (idx / rw) | 0;

      count++;
      if (gx < minGX) minGX = gx;
      if (gy < minGY) minGY = gy;
      if (gx > maxGX) maxGX = gx;
      if (gy > maxGY) maxGY = gy;

      const n = idx - rw;
      const s = idx + rw;
      const w = idx - 1;
      const e = idx + 1;

      if (gy > 0 && mask[n] && !visited[n]) {
        visited[n] = 1;
        stack.push(n);
      }
      if (gy + 1 < rh && mask[s] && !visited[s]) {
        visited[s] = 1;
        stack.push(s);
      }
      if (gx > 0 && mask[w] && !visited[w]) {
        visited[w] = 1;
        stack.push(w);
      }
      if (gx + 1 < rw && mask[e] && !visited[e]) {
        visited[e] = 1;
        stack.push(e);
      }
    }

    if (count < Math.max(8, Math.round(opts.minBlackCount * 0.15))) continue;

    comps.push({ count, minGX, minGY, maxGX, maxGY });
  }

  if (comps.length === 0) {
    const dbg: FinderDebug = {
      blackCount: 0,
      bbox: { x0: roi.x0, y0: roi.y0, x1: roi.x1, y1: roi.y1 },
      bboxW: 0,
      bboxH: 0,
      aspect: 999,
      sizeOk: false,
      probeOk: false,
      score: 0,
      distToExpectedPx: undefined,
    };
    return { ok: false, dbg };
  }

  const sizeLo = expectedFinderSizePxInImg * (1 - opts.sizeTolFrac);
  const sizeHi = expectedFinderSizePxInImg * (1 + opts.sizeTolFrac);

  let bestCenter: Point | undefined;
  let bestDbg: FinderDebug | undefined;
  let bestScore = -Infinity;

  for (const c of comps) {
    const x0 = clamp(roi.x0 + c.minGX * step, 0, img.width - 1);
    const y0 = clamp(roi.y0 + c.minGY * step, 0, img.height - 1);
    const x1 = clamp(roi.x0 + c.maxGX * step, 0, img.width - 1);
    const y1 = clamp(roi.y0 + c.maxGY * step, 0, img.height - 1);

    const bboxW = x1 - x0 + 1;
    const bboxH = y1 - y0 + 1;
    const aspect = bboxW / Math.max(1, bboxH);

    const aspectOk = Math.abs(1 - aspect) <= opts.aspectTol;
    const sizeOk = bboxW >= sizeLo && bboxW <= sizeHi && bboxH >= sizeLo && bboxH <= sizeHi;

    const center: Point = { x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5 };

    let probeOk = true;
    let probes: { border: number; ring: number; core: number } | undefined = undefined;

    if (opts.probeEnabled) {
      const pr = probeNestedSquareInBbox(img, { x0, y0, x1, y1 }, opts.blackMaxLuma, opts.whiteMinLuma, opts.probeSlack);
      probeOk = pr.ok;
      probes = pr.probes;
    }

    let probeContrast = 0;
    if (probes) probeContrast = (probes.ring - probes.border) + (probes.ring - probes.core);

    const sizeMid = expectedFinderSizePxInImg;
    const sizeErr = Math.abs(Math.min(bboxW, bboxH) - sizeMid) / Math.max(1, sizeMid);
    const sizeScore = 1 - Math.min(1, sizeErr);

    const blackScore = Math.min(1, c.count / Math.max(1, opts.minBlackCount * 2));

    const dExp = dist(center, expectedCenterInImg);
    const dNorm = dExp / Math.max(6, expectedFinderSizePxInImg);
    const closeScore = 1 - Math.min(1, dNorm);

    const distPenalty = dNorm * 400;

    const score =
      (opts.probeEnabled ? (probeOk ? 1200 : -1200) : 0) +
      (aspectOk ? 60 : -220) +
      (sizeOk ? 120 : -160) +
      sizeScore * 120 +
      blackScore * 80 +
      closeScore * 260 +
      probeContrast -
      distPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestCenter = center;
      bestDbg = {
        blackCount: c.count,
        bbox: { x0, y0, x1, y1 },
        bboxW,
        bboxH,
        aspect,
        sizeOk,
        probeOk,
        probes,
        score,
        distToExpectedPx: dExp,
      };
    }
  }

  if (!bestCenter || !bestDbg) {
    const dbg: FinderDebug = {
      blackCount: 0,
      bbox: { x0: roi.x0, y0: roi.y0, x1: roi.x1, y1: roi.y1 },
      bboxW: 0,
      bboxH: 0,
      aspect: 999,
      sizeOk: false,
      probeOk: false,
      score: 0,
    };
    return { ok: false, dbg };
  }

  const ok =
    bestDbg.blackCount >= opts.minBlackCount &&
    Math.abs(1 - bestDbg.aspect) <= opts.aspectTol &&
    bestDbg.sizeOk;

  return { ok, center: bestCenter, dbg: bestDbg };
}

export function detectRegistrationMarksByFinder(
  img: RGBAImage,
  opts?: {
    step?: number;
    minAlpha?: number;
    roiHalf?: number;
    canonicalSize?: number;

    blackMaxLuma?: number;
    whiteMinLuma?: number;
    minBlackCount?: number;
    aspectTol?: number;
    sizeTolFrac?: number;

    probeEnabled?: boolean;
    probeSlack?: number;

    rescueEnabled?: boolean;
    rescueRoiScale?: number;
  }
): RegMarkDetection {
  const step = opts?.step ?? (process.env.ALIGN_STEP ? Number(process.env.ALIGN_STEP) : 1);
  const minAlpha = opts?.minAlpha ?? (process.env.ALIGN_MIN_ALPHA ? Number(process.env.ALIGN_MIN_ALPHA) : 20);

  const canonicalSize = opts?.canonicalSize ?? 512;
  const roiHalf = opts?.roiHalf ?? (process.env.ALIGN_ROI_HALF ? Number(process.env.ALIGN_ROI_HALF) : Math.round(512 * 0.11));

  const blackMaxLuma = opts?.blackMaxLuma ?? (process.env.ALIGN_BLACK_MAX_LUMA ? Number(process.env.ALIGN_BLACK_MAX_LUMA) : 85);
  const whiteMinLuma = opts?.whiteMinLuma ?? (process.env.ALIGN_WHITE_MIN_LUMA ? Number(process.env.ALIGN_WHITE_MIN_LUMA) : 170);
  const minBlackCount = opts?.minBlackCount ?? (process.env.ALIGN_MIN_BLACK_COUNT ? Number(process.env.ALIGN_MIN_BLACK_COUNT) : 80);

  const aspectTol = opts?.aspectTol ?? (process.env.ALIGN_FINDER_ASPECT_TOL ? Number(process.env.ALIGN_FINDER_ASPECT_TOL) : 0.25);
  const sizeTolFrac = opts?.sizeTolFrac ?? (process.env.ALIGN_FINDER_SIZE_TOL ? Number(process.env.ALIGN_FINDER_SIZE_TOL) : 0.45);

  const probeEnabled = opts?.probeEnabled ?? ((process.env.ALIGN_FINDER_PROBE ?? "1") === "1");
  const probeSlack = opts?.probeSlack ?? (process.env.ALIGN_FINDER_PROBE_SLACK ? Number(process.env.ALIGN_FINDER_PROBE_SLACK) : 35);

  const rescueEnabled = opts?.rescueEnabled ?? ((process.env.ALIGN_RESCUE ?? "1") === "1");
  const rescueRoiScale = opts?.rescueRoiScale ?? (process.env.ALIGN_RESCUE_ROI_SCALE ? Number(process.env.ALIGN_RESCUE_ROI_SCALE) : 1.35);

  const expCan = expectedRegMarksCanonical(canonicalSize);

  const sx = img.width / canonicalSize;
  const sy = img.height / canonicalSize;

  const exp = {
    tl: { x: expCan.tl.x * sx, y: expCan.tl.y * sy },
    bl: { x: expCan.bl.x * sx, y: expCan.bl.y * sy },
    br: { x: expCan.br.x * sx, y: expCan.br.y * sy },
  };

  const expectedFinderSizePxInImg = expCan.finderSizePx * sx;
  const expectedRingPxInImg = expCan.ringPx * sx;

  const roisStrict = {
    tl: roiAround(exp.tl, roiHalf, img.width, img.height),
    bl: roiAround(exp.bl, roiHalf, img.width, img.height),
    br: roiAround(exp.br, roiHalf, img.width, img.height),
  };

  const roisRescue = rescueEnabled
    ? {
        tl: roiAround(exp.tl, roiHalf * rescueRoiScale, img.width, img.height),
        bl: roiAround(exp.bl, roiHalf * rescueRoiScale, img.width, img.height),
        br: roiAround(exp.br, roiHalf * rescueRoiScale, img.width, img.height),
      }
    : roisStrict;

  function runPass(pass: "A_strict" | "B_rescue") {
    const rois = pass === "A_strict" ? roisStrict : roisRescue;

    const blackMax = pass === "A_strict" ? blackMaxLuma : Math.min(140, blackMaxLuma + 25);
    const whiteMin = pass === "A_strict" ? whiteMinLuma : Math.max(110, whiteMinLuma - 25);
    const minCnt = pass === "A_strict" ? minBlackCount : Math.max(20, Math.round(minBlackCount * 0.55));

    const common = {
      step,
      minAlpha,
      blackMaxLuma: blackMax,
      whiteMinLuma: whiteMin,
      minBlackCount: minCnt,
      aspectTol,
      sizeTolFrac,
      probeEnabled,
      probeSlack,
    };

    const tl = detectFinderInRoi(img, rois.tl, exp.tl, expectedFinderSizePxInImg, expectedRingPxInImg, common);
    const bl = detectFinderInRoi(img, rois.bl, exp.bl, expectedFinderSizePxInImg, expectedRingPxInImg, common);
    const br = detectFinderInRoi(img, rois.br, exp.br, expectedFinderSizePxInImg, expectedRingPxInImg, common);

    return {
      pass,
      rois,
      ok: !!(tl.ok && bl.ok && br.ok && tl.center && bl.center && br.center),
      tl,
      bl,
      br,
      blackMax,
      whiteMin,
      minCnt,
    };
  }

  const passA = runPass("A_strict");
  const passB = !passA.ok && rescueEnabled ? runPass("B_rescue") : null;
  const chosen = passA.ok ? passA : passB;

  if (!chosen || !chosen.ok || !chosen.tl.center || !chosen.bl.center || !chosen.br.center) {
    return {
      ok: false,
      debug: {
        cyanCount: 0,
        magentaCount: 0,
        cyanTopCount: 0,
        cyanBottomCount: 0,
        thresholds: {
          cyanMaxD2: 0,
          magentaMaxD2: 0,
          minAlpha,
          minCountTL: 0,
          minCountBL: 0,
          minCountBR: 0,
          colorMode: "dominance",
          cyanDomMin: 0,
          magentaDomMin: 0,
          chanMinCyan: 0,
          chanMinMagenta: 0,

          blackMaxLuma: chosen ? chosen.blackMax : blackMaxLuma,
          whiteMinLuma: chosen ? chosen.whiteMin : whiteMinLuma,
          minBlackCount: chosen ? chosen.minCnt : minBlackCount,
          aspectTol,
          sizeTolFrac,
          probeEnabled,
          probeSlack,

          rescueEnabled,
          rescueRoiScale,
          rescueDomRelax: 0,
          rescueChanRelax: 0,
          rescueTopK: 0,
          rescueMinK: 0,
          rescueFallbackMode: false,
        },
        expected: exp,
        rois: (chosen?.rois as any) ?? roisStrict,
        roiHalf,
        pass: chosen?.pass ?? "A_strict",
        finder: {
          tl: chosen?.tl?.dbg,
          bl: chosen?.bl?.dbg,
          br: chosen?.br?.dbg,
        },
        reason: "finder detection failed in one or more corners",
      },
    };
  }

  const tl = chosen.tl.center;
  const bl = chosen.bl.center;
  const br = chosen.br.center;

  if (tl.y >= bl.y - 5) {
    return {
      ok: false,
      debug: {
        cyanCount: 0,
        magentaCount: 0,
        cyanTopCount: 0,
        cyanBottomCount: 0,
        thresholds: {
          cyanMaxD2: 0,
          magentaMaxD2: 0,
          minAlpha,
          minCountTL: 0,
          minCountBL: 0,
          minCountBR: 0,
          colorMode: "dominance",
          cyanDomMin: 0,
          magentaDomMin: 0,
          chanMinCyan: 0,
          chanMinMagenta: 0,

          blackMaxLuma: chosen.blackMax,
          whiteMinLuma: chosen.whiteMin,
          minBlackCount: chosen.minCnt,
          aspectTol,
          sizeTolFrac,
          probeEnabled,
          probeSlack,

          rescueEnabled,
          rescueRoiScale,
          rescueDomRelax: 0,
          rescueChanRelax: 0,
          rescueTopK: 0,
          rescueMinK: 0,
          rescueFallbackMode: false,
        },
        expected: exp,
        rois: chosen.rois,
        roiHalf,
        pass: chosen.pass,
        finder: {
          tl: chosen.tl.dbg,
          bl: chosen.bl.dbg,
          br: chosen.br.dbg,
        },
        reason: "TL/BL geometry failed (tl.y >= bl.y)",
      },
    };
  }

  const maxBrErrPx = process.env.ALIGN_MAX_BR_ERR_PX ? Number(process.env.ALIGN_MAX_BR_ERR_PX) : 10;

  try {
    const expCan2 = expectedRegMarksCanonical(canonicalSize);
    const exp2 = {
      tl: { x: expCan2.tl.x * sx, y: expCan2.tl.y * sy },
      bl: { x: expCan2.bl.x * sx, y: expCan2.bl.y * sy },
      br: { x: expCan2.br.x * sx, y: expCan2.br.y * sy },
    };

    const aff = solveAffine([tl, bl, br], [exp2.tl, exp2.bl, exp2.br]);
    const brMapped = { x: aff.a * br.x + aff.b * br.y + aff.c, y: aff.d * br.x + aff.e * br.y + aff.f };
    const err = dist(brMapped, exp2.br);

    if (err > maxBrErrPx) {
      return {
        ok: false,
        debug: {
          cyanCount: 0,
          magentaCount: 0,
          cyanTopCount: 0,
          cyanBottomCount: 0,
          thresholds: {
            cyanMaxD2: 0,
            magentaMaxD2: 0,
            minAlpha,
            minCountTL: 0,
            minCountBL: 0,
            minCountBR: 0,
            colorMode: "dominance",
            cyanDomMin: 0,
            magentaDomMin: 0,
            chanMinCyan: 0,
            chanMinMagenta: 0,

            blackMaxLuma: chosen.blackMax,
            whiteMinLuma: chosen.whiteMin,
            minBlackCount: chosen.minCnt,
            aspectTol,
            sizeTolFrac,
            probeEnabled,
            probeSlack,

            rescueEnabled,
            rescueRoiScale,
            rescueDomRelax: 0,
            rescueChanRelax: 0,
            rescueTopK: 0,
            rescueMinK: 0,
            rescueFallbackMode: false,
          },
          expected: exp,
          rois: chosen.rois,
          roiHalf,
          brErrPx: err,
          maxBrErrPx,
          pass: chosen.pass,
          finder: {
            tl: chosen.tl.dbg,
            bl: chosen.bl.dbg,
            br: chosen.br.dbg,
          },
          reason: "BR reprojection error too large",
        },
      };
    }
  } catch (e) {
    return {
      ok: false,
      debug: {
        cyanCount: 0,
        magentaCount: 0,
        cyanTopCount: 0,
        cyanBottomCount: 0,
        thresholds: {
          cyanMaxD2: 0,
          magentaMaxD2: 0,
          minAlpha,
          minCountTL: 0,
          minCountBL: 0,
          minCountBR: 0,
          colorMode: "dominance",
          cyanDomMin: 0,
          magentaDomMin: 0,
          chanMinCyan: 0,
          chanMinMagenta: 0,

          blackMaxLuma: chosen.blackMax,
          whiteMinLuma: chosen.whiteMin,
          minBlackCount: chosen.minCnt,
          aspectTol,
          sizeTolFrac,
          probeEnabled,
          probeSlack,

          rescueEnabled,
          rescueRoiScale,
          rescueDomRelax: 0,
          rescueChanRelax: 0,
          rescueTopK: 0,
          rescueMinK: 0,
          rescueFallbackMode: false,
        },
        expected: exp,
        rois: chosen.rois,
        roiHalf,
        pass: chosen.pass,
        finder: {
          tl: chosen.tl.dbg,
          bl: chosen.bl.dbg,
          br: chosen.br.dbg,
        },
        reason: `affine fit failed: ${(e as Error)?.message ?? String(e)}`,
      },
    };
  }

  return {
    ok: true,
    tl,
    bl,
    br,
    debug: {
      cyanCount: 0,
      magentaCount: 0,
      cyanTopCount: 0,
      cyanBottomCount: 0,
      thresholds: {
        cyanMaxD2: 0,
        magentaMaxD2: 0,
        minAlpha,
        minCountTL: 0,
        minCountBL: 0,
        minCountBR: 0,
        colorMode: "dominance",
        cyanDomMin: 0,
        magentaDomMin: 0,
        chanMinCyan: 0,
        chanMinMagenta: 0,

        blackMaxLuma: chosen.blackMax,
        whiteMinLuma: chosen.whiteMin,
        minBlackCount: chosen.minCnt,
        aspectTol,
        sizeTolFrac,
        probeEnabled,
        probeSlack,

        rescueEnabled,
        rescueRoiScale,
        rescueDomRelax: 0,
        rescueChanRelax: 0,
        rescueTopK: 0,
        rescueMinK: 0,
        rescueFallbackMode: false,
      },
      expected: exp,
      rois: chosen.rois,
      roiHalf,
      pass: chosen.pass,
      finder: {
        tl: chosen.tl.dbg,
        bl: chosen.bl.dbg,
        br: chosen.br.dbg,
      },
    },
  };
}

// ---------- Affine solve from 3 points ----------
function det3(m: number[][]) {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

function inv3(m: number[][]) {
  const D = det3(m);
  if (Math.abs(D) < 1e-9) throw new Error("Affine solve failed: degenerate points");
  const invD = 1 / D;

  const a00 = (m[1][1] * m[2][2] - m[1][2] * m[2][1]) * invD;
  const a01 = (m[0][2] * m[2][1] - m[0][1] * m[2][2]) * invD;
  const a02 = (m[0][1] * m[1][2] - m[0][2] * m[1][1]) * invD;

  const a10 = (m[1][2] * m[2][0] - m[1][0] * m[2][2]) * invD;
  const a11 = (m[0][0] * m[2][2] - m[0][2] * m[2][0]) * invD;
  const a12 = (m[0][2] * m[1][0] - m[0][0] * m[1][2]) * invD;

  const a20 = (m[1][0] * m[2][1] - m[1][1] * m[2][0]) * invD;
  const a21 = (m[0][1] * m[2][0] - m[0][0] * m[2][1]) * invD;
  const a22 = (m[0][0] * m[1][1] - m[0][1] * m[1][0]) * invD;

  return [
    [a00, a01, a02],
    [a10, a11, a12],
    [a20, a21, a22],
  ];
}

function mulMatVec(m: number[][], v: number[]) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

function solveAffine(from: Point[], to: Point[]): Affine {
  const X = [
    [from[0].x, from[0].y, 1],
    [from[1].x, from[1].y, 1],
    [from[2].x, from[2].y, 1],
  ];
  const invX = inv3(X);

  const vx = [to[0].x, to[1].x, to[2].x];
  const vy = [to[0].y, to[1].y, to[2].y];

  const abc = mulMatVec(invX, vx);
  const def = mulMatVec(invX, vy);

  return { a: abc[0], b: abc[1], c: abc[2], d: def[0], e: def[1], f: def[2] };
}

// ---------- Warp to canonical ----------
function sampleBilinear(img: RGBAImage, x: number, y: number): [number, number, number, number] {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;

  const fx = x - x0;
  const fy = y - y0;

  function px(xx: number, yy: number): [number, number, number, number] {
    const xi = clamp(xx, 0, img.width - 1);
    const yi = clamp(yy, 0, img.height - 1);
    const i = (yi * img.width + xi) * 4;
    const d = img.raw;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  }

  const p00 = px(x0, y0);
  const p10 = px(x1, y0);
  const p01 = px(x0, y1);
  const p11 = px(x1, y1);

  const out: [number, number, number, number] = [0, 0, 0, 0];

  for (let c = 0; c < 4; c++) {
    const a = p00[c] * (1 - fx) + p10[c] * fx;
    const b = p01[c] * (1 - fx) + p11[c] * fx;
    out[c] = a * (1 - fy) + b * fy;
  }
  return out;
}

export function warpToCanonicalAffine(img: RGBAImage, aff: Affine, size = 512): RGBAImage {
  const det = aff.a * aff.e - aff.b * aff.d;
  if (Math.abs(det) < 1e-9) throw new Error("Affine invert failed");

  const invA = aff.e / det;
  const invB = -aff.b / det;
  const invD = -aff.d / det;
  const invE = aff.a / det;

  const out = new Uint8Array(size * size * 4);

  for (let y2 = 0; y2 < size; y2++) {
    for (let x2 = 0; x2 < size; x2++) {
      const x = invA * (x2 - aff.c) + invB * (y2 - aff.f);
      const y = invD * (x2 - aff.c) + invE * (y2 - aff.f);

      const oi = (y2 * size + x2) * 4;

      if (x >= 0 && x < img.width - 1 && y >= 0 && y < img.height - 1) {
        const [r, g, b, a] = sampleBilinear(img, x, y);
        out[oi] = r | 0;
        out[oi + 1] = g | 0;
        out[oi + 2] = b | 0;
        out[oi + 3] = a | 0;
      } else {
        out[oi] = 255;
        out[oi + 1] = 255;
        out[oi + 2] = 255;
        out[oi + 3] = 255;
      }
    }
  }

  return { raw: out, width: size, height: size };
}

export function alignByRegistrationMarks(img: RGBAImage, size = 512) {
  const det = detectRegistrationMarksByFinder(img, {
    step: process.env.ALIGN_STEP ? Number(process.env.ALIGN_STEP) : 1,
    roiHalf: process.env.ALIGN_ROI_HALF ? Number(process.env.ALIGN_ROI_HALF) : undefined,
    canonicalSize: size,
  });

  if (!det.ok || !det.tl || !det.bl || !det.br) {
    return { ok: false as const, det };
  }

  const exp = expectedRegMarksCanonical(size);
  const aff = solveAffine([det.tl, det.bl, det.br], [exp.tl, exp.bl, exp.br]);
  const warped = warpToCanonicalAffine(img, aff, size);

  return { ok: true as const, det, aff, warped };
}
