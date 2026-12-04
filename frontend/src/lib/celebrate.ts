const COLORS = ["#7041A6", "#E7BD72", "#36A77A", "#E9A23B", "#E9DDF8", "#FF9EC4"];

/** Confetti burst for successes. Skipped when the user prefers reduced motion. */
export function celebrate(count = 70) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(box);
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    const w = 6 + Math.random() * 8;
    const dx = (Math.random() - 0.5) * 50;
    const dur = 1.6 + Math.random() * 1.4;
    piece.style.cssText = [
      "position:absolute", "top:-20px", `left:${Math.random() * 100}vw`,
      `width:${w}px`, `height:${w * 0.45}px`, `background:${COLORS[i % COLORS.length]}`,
      "border-radius:2px", `--dx:${dx}vw`,
      `animation:wb-fall ${dur}s cubic-bezier(.2,.6,.4,1) forwards`,
    ].join(";");
    box.appendChild(piece);
  }
  setTimeout(() => box.remove(), 3400);
}
