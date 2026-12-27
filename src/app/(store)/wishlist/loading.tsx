import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="wrap py-12" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-64" />
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => <div key={i}><Skeleton className="aspect-4/5" /><Skeleton className="mt-3 h-4 w-3/4" /><Skeleton className="mt-2 h-4 w-1/4" /></div>)}
      </div>
    </div>
  );
}
