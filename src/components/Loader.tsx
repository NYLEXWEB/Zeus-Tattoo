"use client";

import React, { useEffect, useState, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const getVideoConfig = (mobile: boolean) => ({
  videoSrc: mobile
    ? "/scrolling-video/mobile/hero-mobile-portrait.mp4"
    : "/scrolling-video/desktop/hero-desktop.mp4",
  posterSrc: mobile
    ? "/scrolling-video/mobile/poster-portrait.webp"
    : "/scrolling-video/desktop/poster.webp",
  expectedBytes: mobile ? 6545837 : 13112289,
  timeoutMs: mobile ? 3800 : 4500,
});

export default function Loader() {
  const [displayPercent, setDisplayPercent] = useState(0);
  const [visible, setVisible] = useState(true);
  const [fadeOut, setFadeOut] = useState(false);
  const targetPercentRef = useRef(0);
  const currentPercentRef = useRef(0);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    let isMounted = true;
    let finishing = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const controller = new AbortController();

    const unlockAndRefresh = () => {
      document.body.style.overflow = "";
      window.__lenis?.resize();
      ScrollTrigger.refresh();
    };

    // Ultra-snappy counter synced directly with real load progress (no artificial slowdown)
    let rafId = 0;
    const tickCounter = () => {
      if (!isMounted) return;
      const target = targetPercentRef.current;
      const current = currentPercentRef.current;

      if (current < target) {
        const next = Math.min(target, current + Math.max(2, Math.ceil((target - current) * 0.38)));
        currentPercentRef.current = next;
        setDisplayPercent(next);
      }

      if (currentPercentRef.current >= 100 && target >= 100 && !finishing) {
        finishing = true;
        const t1 = setTimeout(() => {
          if (!isMounted) return;
          setFadeOut(true);
          unlockAndRefresh();
          const t2 = setTimeout(() => {
            if (isMounted) setVisible(false);
          }, 420);
          timers.push(t2);
        }, 80);
        timers.push(t1);
        return;
      }

      rafId = requestAnimationFrame(tickCounter);
    };
    rafId = requestAnimationFrame(tickCounter);

    const isMobileDevice = window.innerWidth <= 768;
    const { videoSrc, posterSrc, expectedBytes, timeoutMs } = getVideoConfig(isMobileDevice);

    // 1. Preload only the essential above-the-fold images (20% of progress)
    const criticalImages = ["/assets/logo.png", posterSrc];
    let imagesLoaded = 0;
    const updateImagesProgress = () => {
      imagesLoaded++;
      const imgP = Math.round((imagesLoaded / criticalImages.length) * 20);
      targetPercentRef.current = Math.max(targetPercentRef.current, imgP);
    };

    criticalImages.forEach((src) => {
      const img = new Image();
      img.src = src;
      if (img.complete) {
        updateImagesProgress();
      } else {
        img.onload = updateImagesProgress;
        img.onerror = updateImagesProgress;
      }
    });

    // 2. Single-source Hero Video Preloader & RAM Blob Caching (20% -> 100%)
    // Finishes immediately on cache hit / fast WiFi; aborts cleanly at timeoutMs on slow networks
    // so the site opens fast and streams via faststart HTTP byte ranges with ZERO double download.
    let settled = false;

    const finalizeVideoState = (url: string, isBlob: boolean) => {
      if (settled) return;
      settled = true;

      if (isBlob) {
        window.__heroVideoBlobUrl = url;
      }

      window.__heroVideoState = {
        status: isBlob ? "ready" : "fallback",
        isMobile: isMobileDevice,
        url,
        isBlob,
      };

      window.dispatchEvent(
        new CustomEvent("zeus:video-ready", {
          detail: window.__heroVideoState,
        })
      );
      targetPercentRef.current = 100;
    };

    window.__heroVideoState = {
      status: "loading",
      isMobile: isMobileDevice,
      url: videoSrc,
      isBlob: false,
    };

    const loadVideoAsset = async () => {
      if (window.__heroVideoBlobUrl) {
        finalizeVideoState(window.__heroVideoBlobUrl, true);
        return;
      }

      try {
        const response = await fetch(videoSrc, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Video fetch HTTP status: ${response.status}`);
        }

        const contentLength = response.headers.get("content-length");
        const total = contentLength ? parseInt(contentLength, 10) : expectedBytes;

        const reader = response.body?.getReader();
        if (!reader) {
          const blob = await response.blob();
          if (settled) return;
          finalizeVideoState(URL.createObjectURL(blob), true);
          return;
        }

        const chunks: BlobPart[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (settled) return;
          if (value) {
            chunks.push(value as Uint8Array<ArrayBuffer>);
            received += value.length;
            const videoPct = 20 + Math.round((received / total) * 78);
            targetPercentRef.current = Math.min(98, Math.max(targetPercentRef.current, videoPct));
          }
        }

        if (settled) return;
        const blob = new Blob(chunks, { type: "video/mp4" });
        finalizeVideoState(URL.createObjectURL(blob), true);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.warn("Hero video prefetch fallback to streaming:", err);
        finalizeVideoState(videoSrc, false);
      }
    };

    loadVideoAsset();

    // 3. Fast safety timeout: never trap visitors on the loading screen on slow networks
    const safetyTimeout = setTimeout(() => {
      if (!settled) {
        controller.abort();
        finalizeVideoState(videoSrc, false);
      }
    }, timeoutMs);
    timers.push(safetyTimeout);

    return () => {
      isMounted = false;
      if (rafId) cancelAnimationFrame(rafId);
      timers.forEach((t) => clearTimeout(t));
      controller.abort();
      document.body.style.overflow = "";
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`loader-wrapper ${fadeOut ? "fade-out" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading Zeus Tattoo"
    >
      <div className="loader-content">
        <div className="loader-logo-container">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/logo.png"
            alt="Zeus Tattoo Logo"
            width={90}
            height={76}
            className="loader-logo"
          />
        </div>
        <p className="loader-brand-title">Zeus Tattoo</p>
        <div className="loader-counter">
          <span className="counter-num">
            {displayPercent.toString().padStart(3, "0")}
          </span>
          <span className="counter-percent">%</span>
        </div>
        <div className="loader-progress-track">
          <div
            style={{ transform: `scaleX(${displayPercent / 100})` }}
            className="loader-progress-bar"
          />
        </div>
        <div className="loader-footer-label">
          Olympian Craftsmanship • Kottayam
        </div>
      </div>

      <style>{`
        .loader-wrapper {
          z-index: 99999;
          opacity: 1;
          visibility: visible;
          background-color: #0d111b;
          justify-content: center;
          align-items: center;
          transition: opacity 0.42s cubic-bezier(0.16, 1, 0.3, 1),
            visibility 0.42s cubic-bezier(0.16, 1, 0.3, 1);
          display: flex;
          position: fixed;
          inset: 0;
          will-change: opacity;
        }
        .loader-wrapper.fade-out {
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
        }
        .loader-content {
          user-select: none;
          flex-direction: column;
          align-items: center;
          display: flex;
        }
        .loader-logo-container {
          justify-content: center;
          align-items: center;
          width: 120px;
          height: 120px;
          margin-bottom: 1.5rem;
          display: flex;
          position: relative;
        }
        .loader-logo {
          object-fit: contain;
          z-index: 2;
          width: 90px;
          height: auto;
          position: relative;
        }
        .loader-brand-title {
          font-family: var(--font-headings);
          letter-spacing: 0.35em;
          text-transform: uppercase;
          color: #ffffff;
          margin-bottom: 2.5rem;
          margin-left: 0.35em;
          font-size: 0.95rem;
          font-weight: 800;
        }
        .loader-counter {
          align-items: flex-end;
          margin-bottom: 1.25rem;
          font-family: monospace;
          display: flex;
        }
        .counter-num {
          color: #ffffff;
          letter-spacing: 0.05em;
          font-size: 3.2rem;
          font-weight: 300;
          line-height: 1;
        }
        .counter-percent {
          color: #ffa852;
          margin-bottom: 0.4rem;
          margin-left: 0.2rem;
          font-size: 1.2rem;
          font-weight: 600;
        }
        .loader-progress-track {
          background: rgba(255, 255, 255, 0.08);
          border-radius: 100px;
          width: 180px;
          height: 2px;
          margin-bottom: 3.5rem;
          overflow: hidden;
        }
        .loader-progress-bar {
          background: #ffa852;
          border-radius: inherit;
          width: 100%;
          height: 100%;
          transform-origin: left center;
          will-change: transform;
          transition: transform 0.1s ease-out;
        }
        .loader-footer-label {
          text-transform: uppercase;
          letter-spacing: 0.3em;
          color: rgba(248, 250, 252, 0.65);
          margin-left: 0.3em;
          font-size: 0.65rem;
          font-weight: 600;
        }
      `}</style>
    </div>
  );
}
