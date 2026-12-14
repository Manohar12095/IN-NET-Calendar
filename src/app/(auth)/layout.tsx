import { SplineScene } from "@/components/brand/SplineScene";
import { SPLINE_SCENES } from "@/lib/brand/spline-scenes";
import { CalendarClock } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-10">
      <SplineScene
        sceneUrl={SPLINE_SCENES.loginBackground}
        eventsTarget="global"
        interactive={true}
        ariaLabel="IN NET Calendar 3D background"
      />

      {/* Light edge vignette so the 3D scene remains sharp while framing the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(9,9,11,0.18)_100%)] dark:bg-[radial-gradient(circle_at_center,transparent_25%,rgba(9,9,11,0.45)_100%)]"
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
