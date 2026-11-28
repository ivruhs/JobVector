import { useEffect, useState } from "react";
import { prefersReducedMotion, useInView } from "../lib/useInView";

const DURATION = 900;

/**
 * A figure printed in two drums: the number in blue, a pink disc multiplied
 * across part of it, so purple prints only where the two inks cross. When it
 * first scrolls into view the number counts up and the disc drops into place.
 */
export function Overprint({ value, size = "large" }) {
  const [ref, inView] = useInView();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!inView || prefersReducedMotion()) return undefined;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / DURATION);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value]);

  return (
    <span ref={ref} className={`overprint overprint--${size}${inView ? " is-in" : ""}`}>
      <span className="overprint__disc" aria-hidden="true" />
      {/* The settled value is what assistive tech reads; the count is visual only. */}
      <span className="overprint__value num" aria-hidden="true">
        {shown}
      </span>
      <span className="visually-hidden">{value}</span>
    </span>
  );
}
