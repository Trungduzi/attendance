import { Link } from "react-router-dom";

export function AFaceBrand({
  light = false,
  compact = false,
  tagline = true,
  href = "/login"
}: {
  light?: boolean;
  compact?: boolean;
  tagline?: boolean;
  href?: string;
}) {
  return (
    <Link to={href} aria-label="AFace — Trang chủ" className="inline-flex items-center gap-3 rounded-xl">
      <img src="/aface-mark.svg" alt="" width={44} height={44} className="h-11 w-11 shrink-0" />
      {!compact && (
        <span>
          <span
            className={`font-display block text-[25px] font-extrabold leading-none tracking-[-0.06em] ${light ? "text-white" : "text-foreground"}`}
          >
            AFace<span className="text-gold-400">.</span>
          </span>
          {tagline && (
            <span
              className={`mt-1.5 block text-[10px] font-medium tracking-[0.16em] ${light ? "text-white/55" : "text-muted-foreground"}`}
            >
              SMART ATTENDANCE
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
