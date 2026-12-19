"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";

const ChevronLeftIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m15 18-6-6 6-6" />
  </svg>
);

const ChevronRightIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

const ArrowRightIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);

export interface ArtistItemData {
  id: string;
  image: string;
  name: string;
  role: string;
  experience?: string;
  description: string;
  awards?: string;
}

interface ArtistsProps {
  onOpenBooking?: () => void;
}

export const residentArtists: ArtistItemData[] = [
  {
    id: "artist-1",
    image: "/images/IMG_20261103_134519.jpg",
    name: "SHAIBIN AS",
    role: "FOUNDER OF ZEUS & PIERCING ARTIST",
    experience: "FOUNDER OF ZEUS",
    description:
      "Founder of Zeus, passionate about body art and dedicated to providing professional piercing services.",
  },
  {
    id: "artist-2",
    image: "/images/IMG_20261103_134832.jpg",
    name: "JINS GEORGE",
    role: "SENIOR TATTOO ARTIST",
    experience: "10+ YEARS EXPERIENCE",
    description:
      "An experienced tattoo artist specializing in creating detailed, creative, and high-quality tattoo designs.",
  },
  {
    id: "artist-3",
    image: "/images/IMG_20261103_134938.jpg",
    name: "JYOTHIKA",
    role: "PIERCING ARTIST",
    experience: "",
    description:
      "A professional piercing artist focused on precision, hygiene, and delivering a comfortable piercing experience.",
  },
  {
    id: "artist-4",
    image: "/images/IMG_20261103_135021.jpg",
    name: "BIBIN GEORGE",
    role: "TATTOO ARTIST",
    experience: "5 YEARS EXPERIENCE",
    description:
      "A skilled tattoo artist with a passion for creative designs and quality tattoo craftsmanship.",
  },
  {
    id: "artist-5",
    image: "/images/IMG_20261103_134639.jpg",
    name: "SHAHALYA SHERIN",
    role: "TATTOO ARTIST",
    experience: "3 YEARS EXPERIENCE",
    description:
      "A creative tattoo artist dedicated to bringing unique ideas to life through detailed and expressive artwork.",
  },
];

// Duplicate list to create a seamless 10-card 3D circular revolving ring (36 deg apart)
const ringCards = [
  ...residentArtists.map((a, i) => ({ ...a, ringKey: `${a.id}-a-${i}`, origIdx: i })),
  ...residentArtists.map((a, i) => ({ ...a, ringKey: `${a.id}-b-${i}`, origIdx: i })),
];

const CARD_COUNT = ringCards.length;
const ANGLE_STEP = 360 / CARD_COUNT;

export default function Artists({ onOpenBooking }: ArtistsProps) {
  const [activeArtistIndex, setActiveArtistIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const angleRef = useRef(0);
  const targetAngleRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const btnRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const normAnglesRef = useRef<number[]>(new Array(CARD_COUNT).fill(0));
  const activeIdxRef = useRef(0);
  const metricsRef = useRef({ isMobile: false, radiusX: 372, radiusZ: 230 });

  // Synchronous status refs for zero-jitter, zero-re-render RAF loop
  const isHoveredRef = useRef(false);
  const isDraggingRef = useRef(false);
  const isInViewRef = useRef(false);

  // Drag tracking
  const dragStartX = useRef<number>(0);
  const dragStartAngle = useRef<number>(0);
  const isPointerDown = useRef<boolean>(false);
  const dragMoved = useRef<boolean>(false);

  // Direct DOM transform updater — EXACT same 3D ring math, ZERO React re-renders per frame!
  const applyTransforms = useCallback((angle: number) => {
    const { isMobile, radiusX, radiusZ } = metricsRef.current;
    let closestNorm = Infinity;
    let nextActiveOrig = 0;

    for (let index = 0; index < CARD_COUNT; index++) {
      const cardEl = cardRefs.current[index];
      if (!cardEl) continue;

      const rawAngle = (angle + index * ANGLE_STEP) % 360;
      const normAngle = ((((rawAngle + 180) % 360) + 360) % 360) - 180;
      normAnglesRef.current[index] = normAngle;

      if (Math.abs(normAngle) < closestNorm) {
        closestNorm = Math.abs(normAngle);
        nextActiveOrig = ringCards[index].origIdx;
      }

      const rad = (normAngle * Math.PI) / 180;
      const x = Math.sin(rad) * radiusX;
      const z = (Math.cos(rad) - 1) * radiusZ;
      const y = (1 - Math.cos(rad)) * (isMobile ? 8 : 14);

      const cosNorm = (Math.cos(rad) + 1) / 2;
      const scale = isMobile
        ? 0.74 + 0.3 * cosNorm
        : 0.76 + 0.32 * cosNorm;
      const opacity = 0.28 + 0.72 * Math.pow(cosNorm, 1.4);
      const zIndex = Math.round(cosNorm * 30);
      const rotateY = -Math.sin(rad) * 26;

      const isFrontCard = Math.abs(normAngle) < 22.5;

      cardEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      cardEl.style.opacity = opacity.toFixed(3);
      cardEl.style.zIndex = String(zIndex);

      if (isFrontCard) {
        if (!cardEl.classList.contains("is-front-center")) {
          cardEl.classList.add("is-front-center");
          cardEl.classList.remove("is-revolving-side");
          btnRefs.current[index]?.classList.add("btn-active-front");
        }
      } else {
        if (!cardEl.classList.contains("is-revolving-side")) {
          cardEl.classList.add("is-revolving-side");
          cardEl.classList.remove("is-front-center");
          btnRefs.current[index]?.classList.remove("btn-active-front");
        }
      }
    }

    if (nextActiveOrig !== activeIdxRef.current) {
      activeIdxRef.current = nextActiveOrig;
      setActiveArtistIndex(nextActiveOrig);
    }
  }, []);

  // Track responsive radii
  useEffect(() => {
    const updateMetrics = () => {
      const w = window.innerWidth;
      const isMobile = w < 640;
      const isTablet = w >= 640 && w < 1024;
      metricsRef.current = {
        isMobile,
        radiusX: isMobile
          ? Math.min(w * 0.38, 160)
          : isTablet
            ? Math.min(w * 0.33, 340)
            : Math.min(w * 0.31, 440),
        radiusZ: isMobile ? 130 : isTablet ? 190 : 230,
      };
      applyTransforms(angleRef.current);
    };
    updateMetrics();
    window.addEventListener("resize", updateMetrics, { passive: true });
    return () => window.removeEventListener("resize", updateMetrics);
  }, [applyTransforms]);

  // Viewport intersection observer — pauses RAF completely when scrolled offscreen (0% idle GPU/CPU)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let lastTime = performance.now();

    const animate = (now: number) => {
      if (!isInViewRef.current || document.hidden) {
        rafIdRef.current = null;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const isPaused =
        isHoveredRef.current ||
        isDraggingRef.current ||
        isPointerDown.current;

      if (!isPaused) {
        // Exact same gentle continuous slow glide to the left (~7.5 deg/sec)
        const ROTATION_SPEED = 7.5;
        targetAngleRef.current -= ROTATION_SPEED * dt;
        angleRef.current = targetAngleRef.current;
        applyTransforms(angleRef.current);
      } else {
        // Smooth lerp to target when hovered, dragged, or stepped via controls
        const diff = targetAngleRef.current - angleRef.current;
        if (Math.abs(diff) > 0.02) {
          const alpha = 1 - Math.exp(-dt * 8);
          angleRef.current += diff * alpha;
          applyTransforms(angleRef.current);
        } else if (angleRef.current !== targetAngleRef.current) {
          angleRef.current = targetAngleRef.current;
          applyTransforms(angleRef.current);
        }
      }

      rafIdRef.current = requestAnimationFrame(animate);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isInViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting && rafIdRef.current === null) {
          lastTime = performance.now();
          rafIdRef.current = requestAnimationFrame(animate);
        } else if (!entry.isIntersecting && rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      },
      { rootMargin: "150px" }
    );

    const onVisibilityChange = () => {
      if (document.hidden && rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      } else if (!document.hidden && isInViewRef.current && rafIdRef.current === null) {
        lastTime = performance.now();
        rafIdRef.current = requestAnimationFrame(animate);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    observer.observe(el);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer.disconnect();
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [applyTransforms]);

  // Navigate to previous card
  const handlePrev = useCallback(() => {
    const currentRounded = Math.round(targetAngleRef.current / ANGLE_STEP) * ANGLE_STEP;
    targetAngleRef.current = currentRounded + ANGLE_STEP;
  }, []);

  // Navigate to next card
  const handleNext = useCallback(() => {
    const currentRounded = Math.round(targetAngleRef.current / ANGLE_STEP) * ANGLE_STEP;
    targetAngleRef.current = currentRounded - ANGLE_STEP;
  }, []);

  // Direct artist selection to center front
  const handleSelectArtist = useCallback((targetIdx: number) => {
    let bestTarget = targetAngleRef.current;
    let minDiff = Infinity;
    ringCards.forEach((c, i) => {
      if (c.origIdx === targetIdx) {
        const cardCenterAngle = -i * ANGLE_STEP;
        const k = Math.round((targetAngleRef.current - cardCenterAngle) / 360);
        const candidateAngle = cardCenterAngle + k * 360;
        const diff = Math.abs(candidateAngle - targetAngleRef.current);
        if (diff < minDiff) {
          minDiff = diff;
          bestTarget = candidateAngle;
        }
      }
    });
    targetAngleRef.current = bestTarget;
  }, []);

  // Rotate specific card directly to front center on click
  const handleCardClick = (index: number, e: React.MouseEvent) => {
    if (dragMoved.current) return;
    const normAngle = normAnglesRef.current[index] || 0;
    if (Math.abs(normAngle) < 14) return;

    e.preventDefault();
    const currentRounded = Math.round(targetAngleRef.current / ANGLE_STEP) * ANGLE_STEP;
    const snapOffset = Math.round(normAngle / ANGLE_STEP) * ANGLE_STEP;
    targetAngleRef.current = currentRounded - snapOffset;
  };

  // Pointer / Touch drag controls
  const handlePointerDown = (clientX: number) => {
    isPointerDown.current = true;
    dragMoved.current = false;
    dragStartX.current = clientX;
    dragStartAngle.current = targetAngleRef.current;
  };

  const handlePointerMove = (clientX: number) => {
    if (!isPointerDown.current) return;
    const diff = clientX - dragStartX.current;
    if (Math.abs(diff) > 5) {
      dragMoved.current = true;
      isDraggingRef.current = true;
      setIsDragging(true);
    }
    const sensitivity = metricsRef.current.isMobile ? 0.32 : 0.24;
    targetAngleRef.current = dragStartAngle.current + diff * sensitivity;
  };

  const handlePointerUp = () => {
    if (isPointerDown.current) {
      isPointerDown.current = false;
      isDraggingRef.current = false;
      setIsDragging(false);
      dragMoved.current = false;
    }
  };

  return (
    <section id="artists" ref={sectionRef} className="artists-revolving-section">
      <div className="container">
        <div className="section-title-wrapper">
          <span className="section-subtitle">MASTERS OF THE CRAFT</span>
          <h2 className="section-title">MEET OUR ARTISTS</h2>
          <br />
        </div>
      </div>

      {/* 3D Circular Revolving Carousel Stage */}
      <div
        className="carousel-3d-stage"
        onMouseLeave={() => {
          isHoveredRef.current = false;
          handlePointerUp();
        }}
        onMouseDown={(e) => handlePointerDown(e.clientX)}
        onMouseMove={(e) => handlePointerMove(e.clientX)}
        onMouseUp={handlePointerUp}
        onTouchStart={(e) => handlePointerDown(e.touches[0].clientX)}
        onTouchMove={(e) => handlePointerMove(e.touches[0].clientX)}
        onTouchEnd={handlePointerUp}
        style={{ cursor: isDragging ? "grabbing" : "default" }}
      >
        <div className="carousel-3d-turntable">
          {ringCards.map((artist, index) => (
            <div
              key={artist.ringKey}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              onClick={(e) => handleCardClick(index, e)}
              onMouseEnter={() => {
                isHoveredRef.current = true;
              }}
              onMouseLeave={() => {
                isHoveredRef.current = false;
              }}
              className={`artist-3d-card ${index === 0 ? "is-front-center" : "is-revolving-side"}`}
            >
              <div className="artist-card-inner">
                <div className="artist-image-box">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={artist.image}
                    alt={artist.name}
                    className="artist-portrait-img"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                  <div className="artist-img-vignette" />
                </div>

                <div className="artist-details-box">
                  <span className="artist-role-label">{artist.role}</span>
                  <h3 className="artist-name-title">{artist.name}</h3>

                  <div className="artist-style-pill">
                    <span>{artist.experience}</span>
                  </div>

                  <p className="artist-bio-text">{artist.description}</p>

                  <div className="artist-card-action">
                    <a
                      ref={(el) => {
                        btnRefs.current[index] = el;
                      }}
                      href="#booking"
                      onClick={(e) => {
                        if (onOpenBooking) {
                          e.preventDefault();
                          e.stopPropagation();
                          onOpenBooking();
                        }
                      }}
                      className={`artist-consult-btn ${index === 0 ? "btn-active-front" : ""}`}
                    >
                      <span>Book With {artist.name.split(" ")[0]}</span>
                      <ArrowRightIcon size={14} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Navigation Controls: Arrows & Artist Pills */}
      <div className="carousel-controls-bar">
        <button
          className="artist-nav-btn nav-btn-left"
          onClick={handlePrev}
          aria-label="Previous Artist"
        >
          <ChevronLeftIcon size={20} />
        </button>

        <div className="artist-dots-container" role="tablist" aria-label="Select artist">
          {residentArtists.map((artist, idx) => (
            <button
              key={artist.id}
              type="button"
              role="tab"
              aria-selected={activeArtistIndex === idx}
              onClick={() => handleSelectArtist(idx)}
              className={`artist-dot-pill ${activeArtistIndex === idx ? "dot-active" : ""}`}
            >
              {artist.name.split(" ")[0]}
            </button>
          ))}
        </div>

        <button
          className="artist-nav-btn nav-btn-right"
          onClick={handleNext}
          aria-label="Next Artist"
        >
          <ChevronRightIcon size={20} />
        </button>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        .artists-revolving-section {
          background-color: #0d111b;
          padding: 6rem 0 2rem;
          position: relative;
          overflow: hidden;
        }

        .artists-header-container {
          position: relative;
          z-index: 20;
          margin-bottom: 2rem;
          text-align: center;
        }

        /* 3D Perspective Stage */
        .carousel-3d-stage {
          position: relative;
          width: 100%;
          min-height: 560px;
          height: 600px;
          perspective: 1200px;
          perspective-origin: 50% 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          user-select: none;
          touch-action: pan-y;
          overflow: hidden;
        }

        @media (max-width: 768px) {
          .carousel-3d-stage {
            min-height: 520px;
            height: 540px;
            perspective: 900px;
            perspective-origin: 50% 50%;
          }
        }

        /* Revolving Turntable Ring */
        .carousel-3d-turntable {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 0;
          height: 0;
          transform-style: preserve-3d;
          display: block;
        }

        /* 3D Artist Card */
        .artist-3d-card {
          position: absolute;
          top: 0;
          left: 0;
          width: 320px;
          height: 485px;
          margin-left: -160px;
          margin-top: -242px;
          transform-style: preserve-3d;
          transition: border-color 0.4s ease;
          border-radius: 18px;
          will-change: transform, opacity;
          backface-visibility: hidden;
        }

        @media (max-width: 640px) {
          .artist-3d-card {
            width: 280px;
            height: 450px;
            margin-left: -140px;
            margin-top: -225px;
          }
        }

        .artist-card-inner {
          position: relative;
          width: 100%;
          height: 100%;
          border-radius: 18px;
          overflow: hidden;
          background: #111622;
          border: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          flex-direction: column;
          box-shadow: none !important;
          transition: border-color 0.3s ease;
        }

        /* Front Center Card Highlight */
        .artist-3d-card.is-front-center {
          z-index: 45 !important;
          opacity: 1 !important;
        }

        .artist-3d-card.is-front-center .artist-card-inner {
          border-color: rgba(255, 168, 82, 0.5);
          box-shadow: none !important;
        }

        .artist-3d-card.is-revolving-side .artist-card-inner {
          filter: brightness(0.7);
        }

        .artist-3d-card.is-revolving-side:hover .artist-card-inner {
          border-color: rgba(255, 168, 82, 0.35);
          filter: brightness(1);
        }

        @media (max-width: 640px) {
          .artist-3d-card.is-revolving-side {
            opacity: 0.28 !important;
            filter: brightness(0.6) blur(0.5px);
          }
        }

        /* Image Box */
        .artist-image-box {
          position: relative;
          width: 100%;
          height: 52%;
          overflow: hidden;
        }

        .artist-portrait-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 15%;
          transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .artist-3d-card.is-front-center:hover .artist-portrait-img {
          transform: scale(1.05);
        }

        .artist-img-vignette {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            to bottom,
            rgba(7, 9, 14, 0.1) 0%,
            rgba(7, 9, 14, 0.5) 60%,
            rgba(7, 9, 14, 0.95) 100%
          );
        }

        /* Details Box */
        .artist-details-box {
          position: relative;
          padding: 1.1rem 1.4rem 1.4rem;
          display: flex;
          flex-direction: column;
          flex: 1;
          justify-content: space-between;
        }

        @media (max-width: 640px) {
          .artist-details-box {
            padding: 0.9rem 1.1rem 1.1rem;
          }
        }

        .artist-role-label {
          font-family: var(--font-headings);
          text-transform: uppercase;
          color: var(--accent-peach);
          letter-spacing: 0.12em;
          font-size: 0.66rem;
          font-weight: 700;
          display: block;
          margin-bottom: 0.2rem;
        }

        .artist-name-title {
          font-family: var(--font-headings);
          color: var(--text-main);
          font-size: 1.35rem;
          font-weight: 900;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          margin-bottom: 0.45rem;
          line-height: 1.15;
        }

        @media (max-width: 640px) {
          .artist-name-title {
            font-size: 1.2rem;
          }
        }

        .artist-style-pill {
          color: var(--accent-peach-bright);
          font-family: var(--font-desc);
          font-size: 0.72rem;
          font-weight: 600;
          letter-spacing: 0.02em;
          margin-bottom: 0.6rem;
          min-height: 1rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .artist-bio-text {
          font-family: var(--font-desc);
          color: #94a3b8;
          font-size: 0.78rem;
          line-height: 1.5;
          margin-bottom: 1rem;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .artist-card-action {
          margin-top: auto;
        }

        .artist-consult-btn {
          width: 100%;
          padding: 0.65rem 1rem;
          border-radius: 100px;
          background: rgba(255, 168, 82, 0.1);
          border: 1px solid rgba(255, 168, 82, 0.3);
          color: var(--accent-peach);
          font-family: var(--font-headings);
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          text-decoration: none;
        }

        .artist-consult-btn:hover,
        .artist-consult-btn.btn-active-front {
          background: #ffa852;
          color: var(--text-dark);
          border-color: transparent;
        }

        .artist-consult-btn:hover {
          transform: translateY(-2px);
        }

        /* Controls Bar */
        .carousel-controls-bar {
          position: relative;
          z-index: 25;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          margin-top: 1.5rem;
          padding: 0 1rem;
          flex-wrap: nowrap;
        }

        .artist-nav-btn {
          width: 44px;
          height: 44px;
          min-width: 44px;
          border-radius: 50%;
          background: #111622;
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: var(--accent-peach);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          box-shadow: none !important;
          flex-shrink: 0;
        }

        .artist-nav-btn:hover {
          background: rgba(255, 168, 82, 0.18);
          border-color: var(--accent-peach);
          color: #fff;
          transform: scale(1.08);
          box-shadow: none !important;
        }

        .artist-dots-container {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          background: #111622;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 100px;
          padding: 0.3rem 0.5rem;
          max-width: calc(100vw - 130px);
          overflow-x: auto;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }

        .artist-dots-container::-webkit-scrollbar {
          display: none;
        }

        .artist-dot-pill {
          background: transparent;
          border: 1px solid transparent;
          border-radius: 100px;
          padding: 0.35rem 0.85rem;
          cursor: pointer;
          font-family: var(--font-headings);
          font-size: 0.68rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-muted);
          transition: all 0.25s ease;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .artist-dot-pill:hover {
          color: var(--accent-peach);
        }

        .artist-dot-pill.dot-active {
          background: rgba(255, 168, 82, 0.16);
          border-color: rgba(255, 168, 82, 0.4);
          color: var(--accent-peach);
        }

        @media (max-width: 640px) {
          .carousel-controls-bar {
            gap: 0.5rem;
          }
          .artist-nav-btn {
            width: 38px;
            height: 38px;
            min-width: 38px;
          }
          .artist-dots-container {
            max-width: calc(100vw - 110px);
            padding: 0.25rem 0.35rem;
          }
          .artist-dot-pill {
            padding: 0.3rem 0.6rem;
            font-size: 0.62rem;
          }
        }
      ` }} />
    </section>
  );
}
