"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface HeroProps {
  onOpenBooking?: () => void;
}

interface SingleWordSlide {
  eyebrow: string;
  word: string;
  buttonLabel: string;
  buttonTarget: string;
  isBooking?: boolean;
}

const HERO_SLIDES: SingleWordSlide[] = [
  {
    eyebrow: "BESPOKE TATTOO ARTISTRY",
    word: "ZEUS",
    buttonLabel: "Book Consultation",
    buttonTarget: "#booking",
    isBooking: true,
  },
  {
    eyebrow: "SURGICAL GRADE SANCTUARY",
    word: "PRECISION",
    buttonLabel: "Explore Artists",
    buttonTarget: "#artists",
  },
  {
    eyebrow: "PERMANENT MASTERPIECE",
    word: "IMMORTAL",
    buttonLabel: "Claim Your Session",
    buttonTarget: "#booking",
    isBooking: true,
  },
];

// Video files are 30fps All-Intra H.264 (every frame is a keyframe, 270 frames / 9s)
const VIDEO_FPS = 30;
const VIDEO_FINISH_PROGRESS = 0.88;

const getVideoUrls = (mobile: boolean) => ({
  src: mobile
    ? "/scrolling-video/mobile/hero-mobile-portrait.mp4"
    : "/scrolling-video/desktop/hero-desktop.mp4",
  poster: mobile
    ? "/scrolling-video/mobile/poster-portrait.webp"
    : "/scrolling-video/desktop/poster.webp",
});

export default function Hero({ onOpenBooking }: HeroProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Always start SSR-consistent to avoid React hydration mismatch & premature desktop download on mobile
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [posterUrl, setPosterUrl] = useState<string>("/scrolling-video/desktop/poster.webp");
  const [videoLoaded, setVideoLoaded] = useState<boolean>(false);

  // Animation state refs (zero React re-renders during scroll)
  const isMobileRef = useRef<boolean>(false);
  const targetProgressRef = useRef<number>(0);
  const smoothProgressRef = useRef<number>(0);
  const isSeekingRef = useRef<boolean>(false);
  const pendingTimeRef = useRef<number | null>(null);
  const lastRequestedFrameRef = useRef<number>(-1);
  const rafIdRef = useRef<number | null>(null);
  const activeInViewRef = useRef<boolean>(true);
  const hasAssignedSrcRef = useRef<boolean>(false);
  const hasPrimedFrameRef = useRef<boolean>(false);
  const seekWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cached DOM element refs for direct compositor updates
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scrollIndicatorRef = useRef<HTMLDivElement>(null);
  const curtainLeftRef = useRef<HTMLDivElement>(null);
  const curtainRightRef = useRef<HTMLDivElement>(null);

  // Cached last-written states to skip redundant style writes
  const lastSlideHiddenRef = useRef<boolean[]>([false, true, true]);
  const lastCurtainHiddenRef = useRef<boolean>(false);
  const lastPillHiddenRef = useRef<boolean>(false);

  // Core video seeker: exact frame-aware seeking with zero duplicate decoder work
  const performSeekRef = useRef<(targetTime: number, force?: boolean) => void>(() => {});
  const wakeLoopRef = useRef<() => void>(() => {});

  const handleScrollTo = useCallback(
    (e: React.MouseEvent, targetId: string, isBooking?: boolean) => {
      e.preventDefault();
      if (isBooking && onOpenBooking) {
        onOpenBooking();
        return;
      }
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      if (window.__lenis) {
        window.__lenis.scrollTo(targetEl as HTMLElement, {
          offset: -80,
          duration: 1.0,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        });
      } else {
        const top = targetEl.getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({ top, behavior: "smooth" });
      }
    },
    [onOpenBooking]
  );

  // 1. Detect device & attach single video source from Loader (ZERO double download, ZERO mid-scroll swap)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const mobile = window.innerWidth <= 768;
    isMobileRef.current = mobile;
    setIsMobile(mobile);
    setPosterUrl(getVideoUrls(mobile).poster);

    const assignSourceOnce = (url: string) => {
      if (hasAssignedSrcRef.current || !url) return;
      hasAssignedSrcRef.current = true;
      hasPrimedFrameRef.current = false;
      lastRequestedFrameRef.current = -1;
      video.src = url;
      video.load();
    };

    const handleVideoReadyEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.url) {
        assignSourceOnce(detail.url);
      }
    };

    window.addEventListener("zeus:video-ready", handleVideoReadyEvent);

    // Check if Loader already finished or cached blob before Hero mounted
    const state = window.__heroVideoState;
    if (window.__heroVideoBlobUrl) {
      assignSourceOnce(window.__heroVideoBlobUrl);
    } else if (state && (state.status === "ready" || state.status === "fallback") && state.url) {
      assignSourceOnce(state.url);
    }

    // Fallback in case Loader isn't mounted on a page
    const fallbackTimer = setTimeout(() => {
      if (!hasAssignedSrcRef.current && !window.__heroVideoState) {
        assignSourceOnce(getVideoUrls(mobile).src);
      }
    }, 300);

    // Update layout mode on breakpoint cross (do not hot-swap an already loaded RAM blob)
    const handleResize = () => {
      const nextMobile = window.innerWidth <= 768;
      if (nextMobile !== isMobileRef.current) {
        isMobileRef.current = nextMobile;
        setIsMobile(nextMobile);
        setPosterUrl(getVideoUrls(nextMobile).poster);
        ScrollTrigger.refresh();
      }
    };
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      clearTimeout(fallbackTimer);
      window.removeEventListener("zeus:video-ready", handleVideoReadyEvent);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // 2. Single persistent ScrollTrigger + Demand-Driven 60-120fps Animation Loop + Video Decoder Sync
  useEffect(() => {
    const track = trackRef.current;
    const video = videoRef.current;
    if (!track || !video) return;

    const getDuration = () =>
      video.duration && Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : 9.0;

    const performSeek = (targetTime: number, force = false) => {
      if (!video || !hasAssignedSrcRef.current) return;

      const duration = getDuration();
      const clampedTime = Math.max(0.001, Math.min(duration - 0.034, targetTime));

      if (video.readyState < 1) {
        pendingTimeRef.current = clampedTime;
        return;
      }

      const targetFrame = Math.round(clampedTime * VIDEO_FPS);
      const isEdge = clampedTime <= 0.02 || clampedTime >= duration - 0.04;

      // Skip redundant seeks targeting the exact same 30fps frame
      if (!force && !isEdge && targetFrame === lastRequestedFrameRef.current) {
        return;
      }

      const diff = Math.abs(video.currentTime - clampedTime);
      if (!force && diff < (isMobileRef.current ? 0.024 : 0.016)) {
        return;
      }

      if (isSeekingRef.current) {
        pendingTimeRef.current = clampedTime;
        return;
      }

      isSeekingRef.current = true;
      lastRequestedFrameRef.current = targetFrame;

      if (seekWatchdogRef.current) clearTimeout(seekWatchdogRef.current);
      // Failsafe: never allow seeking flag to stay stuck if a browser drops a seeked event
      seekWatchdogRef.current = setTimeout(() => {
        isSeekingRef.current = false;
        if (pendingTimeRef.current !== null) {
          const next = pendingTimeRef.current;
          pendingTimeRef.current = null;
          performSeek(next, true);
        }
      }, 180);

      try {
        // Direct currentTime on All-Intra H.264 is exact and glitch-free across Chrome, Safari, Edge & Firefox
        video.currentTime = clampedTime;
      } catch {
        if (seekWatchdogRef.current) clearTimeout(seekWatchdogRef.current);
        isSeekingRef.current = false;
      }
    };

    performSeekRef.current = performSeek;

    const handleSeeked = () => {
      if (seekWatchdogRef.current) clearTimeout(seekWatchdogRef.current);
      isSeekingRef.current = false;
      if (pendingTimeRef.current !== null) {
        const nextTime = pendingTimeRef.current;
        pendingTimeRef.current = null;
        performSeek(nextTime);
      }
    };

    // Prime frame ONCE on loadeddata (NEVER on canplay, which fires on every seek!)
    const handleLoadedData = () => {
      setVideoLoaded(true);
      if (!hasPrimedFrameRef.current) {
        hasPrimedFrameRef.current = true;
        const duration = getDuration();
        const videoProgress = Math.min(1, smoothProgressRef.current / VIDEO_FINISH_PROGRESS);
        const initialTime =
          pendingTimeRef.current !== null
            ? pendingTimeRef.current
            : Math.max(0.001, Math.min(duration - 0.034, videoProgress * duration));
        pendingTimeRef.current = null;
        performSeek(initialTime, true);
      }
    };

    video.addEventListener("seeked", handleSeeked);
    video.addEventListener("loadeddata", handleLoadedData);

    // Apply all hero visuals for a given normalized progress [0..1]
    const applyVisuals = (smooth: number, forceSeek = false) => {
      // 1. Video scrub (completes 100% of video by progress = 0.88, holds last frame to 1.00)
      const duration = getDuration();
      const videoProgress = Math.min(1.0, Math.max(0, smooth / VIDEO_FINISH_PROGRESS));
      const targetTime = Math.max(0.001, Math.min(duration - 0.034, videoProgress * duration));
      performSeek(targetTime, forceSeek);

      // 2. Single-Word Slide Transitions
      for (let idx = 0; idx < HERO_SLIDES.length; idx++) {
        const el = slideRefs.current[idx];
        if (!el) continue;

        const m = computeSlideMetrics(smooth, idx);

        if (m.opacity <= 0.001) {
          if (!lastSlideHiddenRef.current[idx]) {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            el.style.visibility = "hidden";
            lastSlideHiddenRef.current[idx] = true;
          }
        } else {
          if (lastSlideHiddenRef.current[idx]) {
            el.style.visibility = "visible";
            lastSlideHiddenRef.current[idx] = false;
          }
          el.style.opacity = m.opacity.toFixed(3);
          el.style.transform = `translate3d(0, ${m.translateY.toFixed(1)}px, 0) scale(${m.scale.toFixed(3)})`;
          el.style.pointerEvents = m.opacity > 0.4 ? "auto" : "none";
        }
      }

      // 3. Scroll Pill Fade Out (0.00 -> 0.08)
      const pillEl = scrollIndicatorRef.current;
      if (pillEl) {
        const pillOpacity = Math.max(0, Math.min(1, 1 - smooth / 0.08));
        if (pillOpacity <= 0.001) {
          if (!lastPillHiddenRef.current) {
            pillEl.style.opacity = "0";
            pillEl.style.visibility = "hidden";
            lastPillHiddenRef.current = true;
          }
        } else {
          if (lastPillHiddenRef.current) {
            pillEl.style.visibility = "visible";
            lastPillHiddenRef.current = false;
          }
          pillEl.style.opacity = pillOpacity.toFixed(3);
          pillEl.style.transform = `translate3d(-50%, ${((1 - pillOpacity) * 12).toFixed(1)}px, 0)`;
        }
      }

      // 4. Center-Split Shutter Reveal (0.00 -> 0.16) - Clean Solid #0d111b, Zero Center Line
      const curtainLeft = curtainLeftRef.current;
      const curtainRight = curtainRightRef.current;
      if (curtainLeft && curtainRight) {
        const revealEnd = 0.16;
        const p = Math.max(0, Math.min(1, smooth / revealEnd));
        if (p >= 1) {
          if (!lastCurtainHiddenRef.current) {
            curtainLeft.style.transform = "translate3d(-100%, 0, 0)";
            curtainRight.style.transform = "translate3d(100%, 0, 0)";
            curtainLeft.style.visibility = "hidden";
            curtainRight.style.visibility = "hidden";
            lastCurtainHiddenRef.current = true;
          }
        } else {
          if (lastCurtainHiddenRef.current) {
            curtainLeft.style.visibility = "visible";
            curtainRight.style.visibility = "visible";
            lastCurtainHiddenRef.current = false;
          }
          const ease = 1 - Math.pow(1 - p, 3);
          const offsetPercent = ease * 100;
          curtainLeft.style.transform = `translate3d(${(-offsetPercent).toFixed(2)}%, 0, 0)`;
          curtainRight.style.transform = `translate3d(${offsetPercent.toFixed(2)}%, 0, 0)`;
        }
      }
    };

    // Demand-driven RAF loop: runs smoothly during scroll inertia, pauses completely when settled (0% idle CPU/GPU)
    let lastTickTime = performance.now();

    const updateLoop = (now: number) => {
      rafIdRef.current = null;

      if (!activeInViewRef.current) {
        return;
      }

      // Frame-rate independent exponential smoothing (feels identical on 60Hz, 90Hz, and 120Hz displays)
      const dt = Math.min((now - lastTickTime) / 1000, 0.05);
      lastTickTime = now;

      const target = targetProgressRef.current;
      const current = smoothProgressRef.current;
      const diff = target - current;

      // Higher stiffness on mobile so touch swipe tracks fingers closely without rubber-banding
      const lambda = isMobileRef.current ? 18 : 14;
      const alpha = 1 - Math.exp(-lambda * dt);

      if (Math.abs(diff) < 0.0004) {
        smoothProgressRef.current = target;
        applyVisuals(target, target === 0 || target === 1);
        return; // Settled — stop RAF until next scroll!
      }

      const next = current + diff * alpha;
      smoothProgressRef.current = next;
      applyVisuals(next);

      rafIdRef.current = requestAnimationFrame(updateLoop);
    };

    const wakeLoop = () => {
      if (activeInViewRef.current && rafIdRef.current === null) {
        lastTickTime = performance.now();
        rafIdRef.current = requestAnimationFrame(updateLoop);
      }
    };
    wakeLoopRef.current = wakeLoop;

    // Initial sync
    applyVisuals(smoothProgressRef.current);

    const viewObserver = new IntersectionObserver(
      ([entry]) => {
        activeInViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          wakeLoop();
        }
      },
      { rootMargin: "250px" }
    );
    viewObserver.observe(track);

    const trigger = ScrollTrigger.create({
      trigger: track,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        targetProgressRef.current = self.progress;
        wakeLoop();
      },
      onRefresh: (self) => {
        targetProgressRef.current = self.progress;
        smoothProgressRef.current = self.progress;
        applyVisuals(self.progress, true);
      },
    });

    // If video already had frame data before effect attached
    if (video.readyState >= 2) {
      handleLoadedData();
    }

    return () => {
      viewObserver.disconnect();
      trigger.kill();
      if (seekWatchdogRef.current) clearTimeout(seekWatchdogRef.current);
      video.removeEventListener("seeked", handleSeeked);
      video.removeEventListener("loadeddata", handleLoadedData);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  return (
    <section
      id="home"
      suppressHydrationWarning={true}
      className={`hero-main-container ${
        isMobile ? "mobile-scroll-mode" : "desktop-scroll-mode"
      }`}
      ref={trackRef}
    >
      <div className="hero-sticky-viewport">
        {/* Crystal-Clear Native All-Intra Video Presentation */}
        <div className="hero-video-wrapper">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay={false}
            preload="auto"
            disablePictureInPicture
            disableRemotePlayback
            // @ts-ignore
            webkit-playsinline="true"
            x5-playsinline="true"
            poster={posterUrl}
            className={`hero-video ${videoLoaded ? "loaded" : ""}`}
          />
        </div>

        {/* Luxury Center-Split Reveal Shutters (Solid #0d111b, Zero Center Line) */}
        <div className="hero-curtain-container" aria-hidden="true">
          <div className="hero-curtain-leaf leaf-left" ref={curtainLeftRef} />
          <div className="hero-curtain-leaf leaf-right" ref={curtainRightRef} />
        </div>

        {/* Cinema Atmospheric Scrims blending seamlessly into #0d111b */}
        <div className="hero-cinema-aura" />
        <div className="hero-top-scrim" />
        <div className="hero-bottom-scrim" />

        {/* Minimal Single-Word Typography & Gold Button Stage */}
        <div className="hero-content-stage">
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={idx}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              className="hero-slide-pane"
              style={{
                opacity: idx === 0 ? 1 : 0,
                transform: idx === 0 ? "translate3d(0, 0px, 0)" : "translate3d(0, 25px, 0)",
                visibility: idx === 0 ? "visible" : "hidden",
              }}
            >
              {/* Luxury Studio Eyebrow */}
              <span className="hero-eyebrow font-serif">{slide.eyebrow}</span>

              {/* Single Monumental Luxury Word (single semantic h1 for SEO/a11y) */}
              {idx === 0 ? (
                <h1 className="hero-single-word font-serif">
                  {slide.word}
                </h1>
              ) : (
                <h2 className="hero-single-word font-serif">
                  {slide.word}
                </h2>
              )}

              {/* Solid Gold Luxury Button */}
              <div className="hero-button-wrap">
                <a
                  href={slide.buttonTarget}
                  onClick={(e) =>
                    handleScrollTo(e, slide.buttonTarget, slide.isBooking)
                  }
                  className="btn-luxury-gold font-serif"
                >
                  <span className="btn-label-text">{slide.buttonLabel}</span>
                  <span className="btn-arrow">→</span>
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Refined Minimal Scroll Down Pill */}
        <div
          ref={scrollIndicatorRef}
          className="scroll-indicator-container"
          aria-hidden="true"
        >
          <div className="scroll-pill">
            <span className="scroll-pill-text font-serif">Scroll to explore</span>
            <span className="scroll-chevron">↓</span>
          </div>
        </div>
      </div>

      <style>{`
        .hero-main-container {
          position: relative;
          background-color: #0d111b;
          width: 100%;
          max-width: 100vw;
          overflow-x: clip;
        }

        /* Ample scroll runway: 400vh on desktop, 320vh on mobile ensures 100% of video plays comfortably */
        .desktop-scroll-mode {
          height: 400vh;
        }

        .mobile-scroll-mode {
          height: 320vh;
        }

        .hero-sticky-viewport {
          position: sticky;
          top: 0;
          left: 0;
          width: 100%;
          height: 100vh;
          height: 100lvh;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #0d111b;
          z-index: 2;
          box-sizing: border-box;
          contain: layout paint style;
        }

        /* Full-bleed Video Wrapper (Zero live CSS filter for max GPU decode speed) */
        .hero-video-wrapper {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          z-index: 1;
          background-color: #0d111b;
        }

        /* Luxury Center-Split Reveal Shutters (Solid #0d111b, Zero Center Line) */
        .hero-curtain-container {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 5;
          pointer-events: none;
          overflow: hidden;
        }

        .hero-curtain-leaf {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 50.25%;
          height: 100%;
          background: #0d111b;
          will-change: transform;
          transform: translate3d(0, 0, 0);
          backface-visibility: hidden;
          box-shadow: none !important;
          border: none !important;
        }

        .leaf-left {
          left: 0;
        }

        .leaf-right {
          right: 0;
        }

        .hero-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          display: block;
          opacity: 1;
          transform: translate3d(0, 0, 0);
          -webkit-transform: translate3d(0, 0, 0);
          backface-visibility: hidden;
        }

        /* Subtle edge vignette only (leaves video crystal-clear, sharp & accurate — zero muddy fog) */
        .hero-cinema-aura {
          position: absolute;
          inset: 0;
          z-index: 2;
          pointer-events: none;
          background: radial-gradient(
            ellipse at center,
            rgba(13, 17, 27, 0.04) 0%,
            rgba(13, 17, 27, 0.14) 65%,
            rgba(13, 17, 27, 0.42) 100%
          );
        }

        .hero-top-scrim {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 120px;
          z-index: 3;
          pointer-events: none;
          background: linear-gradient(
            to bottom,
            rgba(13, 17, 27, 0.85) 0%,
            transparent 100%
          );
        }

        .hero-bottom-scrim {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 120px;
          z-index: 3;
          pointer-events: none;
          background: linear-gradient(
            to top,
            #0d111b 0%,
            transparent 100%
          );
        }

        /* Central Stage: Perfectly Centered inside safe mobile viewport */
        .hero-content-stage {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          z-index: 10;
          width: 100%;
          max-width: 1200px;
          height: 100svh;
          padding: 0 1.25rem;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          box-sizing: border-box;
          pointer-events: none;
        }

        @media (max-width: 768px) {
          .hero-content-stage {
            padding: 0 1rem;
            padding-top: env(safe-area-inset-top, 0px);
          }
        }

        .hero-slide-pane {
          position: absolute;
          width: 100%;
          max-width: 960px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          will-change: transform, opacity;
          backface-visibility: hidden;
          box-sizing: border-box;
          padding: 0 0.5rem;
        }

        /* Studio Eyebrow */
        .hero-eyebrow {
          font-size: 0.68rem;
          font-weight: 700;
          letter-spacing: 0.28em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.85);
          margin-bottom: 0.7rem;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7);
          display: inline-block;
          max-width: 90vw;
        }

        @media (max-width: 768px) {
          .hero-eyebrow {
            font-size: 0.6rem;
            letter-spacing: 0.2em;
            margin-bottom: 0.5rem;
          }
        }

        @media (max-width: 420px) {
          .hero-eyebrow {
            font-size: 0.54rem;
            letter-spacing: 0.16em;
            margin-bottom: 0.4rem;
          }
        }

        /* Single Word Monumental Headline - text-shadow instead of expensive drop-shadow filter */
        .hero-single-word {
          font-size: clamp(3.0rem, 8.5vw, 6.2rem);
          line-height: 0.95;
          font-weight: 800;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #ffffff;
          margin-bottom: 1.6rem;
          text-shadow: 0 4px 24px rgba(0, 0, 0, 0.65);
          white-space: nowrap;
          word-break: keep-all;
          max-width: 96vw;
          cursor: pointer;
          user-select: none;
          transform: translate3d(0, 0, 0);
          transition: letter-spacing 0.55s cubic-bezier(0.16, 1, 0.3, 1),
            transform 0.55s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .hero-single-word:hover {
          letter-spacing: 0.18em;
          transform: translate3d(0, -3px, 0);
        }

        @media (max-width: 768px) {
          .hero-single-word {
            font-size: clamp(2.1rem, 8.5vw, 3.4rem);
            letter-spacing: 0.08em;
            margin-bottom: 1.25rem;
          }
          .hero-single-word:hover {
            letter-spacing: 0.11em;
            transform: translate3d(0, -2px, 0);
          }
        }

        @media (max-width: 420px) {
          .hero-single-word {
            font-size: clamp(1.8rem, 8vw, 2.6rem);
            letter-spacing: 0.06em;
            margin-bottom: 1.05rem;
          }
        }

        @media (max-height: 680px) {
          .hero-single-word {
            font-size: clamp(1.8rem, 7.5vh, 2.8rem);
            margin-bottom: 0.95rem;
          }
        }

        /* Solid Luxury Gold Button */
        .hero-button-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
        }

        .btn-luxury-gold {
          position: relative;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          padding: 0.75rem 2.0rem;
          background: #ffa852;
          color: #0d111b;
          font-size: 0.78rem;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.55);
          box-shadow: none !important;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
          max-width: 88vw;
        }

        .btn-luxury-gold:hover {
          transform: translateY(-2px) scale(1.02);
          box-shadow: none !important;
        }

        .btn-luxury-gold:active {
          transform: translateY(1px) scale(0.97);
        }

        @media (max-width: 768px) {
          .btn-luxury-gold {
            padding: 0.68rem 1.6rem;
            font-size: 0.72rem;
            letter-spacing: 0.1em;
            gap: 0.55rem;
            min-height: 44px;
          }
        }

        @media (max-width: 420px) {
          .btn-luxury-gold {
            padding: 0.62rem 1.35rem;
            font-size: 0.68rem;
            letter-spacing: 0.08em;
          }
        }

        .btn-arrow {
          font-size: 1rem;
          font-weight: 900;
          transition: transform 0.25s ease;
        }

        .btn-luxury-gold:hover .btn-arrow {
          transform: translateX(4px);
        }

        /* Refined Minimal Scroll Indicator (No backdrop-filter over live video) */
        .scroll-indicator-container {
          position: absolute;
          bottom: calc(env(safe-area-inset-bottom, 0px) + 2rem);
          left: 50%;
          transform: translate3d(-50%, 0, 0);
          z-index: 12;
          will-change: transform, opacity;
          pointer-events: none;
        }

        @media (max-width: 768px) {
          .scroll-indicator-container {
            bottom: calc(env(safe-area-inset-bottom, 0px) + 1.4rem);
          }
        }

        @media (max-height: 680px) {
          .scroll-indicator-container {
            display: none;
          }
        }

        .scroll-pill {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          padding: 0.42rem 1.05rem;
          background: rgba(13, 17, 27, 0.88);
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 100px;
        }

        @media (max-width: 768px) {
          .scroll-pill {
            padding: 0.35rem 0.85rem;
            gap: 0.45rem;
          }
        }

        .scroll-pill-text {
          font-size: 0.68rem;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.9);
        }

        @media (max-width: 768px) {
          .scroll-pill-text {
            font-size: 0.6rem;
            letter-spacing: 0.12em;
          }
        }

        .scroll-chevron {
          color: var(--accent-peach);
          font-size: 0.78rem;
          font-weight: 700;
        }
      `}</style>
    </section>
  );
}

// Precision slide metrics: Slide 0 is 100% VISIBLE AT PROGRESS 0!
function computeSlideMetrics(progress: number, slideIdx: number) {
  if (slideIdx === 0) {
    // Slide 0 (ZEUS): Fully visible 0.0 -> 0.28, fades out 0.28 -> 0.38
    if (progress <= 0.28) {
      return { opacity: 1, translateY: 0, scale: 1 };
    }
    if (progress > 0.28 && progress < 0.38) {
      const t = (progress - 0.28) / 0.10;
      const ease = t * t * (3 - 2 * t);
      return { opacity: 1 - ease, translateY: -ease * 25, scale: 1 - ease * 0.03 };
    }
    return { opacity: 0, translateY: -25, scale: 0.97 };
  }

  if (slideIdx === 1) {
    // Slide 1 (PRECISION): Fades in 0.34 -> 0.42, active 0.42 -> 0.62, fades out 0.62 -> 0.70
    if (progress < 0.34) {
      return { opacity: 0, translateY: 25, scale: 0.97 };
    }
    if (progress >= 0.34 && progress < 0.42) {
      const t = (progress - 0.34) / 0.08;
      const ease = t * t * (3 - 2 * t);
      return { opacity: ease, translateY: (1 - ease) * 25, scale: 0.97 + ease * 0.03 };
    }
    if (progress >= 0.42 && progress <= 0.62) {
      return { opacity: 1, translateY: 0, scale: 1 };
    }
    if (progress > 0.62 && progress < 0.70) {
      const t = (progress - 0.62) / 0.08;
      const ease = t * t * (3 - 2 * t);
      return { opacity: 1 - ease, translateY: -ease * 25, scale: 1 - ease * 0.03 };
    }
    return { opacity: 0, translateY: -25, scale: 0.97 };
  }

  if (slideIdx === 2) {
    // Slide 2 (IMMORTAL): Fades in 0.66 -> 0.74, active 0.74 -> 0.92, fades out 0.92 -> 1.00
    if (progress < 0.66) {
      return { opacity: 0, translateY: 25, scale: 0.97 };
    }
    if (progress >= 0.66 && progress < 0.74) {
      const t = (progress - 0.66) / 0.08;
      const ease = t * t * (3 - 2 * t);
      return { opacity: ease, translateY: (1 - ease) * 25, scale: 0.97 + ease * 0.03 };
    }
    if (progress >= 0.74 && progress <= 0.92) {
      return { opacity: 1, translateY: 0, scale: 1 };
    }
    if (progress > 0.92 && progress <= 1.0) {
      const t = (progress - 0.92) / 0.08;
      const ease = t * t * (3 - 2 * t);
      return { opacity: 1 - ease, translateY: -ease * 25, scale: 1 - ease * 0.03 };
    }
    return { opacity: 0, translateY: -25, scale: 0.97 };
  }

  return { opacity: 0, translateY: 0, scale: 1 };
}
