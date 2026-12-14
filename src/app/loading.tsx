import { DashboardSkeleton } from "@/components/shared/LoadingSkeletons";

export default function RootLoading() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <DashboardSkeleton />
    </div>
  );
}
