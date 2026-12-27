import { Skeleton } from "@/components/ui";

export default function Loading() {
  return <div role="status" aria-label="Loading"><Skeleton className="h-9 w-56" /><Skeleton className="mt-8 h-96" /></div>;
}
