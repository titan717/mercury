import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./lib/hooks";

/**
 * The fixed voxel sky behind the page. Scroll position across the sections
 * marked `data-shot` becomes a float progress that the camera glides along.
 */
export function Scene() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let disposed = false;
    let cleanup = () => {};
    import("./world/World").then(({ World }) => {
      if (disposed) return;
      let world: InstanceType<typeof World>;
      const still = prefersReducedMotion();
      try {
        world = new World(canvas, { reducedMotion: still, mobile: window.innerWidth < 760 });
      } catch {
        document.documentElement.classList.add("no-gl");
        return;
      }
      const sections = () => [...document.querySelectorAll<HTMLElement>("[data-shot]")];
      const measure = () => {
        const list = sections();
        const mid = window.scrollY + window.innerHeight * 0.5;
        let p = 0;
        for (let i = 0; i < list.length; i++) {
          const el = list[i];
          const top = el.offsetTop;
          const center = top + el.offsetHeight * 0.5;
          const next = list[i + 1];
          const nextCenter = next ? next.offsetTop + next.offsetHeight * 0.5 : Infinity;
          if (mid < center) break;
          p = i + (next ? Math.min(1, (mid - center) / (nextCenter - center)) : 0);
        }
        world.setProgress(p);
        if (still) world.renderOnce();
      };
      const onResize = () => {
        world.resize();
        measure();
        if (still) world.renderOnce();
      };
      const onPointer = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        world.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      };
      const onVisible = () => {
        if (still) return;
        if (document.hidden) world.pause();
        else world.play();
      };
      measure();
      if (still) world.renderOnce();
      else world.play();
      requestAnimationFrame(() => setReady(true));
      window.addEventListener("scroll", measure, { passive: true });
      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", onVisible);
      cleanup = () => {
        window.removeEventListener("scroll", measure);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", onVisible);
        world.dispose();
      };
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <canvas ref={ref} className={`sky${ready ? " is-ready" : ""}`} aria-hidden="true" />;
}
