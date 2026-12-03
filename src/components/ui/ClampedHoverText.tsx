import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const HOVER_MIN_CHARS = 48;

export function ClampedHoverText({
  text,
  lines = 2,
  className,
}: {
  text: string;
  className?: string;
  lines?: 1 | 2 | 3;
}) {
  const textRef = useRef<HTMLSpanElement>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [showHover, setShowHover] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    setIsClamped(el.scrollHeight > el.clientHeight + 1);
  }, [text, lines]);

  const needsTooltip = text.length > HOVER_MIN_CHARS || isClamped;

  const updatePosition = () => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const maxWidth = 320;
    const left = Math.min(
      rect.left,
      Math.max(8, window.innerWidth - maxWidth - 8),
    );
    setPosition({ top: rect.bottom + 6, left });
  };

  return (
    <span
      ref={anchorRef}
      className={cn(
        "inline-flex max-w-full min-w-0",
        needsTooltip && "cursor-default",
      )}
      onMouseEnter={() => {
        if (!needsTooltip) return;
        updatePosition();
        setShowHover(true);
      }}
      onMouseLeave={() => setShowHover(false)}
      onFocus={() => {
        if (!needsTooltip) return;
        updatePosition();
        setShowHover(true);
      }}
      onBlur={() => setShowHover(false)}
      tabIndex={needsTooltip ? 0 : undefined}
      title={needsTooltip ? undefined : text}
    >
      <span
        ref={textRef}
        className={cn(
          "min-w-0 break-words",
          lines === 1 && "line-clamp-1",
          lines === 2 && "line-clamp-2",
          lines === 3 && "line-clamp-3",
          className,
        )}
      >
        {text}
      </span>
      {showHover && needsTooltip
        ? createPortal(
            <div
              role="tooltip"
              className="pointer-events-none fixed z-[10000] max-w-xs rounded-lg border border-slate-700/50 bg-slate-900 px-3 py-2 text-left text-xs font-normal leading-relaxed text-white shadow-xl"
              style={{ top: position.top, left: position.left }}
            >
              {text}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}