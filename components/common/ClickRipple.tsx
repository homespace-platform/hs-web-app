"use client";

import { useEffect } from "react";

// Vòng tròn xanh nhạt nở ra rồi mờ đi tại điểm click chuột (chỉ trên thiết bị có chuột).
const SKIP = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"]';

export default function ClickRipple() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (e.target instanceof Element && e.target.closest(SKIP)) return;

      const ring = document.createElement("span");
      ring.setAttribute("aria-hidden", "true");
      Object.assign(ring.style, {
        position: "fixed",
        left: `${e.clientX - 18}px`,
        top: `${e.clientY - 18}px`,
        width: "36px",
        height: "36px",
        borderRadius: "9999px",
        border: "2px solid rgba(37, 99, 235, 0.55)",
        background: "rgba(37, 99, 235, 0.12)",
        pointerEvents: "none",
        zIndex: "2147483647",
      });
      document.body.appendChild(ring);
      const anim = ring.animate(
        [
          { transform: "scale(0.3)", opacity: 1 },
          { transform: "scale(1.5)", opacity: 0 },
        ],
        { duration: 450, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
      anim.onfinish = () => ring.remove();
    };
    // capture: vẫn nhận click dù component bên dưới gọi stopPropagation
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);

  return null;
}
