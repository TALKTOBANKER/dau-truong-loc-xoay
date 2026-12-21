/**
 * Stage rotation for landscape play inside portrait-locked webviews.
 *
 * When the user's webview does not rotate with the device, the whole game
 * stage is CSS-rotated 90° (clockwise). DOM hit-testing already accounts for
 * transforms, so buttons keep working; only coordinate math (pointer deltas,
 * NDC conversion, stick placement) must be remapped from viewport space into
 * stage space.
 *
 * rotate(90deg) clockwise mapping (stage point relative to element center):
 *   viewport offset (dvx, dvy) = (-ly, lx)
 * Inverse:
 *   lx = dvy, ly = -dvx
 */

let stageRotated = false;

export function setStageRotated(rotated: boolean): void {
  stageRotated = rotated;
  if (typeof window !== 'undefined') {
    (window as unknown as {__stageRotated?: boolean}).__stageRotated = rotated;
  }
}

export function isStageRotated(): boolean {
  return stageRotated;
}

/** Map a viewport-space pointer delta into stage space. */
export function mapStageDelta(dx: number, dy: number): {dx: number; dy: number} {
  if (!stageRotated) return {dx, dy};
  return {dx: dy, dy: -dx};
}

/**
 * Map a viewport point (clientX/clientY) into element-local stage
 * coordinates (pixels from the element's top-left in stage space), plus the
 * element's stage-space size. Works for both rotated and unrotated stages.
 */
export function mapPointToElementLocal(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): {x: number; y: number; width: number; height: number} {
  if (!stageRotated) {
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
      width: rect.width || 1,
      height: rect.height || 1,
    };
  }
  // Under rotate(90deg) the element's stage width/height are the rect's
  // height/width, and local offsets rotate around the rect center.
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dvx = clientX - cx;
  const dvy = clientY - cy;
  const stageW = rect.height || 1;
  const stageH = rect.width || 1;
  return {
    x: dvy + stageW / 2,
    y: -dvx + stageH / 2,
    width: stageW,
    height: stageH,
  };
}
