import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScrollRow({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setCanPrev(el.scrollLeft > 4);
      setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const btn =
    "hidden md:flex absolute top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-md hover:bg-accent transition";

  return (
    <div className="relative group/row">
      <div ref={ref} className={cn("flex overflow-x-auto snap-x scrollbar-hide", className)}>
        {children}
      </div>
      {canPrev && (
        <>
          <div className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-background to-transparent" />
          <button type="button" aria-label="Ver anteriores" onClick={() => go(-1)} className={cn(btn, "left-1")}>
            <ChevronLeft className="h-5 w-5" />
          </button>
        </>
      )}
      {canNext && (
        <>
          <div className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent" />
          <button type="button" aria-label="Ver próximos" onClick={() => go(1)} className={cn(btn, "right-1")}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}
    </div>
  );
}
