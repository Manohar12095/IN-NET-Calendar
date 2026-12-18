/**
 * Lightweight WebGL-only viewer build (32% smaller than the combined
 * WebGPU + WebGL bundle) — keeps 3D startup fast and broadly compatible on
 * mobile browsers.
 */
export const SPLINE_VIEWER_SCRIPT_SRC =
  "https://cdn.spline.design/@splinetool/viewer@2.0.53/build/spline-viewer.webgl.js";

export const SPLINE_CDN_ORIGIN = "https://cdn.spline.design";
export const SPLINE_SCENE_ORIGIN = "https://prod.spline.design";
export const SPLINE_PRECONNECT_ORIGINS = [
  SPLINE_CDN_ORIGIN,
  SPLINE_SCENE_ORIGIN,
] as const;

export const SPLINE_MOBILE_BREAKPOINT_PX = 768;
export const SPLINE_MOBILE_MAX_PIXEL_RATIO = 1.5;
export const SPLINE_DESKTOP_MAX_PIXEL_RATIO = 2;

/**
 * Brand 3D assets from Part 0.1.
 * Iframe fallback references (do not render as raw iframes):
 * - Login: https://my.spline.design/creditdebitcard3ddesignwithanimationforweb-FtcmJYjNCzslgGJ3nnqBGzjR/
 * - Robot: https://my.spline.design/genkubgreetingrobot-EZJjUufw78poGQbf3NquKiUT/
 */
export const SPLINE_SCENES = {
  loginBackground:
    "https://prod.spline.design/vW6HMk6aCDcbffeC/scene.splinecode",
  dashboardRobot:
    "https://prod.spline.design/UBdbp2TcxT13JhTe/scene.splinecode",
} as const;

export interface SplineEligibilityInput {
  viewportWidth: number;
  prefersReducedMotion: boolean;
  userReducedMotion: boolean;
  saveData?: boolean;
}

/**
 * 3D runs on desktop and mobile now. Only explicit user/device preferences
 * (reduced motion or Data Saver) opt out of loading the scene.
 */
export function shouldEnableSpline({
  viewportWidth,
  prefersReducedMotion,
  userReducedMotion,
  saveData = false,
}: SplineEligibilityInput): boolean {
  if (prefersReducedMotion || userReducedMotion || saveData) {
    return false;
  }
  return viewportWidth > 0;
}

export interface SplineRenderScaleInput {
  viewportWidth: number;
  devicePixelRatio: number;
}

/**
 * Caps the render resolution so high-DPI phones don't rasterize 3x full-screen
 * WebGL frames. The scene is laid out at `scale` and visually scaled back up
 * with a CSS transform, which lowers the canvas backing resolution while
 * keeping the exact same framing and interaction geometry.
 */
export function getSplineRenderScale({
  viewportWidth,
  devicePixelRatio,
}: SplineRenderScaleInput): number {
  const maxPixelRatio =
    viewportWidth < SPLINE_MOBILE_BREAKPOINT_PX
      ? SPLINE_MOBILE_MAX_PIXEL_RATIO
      : SPLINE_DESKTOP_MAX_PIXEL_RATIO;
  if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= maxPixelRatio) {
    return 1;
  }
  return Math.max(0.35, Math.min(1, maxPixelRatio / devicePixelRatio));
}
