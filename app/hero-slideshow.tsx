"use client";

import { useEffect, useRef, useState } from "react";
import { clubPhotos } from "./club-photos";

const slides = [
  "/images/club-3.jpg",
  "/images/gallery/champions.webp",
  "/images/gallery/ground-opening.webp",
  "/images/gallery/seniors.jpg",
  ...clubPhotos.map((photo) => photo.src),
];

export function HeroSlideshow() {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const next = useRef(1);

  useEffect(() => {
    if (pending !== null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const index = next.current;
      next.current = (index + 1) % slides.length;
      if (index !== active) setPending(index);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [active, pending]);

  // Keep the visible photo until the next one has loaded. Only the first photo
  // is requested on initial render, rather than downloading the whole gallery.
  const visible = [...new Set([previous, active, pending].filter((index): index is number => index !== null))];

  return <div className="hero-slideshow" aria-label="ECC club photos">
    {visible.map((index) => <img
      key={slides[index]}
      src={slides[index]}
      alt=""
      decoding="async"
      fetchPriority={index === 0 && active === 0 ? "high" : "auto"}
      className={index === active || index === previous ? "active" : ""}
      onLoad={() => {
        if (index !== pending) return;
        setPrevious(active);
        setActive(index);
        setPending(null);
      }}
      onError={() => { if (index === pending) setPending(null); }}
    />)}
  </div>;
}
