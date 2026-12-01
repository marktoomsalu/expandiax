import { cn } from "@/lib/utils";

/**
 * A titanium iPhone drawn in CSS: frame, side buttons, Dynamic Island and a
 * glass sheen. Nothing to download; the screen is whatever is passed in.
 */
export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative aspect-[9/19.5]", className)}>
      {/* Side buttons */}
      <span aria-hidden className="absolute -left-[3px] top-[17%] h-[4%] w-[3px] rounded-l bg-gradient-to-b from-[#5b5a60] to-[#2a292e]" />
      <span aria-hidden className="absolute -left-[3px] top-[24%] h-[8%] w-[3px] rounded-l bg-gradient-to-b from-[#5b5a60] to-[#2a292e]" />
      <span aria-hidden className="absolute -left-[3px] top-[34%] h-[8%] w-[3px] rounded-l bg-gradient-to-b from-[#5b5a60] to-[#2a292e]" />
      <span aria-hidden className="absolute -right-[3px] top-[27%] h-[12%] w-[3px] rounded-r bg-gradient-to-b from-[#5b5a60] to-[#2a292e]" />
      {/* Titanium band */}
      <div className="absolute inset-0 rounded-[15.5%/7.2%] bg-[linear-gradient(145deg,#8e8c93_0%,#3b3a3f_18%,#1d1c20_50%,#4a494f_82%,#9a989f_100%)] p-[1.2%] shadow-[0_60px_120px_-30px_rgba(0,0,0,0.75),0_30px_60px_-30px_rgba(250,81,162,0.35)]">
        {/* Black bezel */}
        <div className="h-full w-full rounded-[14.6%/6.8%] bg-black p-[3.2%]">
          <div className="relative h-full w-full overflow-hidden rounded-[12.4%/5.8%] bg-[#160620]">
            {children}
            {/* Dynamic Island */}
            <div aria-hidden className="absolute left-1/2 top-[1.6%] z-30 h-[3.7%] w-[31%] -translate-x-1/2 rounded-full bg-black" />
            {/* Glass */}
            <div aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-[linear-gradient(115deg,rgba(255,255,255,0.10)_0%,rgba(255,255,255,0.02)_28%,transparent_45%)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
