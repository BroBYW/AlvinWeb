/* Where everything on the cover goes. Shared by the stamping (stamp.mjs), the skin
   (textures.py has the same numbers) and the 3D model (scene.js). In pixels of the page. */
export const COVERS = { atlas: [620, 732, 1], 'atlas-mid': [620, 836, 1], 'atlas-tall': [372, 590, 0.68], 'atlas-long': [372, 647, 0.68], 'atlas-slim': [372, 715, 0.68] }
/** the tan back: this wide, then the blue boards begin */
export const BACK = 84
export function plan(W, H, k) {
  const [x0, y0, x1, y1] = [(BACK + 15) * k, 17 * k, W - 17 * k, H - 17 * k]
  const cx = (x0 + x1) / 2
  const R = Math.min((x1 - x0) / 2 - 50 * k, 188 * k)
  const tall = H / k - 732
  const cy = y0 + (56 + tall * 0.2) * k + R + 20 * k
  const foot = y1 - (74 + tall * 0.3) * k
  return { x0, y0, x1, y1, cx, cy, R, tool: { x: R * 0.98, y: R * 0.98, r: 21 * k }, size: 63 * k, title: foot - 34 * k, rule: foot - 9 * k, year: foot + 27 * k }
}
