import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

const COLORS = ["#111827", "#7c3aed", "#0ea5e9", "#ef4444", "#10b981", "#f59e0b"];
const WIDTHS = [4, 9, 16];

function paintStroke(ctx, stroke, width, height) {
  const points = stroke?.p || [];
  if (!points.length) return;
  const scale = Math.min(width, height) / 520;
  ctx.strokeStyle = stroke.c || "#111827";
  ctx.lineWidth = Math.max(1.2, (stroke.w || 6) * scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(points[0][0] * width, points[0][1] * height);
  for (let index = 1; index < points.length; index += 1) {
    ctx.lineTo(points[index][0] * width, points[index][1] * height);
  }
  if (points.length === 1) ctx.lineTo(points[0][0] * width + 0.3, points[0][1] * height + 0.3);
  ctx.stroke();
}

/**
 * لوحة الرسم: تعمل باللمس والفأرة، تُخزّن الخطوط بإحداثيات نسبية (0..1)
 * فتظهر بنفس الشكل على كل الشاشات. الرسّام فقط يرسم، والباقي يشاهد.
 */
export default function DrawBoard({ strokes = [], canDraw = false, onCommit, className }) {
  const canvasRef = useRef(null);
  const localRef = useRef(strokes);
  const liveRef = useRef(null);
  const lastCommit = useRef(0);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(WIDTHS[1]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(rect.width * dpr);
    const pixelHeight = Math.round(rect.height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const all = liveRef.current ? [...localRef.current, liveRef.current] : localRef.current;
    all.forEach((stroke) => paintStroke(ctx, stroke, rect.width, rect.height));
  }, []);

  // تحديث الرسم القادم من الخادم للاعبين المشاهدين فقط.
  useEffect(() => {
    if (liveRef.current) return;
    localRef.current = Array.isArray(strokes) ? strokes : [];
    redraw();
  }, [strokes, redraw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => redraw());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [redraw]);

  function point(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    ];
  }

  function handleDown(event) {
    if (!canDraw) return;
    event.preventDefault();
    try {
      canvasRef.current.setPointerCapture?.(event.pointerId);
    } catch {
      // بعض المتصفحات ترفض الالتقاط لأحداث لمس غير مسجّلة؛ الرسم يكمل عادي.
    }
    liveRef.current = { c: color, w: width, p: [point(event)] };
    redraw();
  }

  function handleMove(event) {
    if (!canDraw || !liveRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const next = point(event);
    const stroke = liveRef.current;
    const previous = stroke.p[stroke.p.length - 1];
    stroke.p.push(next);

    // رسم المقطع الجديد فقط، فتبقى الحركة سلسة مع أي عدد من الخطوط.
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.min(rect.width, rect.height) / 520;
    ctx.strokeStyle = stroke.c;
    ctx.lineWidth = Math.max(1.2, stroke.w * scale);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(previous[0] * rect.width, previous[1] * rect.height);
    ctx.lineTo(next[0] * rect.width, next[1] * rect.height);
    ctx.stroke();

    const now = Date.now();
    if (now - lastCommit.current > 900) {
      lastCommit.current = now;
      onCommit?.([...localRef.current, stroke]);
    }
  }

  function handleUp() {
    if (!liveRef.current) return;
    localRef.current = [...localRef.current, liveRef.current];
    liveRef.current = null;
    lastCommit.current = Date.now();
    redraw();
    onCommit?.(localRef.current);
  }

  function undo() {
    localRef.current = localRef.current.slice(0, -1);
    redraw();
    onCommit?.(localRef.current);
  }

  function clear() {
    localRef.current = [];
    redraw();
    onCommit?.([]);
  }

  return (
    <div className={cn("relative overflow-hidden rounded-3xl border border-white/10 bg-[#f8f7fc]", className)}>
      <canvas
        ref={canvasRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onPointerLeave={handleUp}
        className="block aspect-[4/3] w-full touch-none"
      />

      {canDraw && (
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-1.5 border-t border-black/5 bg-white/85 px-2 py-1.5 backdrop-blur">
          {COLORS.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`لون ${item}`}
              onClick={() => setColor(item)}
              className={cn(
                "h-6 w-6 rounded-full ring-2 transition-transform",
                color === item ? "scale-110 ring-black/40" : "ring-transparent",
              )}
              style={{ backgroundColor: item }}
            />
          ))}
          <span className="mx-1 h-5 w-px bg-black/10" />
          {WIDTHS.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`سُمك ${item}`}
              onClick={() => setWidth(item)}
              className={cn(
                "grid h-7 w-7 place-items-center rounded-lg",
                width === item ? "bg-black/10" : "hover:bg-black/5",
              )}
            >
              <span className="rounded-full bg-slate-800" style={{ width: item, height: item }} />
            </button>
          ))}
          <span className="ms-auto flex items-center gap-1">
            <button
              type="button"
              onClick={undo}
              aria-label="تراجع"
              className="grid h-7 w-7 place-items-center rounded-lg text-slate-600 hover:bg-black/5"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={clear}
              aria-label="مسح اللوحة"
              className="grid h-7 w-7 place-items-center rounded-lg text-slate-600 hover:bg-black/5"
            >
              <Eraser className="h-4 w-4" />
            </button>
          </span>
        </div>
      )}
    </div>
  );
}