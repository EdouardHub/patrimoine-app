import { Skeleton } from "@/components/app/skeleton";

export default function ChargementDashboard() {
  return (
    <div className="mx-auto max-w-5xl">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="mt-2 h-4 w-64" />

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>

      <Skeleton className="mt-4 h-20 rounded-xl" />
      <Skeleton className="mt-8 h-56 rounded-xl" />
      <Skeleton className="mt-8 h-64 rounded-xl" />
    </div>
  );
}
