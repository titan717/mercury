import { useCallback, useEffect, useState } from "react";
import { Agents } from "./components/Agents";
import { Boot, Cursor, Keys, Nav, Rail } from "./components/Chrome";
import { Hero } from "./components/Hero";
import { Index } from "./components/Index";
import { Faq, Footer, Open, Plug, Spec, Ticker } from "./components/Rest";
import { Seal } from "./components/Seal";
import { Statement } from "./components/Statement";
import { store } from "./lib/hooks";
import { ScrollTrigger, useSmoothScroll } from "./lib/scroll";

/** One observer drives every .rv / .split reveal on the page. */
function useReveals() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -10% 0px" },
    );
    const scan = () => document.querySelectorAll(".rv:not(.is-in), .split:not(.is-in)").forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
}

export function App() {
  const [booted, setBooted] = useState(() => store.get("session", "mercury.booted") === "1");
  const [phosphor, setPhosphor] = useState(() => store.get("local", "mercury.phosphor") || "ember");
  useEffect(() => store.set("local", "mercury.phosphor", phosphor), [phosphor]);
  const done = useCallback(() => {
    store.set("session", "mercury.booted", "1");
    setBooted(true);
  }, []);
  useSmoothScroll();
  useReveals();
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 800);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      {!booted && <Boot onDone={done} />}
      <a className="skip" href="#main">Skip to content</a>
      <Nav />
      <Rail />
      <Cursor />
      <Keys />
      <main id="main">
        <Hero phosphor={phosphor} setPhosphor={setPhosphor} ready={booted} />
        <Ticker />
        <Seal />
        <Index />
        <Statement />
        <Agents />
        <Plug />
        <Spec />
        <Faq />
        <Open />
      </main>
      <Footer />
      <div className="grain" aria-hidden="true" />
    </>
  );
}
