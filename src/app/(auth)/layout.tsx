import { SplineScene } from "@/components/brand/SplineScene";
import {
  SPLINE_SCENES,
  SPLINE_VIEWER_SCRIPT_SRC,
} from "@/lib/brand/spline-scenes";
import { CalendarClock } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden overflow-y-auto bg-background px-4 py-10">
      <link
        rel="modulepreload"
        href={SPLINE_VIEWER_SCRIPT_SRC}
        crossOrigin="anonymous"
        fetchPriority="low"
      />
      <link
        rel="preload"
        as="fetch"
        href={SPLINE_SCENES.loginBackground}
        crossOrigin="anonymous"
        fetchPriority="low"
      />
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
        <SplineScene
          sceneUrl={SPLINE_SCENES.loginBackground}
          eventsTarget="local"
          interactive={false}
          showBrandOverlay={true}
          ariaLabel="IN NET Calendar 3D background"
        />
      </div>

      {/* Transparent fixed shield above 3D scene so pointer drag/wheel/zoom never moves or resizes the 3D scene */}
      <div
        aria-hidden="true"
        className="pointer-events-auto fixed inset-0 z-[1] select-none bg-[radial-gradient(circle_at_center,transparent_30%,rgba(9,9,11,0.18)_100%)] dark:bg-[radial-gradient(circle_at_center,transparent_25%,rgba(9,9,11,0.45)_100%)]"
      />

      <div className="pointer-events-none relative z-10 w-full max-w-md space-y-5">
        <div className="pointer-events-auto flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
            <CalendarClock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            IN NET Calendar
          </h1>
          <p className="text-xs font-medium tracking-wide text-muted-foreground">
            powered by IN NET CREATIONS
          </p>
        </div>

        {children}
      </div>
    </div>
  );
}
