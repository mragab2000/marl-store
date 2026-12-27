"use client";
import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { toast } from "@/components/ui/toast";

export function UploadButton({ onUploaded, multiple, label = "Upload images" }: { onUploaded: (url: string) => void; multiple?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(0);
  async function upload(files: FileList | null) {
    const list = [...(files ?? [])];
    setLeft(list.length);
    for (const file of list) {
      try {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/admin/uploads", { method: "POST", body });
        const result = (await response.json()) as { url?: string; error?: string };
        if (result.url) onUploaded(result.url);
        else toast(result.error ?? "The upload failed.", "bad");
      } catch { toast(`${file.name} didn’t upload. Check your connection.`, "bad"); }
      setLeft((n) => n - 1);
    }
    if (input.current) input.current.value = "";
  }
  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => void upload(e.target.files)} />
      <Button variant="secondary" size="sm" disabled={left > 0} onClick={() => input.current?.click()}><ImagePlus size={17} aria-hidden />{left > 0 ? `Uploading, ${left} left…` : label}</Button>
    </>
  );
}
