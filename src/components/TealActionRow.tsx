import { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

interface TealActionRowProps {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  valueLabel?: string;
  onClick?: () => void;
  showChevron?: boolean;
  rightSlot?: ReactNode;
  active?: boolean;
  muted?: boolean;
}

/**
 * Signature rounded deep-teal action row inspired by the Olax mobile router app.
 */
export function TealActionRow({
  title,
  subtitle,
  icon,
  valueLabel,
  onClick,
  showChevron = false,
  rightSlot,
  active = false,
  muted = false,
}: TealActionRowProps) {
  const Container = onClick ? 'button' : 'div';

  return (
    <Container
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={`olax-teal-card group flex min-h-[74px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-white transition-transform duration-200 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:scale-[1.01] hover:rotate-[0.35deg] active:scale-[0.98]' : ''
      } ${active ? 'ring-2 ring-white/70 ring-offset-2 ring-offset-[#f4f3ff] dark:ring-offset-[#070914]' : ''} ${
        muted ? 'opacity-80' : ''
      }`}
    >
      {/* Left: Value chip or chevron + label */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {valueLabel && (
          <span className="max-w-[140px] shrink-0 truncate rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-800 shadow-xs sm:text-sm">
            {valueLabel}
          </span>
        )}
        {!valueLabel && showChevron && (
          <ChevronRight className="h-5 w-5 shrink-0 text-white/90 transition-transform group-hover:translate-x-1" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-snug text-white sm:text-base">
            {title}
          </p>
          {subtitle && (
            <p className="truncate text-xs text-white/80">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Right: Optional custom slot + rounded glowing animated icon badge */}
      <div className="flex shrink-0 items-center gap-2.5">
        {rightSlot}
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black/20 text-white ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105 group-hover:rotate-3">
          <span className="olax-anim-pop-tilt flex items-center justify-center">{icon}</span>
        </div>
      </div>
    </Container>
  );
}
