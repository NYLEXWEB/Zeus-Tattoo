"use client";

import React, { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export interface HeroVideoState {
  status: "loading" | "ready" | "fallback";
  isMobile: boolean;
  url?: string;
  isBlob?: boolean;
}

declare global {
  interface Window {
    __lenis?: Lenis;
    __heroVideoBlobUrl?: string;
    __heroVideoState?: HeroVideoState;
  }
}

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
  // Prevent mobile browser URL bar show/hide from recalculating ScrollTrigger mid-scroll
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export default function SmoothScroll({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    // Ultra-smooth, lag-free luxury studio Lenis instance
    const lenis = new Lenis({
      duration: 1.0,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
      syncTouch: false, // Native 120Hz momentum scrolling on mobile with zero touch latency
      touchMultiplier: 1.0,
      autoRaf: false, // Unified with GSAP ticker loop
    });

    window.__lenis = lenis;

    // Single synchronized ScrollTrigger update from Lenis (no duplicate scroll listener)
    lenis.on("scroll", ScrollTrigger.update);

    // High precision unified ticker loop
    const updateTicker = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    // Keep Lenis & GSAP frame timing strictly synchronized without frame-jump clamping
    gsap.ticker.lagSmoothing(0);

    // Refresh only on meaningful resize (ignore mobile address-bar vertical jitter)
    let lastWidth = window.innerWidth;
    let resizeTimer: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const currentWidth = window.innerWidth;
        const isTouchMobile = currentWidth <= 768;
        if (!isTouchMobile || currentWidth !== lastWidth) {
          lastWidth = currentWidth;
          lenis.resize();
          ScrollTrigger.refresh();
        }
      }, 150);
    };

    window.addEventListener("resize", handleResize, { passive: true });

    // Ultra smooth anchor navigation with header offset (75px)
    const handleHashClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (href && href.startsWith("#") && href.length > 1) {
        const el = document.querySelector(href);
        if (el) {
          e.preventDefault();
          lenis.scrollTo(el as HTMLElement, {
            offset: -75,
            duration: 1.0,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          });
        }
      }
    };

    document.addEventListener("click", handleHashClick);

    return () => {
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("click", handleHashClick);
      gsap.ticker.remove(updateTicker);
      lenis.destroy();
      window.__lenis = undefined;
    };
  }, []);

  return children ? <>{children}</> : null;
}
