import { Skeleton } from "@/components/ui";

export default function Loading() {
  return <div role="status" aria-label="Loading" className="grid gap-4"><Skeleton className="h-8 w-48" />{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>;
}
