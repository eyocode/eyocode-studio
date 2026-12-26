// packages/core/src/layout/params_layout_v1.ts
//
// Experimental layout params for "binary beauty" explorations.
// NEW SYSTEM: does NOT modify canonical V1 wedge ordering or capacity.
// It only changes how wedge bits are *drawn* (and later, where we sample).

export type LayoutV1Params = {
  // total drawable area for payload (normalized to SVG size)
  padLeft: number;   // 0..1
  padRight: number;  // 0..1
  padTop: number;    // 0..1
  padBottom: number; // 0..1

  // vertical spacing between ring bands (normalized)
  bandGap: number;   // 0..1

  // cell styling
  cellGapX: number;  // normalized horizontal gap between cells within a band
  cellGapY: number;  // normalized vertical padding within band (top+bottom)

  // organic shaping (visual only; should not move cell centers)
  bandWobbleAmp: number;   // normalized (0 disables)
  bandWobbleFreq: number;  // cycles across width

  // slight x jitter per cell (visual only; keep 0 for now if you want strict grid)
  cellJitterAmp: number;   // normalized (0 disables)

  // deterministic seed
  seed: number;
};

export const LAYOUT_V1_DEFAULT: LayoutV1Params = {
  padLeft: 0.12,
  padRight: 0.12,
  padTop: 0.16,
  padBottom: 0.16,

  bandGap: 0.012,

  cellGapX: 0.0025,
  cellGapY: 0.12,

  bandWobbleAmp: 0.0,
  bandWobbleFreq: 1.5,

  cellJitterAmp: 0.0,

  seed: 12345,
};
