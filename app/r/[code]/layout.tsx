import { Suspense } from "react";

export default function RoomLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-center text-ink-soft">Opening the room…</p>}>{children}</Suspense>
  );
}
