"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

// Con trỏ mũi tên xanh chạy mượt theo chuột (spring), nghiêng nhẹ theo hướng di chuyển.
// Chỉ bật trên thiết bị có chuột và khi không bật giảm chuyển động.
const NATIVE =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"]';
const CLICKABLE =
  'a[href], button, [role="button"], [role="tab"], [role="menuitem"], [role="option"], summary, label[for], input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], .cursor-pointer';

type Mode = "idle" | "link" | "down" | "hidden";

export default function SmoothCursor() {
  const [mode, setMode] = useState<Mode>("hidden");
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { damping: 40, stiffness: 500, mass: 0.6 });
  const sy = useSpring(y, { damping: 40, stiffness: 500, mass: 0.6 });
  const tilt = useMotionValue(0);
  const rotate = useSpring(tilt, { damping: 20, stiffness: 200 });

  useEffect(() => {
    const ok =
      window.matchMedia("(pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!ok) return;
    document.documentElement.classList.add("hs-smooth-cursor");

    let pressed = false;
    let lastX = 0;
    let idle: ReturnType<typeof setTimeout>;
    const modeFor = (t: EventTarget | null): Mode => {
      if (!(t instanceof Element)) return "idle";
      if (t.closest(NATIVE)) return "hidden";
      if (pressed) return "down";
      return t.closest(CLICKABLE) ? "link" : "idle";
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      tilt.set(Math.max(-18, Math.min(18, (e.clientX - lastX) * 1.2)));
      lastX = e.clientX;
      clearTimeout(idle);
      idle = setTimeout(() => tilt.set(0), 80);
      setMode(modeFor(e.target));
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pressed = true;
      setMode(modeFor(e.target));
    };
    const onUp = (e: PointerEvent) => {
      pressed = false;
      setMode(modeFor(e.target));
    };
    const onLeave = () => setMode("hidden");

    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      clearTimeout(idle);
      document.documentElement.classList.remove("hs-smooth-cursor");
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [x, y, tilt]);

  return (
    <motion.div
      aria-hidden="true"
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        x: sx,
        y: sy,
        rotate,
        transformOrigin: "0 0",
        pointerEvents: "none",
        zIndex: 2147483647,
      }}
      animate={{
        opacity: mode === "hidden" ? 0 : 1,
        scale: mode === "down" ? 0.85 : mode === "link" ? 1.25 : 1,
      }}
      transition={{ duration: 0.15 }}
    >
      <svg width="22" height="22" viewBox="0 0 22 22" style={{ overflow: "visible" }}>
        <path
          d="M0 0 L0 17 L4.5 13 L7.5 20 L10 19 L7 12 L13 12 Z"
          fill="#2563eb"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  );
}
