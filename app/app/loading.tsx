import { Chargement, Skeleton } from "@/components/app/skeleton";

export default function ChargementApp() {
  return (
    <Chargement>
      <Skeleton className="h-8 w-52" />
      <Skeleton className="mt-6 h-72" />
      <Skeleton className="mt-6 h-48" />
    </Chargement>
  );
}
