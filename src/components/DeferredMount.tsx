"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function DeferredMount({
  children,
  placeholderHeight = 180,
  rootMargin = "240px",
}: {
  children: ReactNode;
  placeholderHeight?: number;
  rootMargin?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldMount, setShouldMount] = useState(false);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    if (!("IntersectionObserver" in window)) {
      setShouldMount(true);
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setShouldMount(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={containerRef}>
      {shouldMount
        ? children
        : <div aria-hidden="true" className="animate-pulse rounded-2xl" style={{ minHeight: placeholderHeight, background: "var(--surface-soft)" }}/>}
    </div>
  );
}
