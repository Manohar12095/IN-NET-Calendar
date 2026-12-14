export const SPLINE_VIEWER_SCRIPT_SRC =
  "https://cdn.spline.design/@splinetool/viewer@2.0.53/build/spline-viewer.js";

export const SPLINE_DESKTOP_MIN_WIDTH_PX = 768;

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

export function shouldEnableSpline({
  viewportWidth,
  prefersReducedMotion,
  userReducedMotion,
  saveData = false,
}: SplineEligibilityInput): boolean {
  if (prefersReducedMotion || userReducedMotion || saveData) {
    return false;
  }
  return viewportWidth >= SPLINE_DESKTOP_MIN_WIDTH_PX;
}
