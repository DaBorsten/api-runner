import {
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/** Button group with a pill that slides to the active option; the pill can be dragged. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = "",
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(
    null,
  );
  const activeIndex = options.findIndex((o) => o.value === value);
  const shownIndex = dragIndex ?? activeIndex;

  useLayoutEffect(() => {
    const measure = () => {
      const btn = btnRefs.current[shownIndex];
      const next = btn ? { left: btn.offsetLeft, width: btn.offsetWidth } : null;
      setPill((prev) =>
        prev?.left === next?.left && prev?.width === next?.width ? prev : next,
      );
    };
    measure();
    // Widths change when the web font loads or the language switches.
    const ro = new ResizeObserver(measure);
    for (const btn of btnRefs.current) if (btn) ro.observe(btn);
    return () => ro.disconnect();
  }, [shownIndex, options.length]);

  // Nearest enabled button under the pointer's x position.
  function indexAt(x: number): number | null {
    let best: number | null = null;
    let bestDist = Infinity;
    btnRefs.current.forEach((btn, i) => {
      if (!btn || options[i]?.disabled) return;
      const r = btn.getBoundingClientRect();
      const dist = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    return best;
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const i = indexAt(e.clientX);
    if (i === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragIndex(i);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragIndex === null) return;
    setDragIndex(indexAt(e.clientX) ?? dragIndex);
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragIndex === null) return;
    const i = indexAt(e.clientX) ?? dragIndex;
    setDragIndex(null);
    if (options[i].value !== value) onChange(options[i].value);
  }

  return (
    <div
      className={`seg${dragIndex !== null ? " seg--dragging" : ""} ${className}`}
      role="group"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDragIndex(null)}
    >
      {pill && (
        <span
          className="seg-pill"
          style={{ left: pill.left, width: pill.width }}
        />
      )}
      {options.map((opt, i) => (
        <button
          key={opt.value}
          ref={(el) => {
            btnRefs.current[i] = el;
          }}
          type="button"
          aria-pressed={i === activeIndex}
          disabled={opt.disabled}
          className={`seg-btn${i === shownIndex ? " seg-btn--active" : ""}`}
          // Pointer input is handled on the group; this covers the keyboard.
          onClick={(e) => {
            if (e.detail === 0 && opt.value !== value) onChange(opt.value);
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
