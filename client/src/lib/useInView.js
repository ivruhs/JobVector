import { useEffect, useRef, useState } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// One observer for every element on the page: each is marked once, the
// first time a fifth of it is on screen, and then forgotten.
let observer = null;
const callbacks = new WeakMap();
function shared() {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        callbacks.get(entry.target)?.();
        observer.unobserve(entry.target);
        callbacks.delete(entry.target);
      }
    },
    { threshold: 0.2 }
  );
  return observer;
}

/**
 * Returns [ref, inView]. With reduced motion or no IntersectionObserver the
 * element counts as in view from the start, so nothing waits to appear.
 */
export function useInView() {
  const ref = useRef(null);
  const [inView, setInView] = useState(() => reduced() || typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const node = ref.current;
    if (inView || !node) return undefined;
    callbacks.set(node, () => setInView(true));
    shared().observe(node);
    return () => {
      shared().unobserve(node);
      callbacks.delete(node);
    };
  }, [inView]);

  return [ref, inView];
}

export const prefersReducedMotion = reduced;
