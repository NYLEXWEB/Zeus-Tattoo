"use client";

import React, { useRef } from "react";

export default function Moments() {
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section
      ref={sectionRef}
      id="moments"
      className="moments-section"
      suppressHydrationWarning={true}
    >
      <div className="container">
        <div className="moments-grid">
          {/* Left Narrative Column */}
          <div className="moments-info">
            <span className="section-subtitle">The Connection</span>

            <h2 className="moments-section-title">
              Studio <span className="title-highlight">Moments</span>
            </h2>

            <p className="moments-description">
              Behind the clinical precision lies a space of quiet introspection, trust,
              and shared milestones. These unscripted fragments between artist, client,
              and family breathe life into our sanctuary.
            </p>

            <div className="moments-quote-block">
              <div className="quote-accent-bar" />
              <div className="quote-content">
                <p className="quote-text">
                  “Every line chiseled onto skin is a physical manifestation of
                  an internal chapter. We don&apos;t just draw; we listen.”
                </p>
                <cite className="quote-author">
                  <span>Shaibin AS</span>
                  <span className="quote-location">Sanctuary Founder</span>
                </cite>
              </div>
            </div>
          </div>

          {/* Right Visuals Column */}
          <div className="moments-visuals">
            <div className="moments-cards-track">
              {/* Card 1 */}
              <div className="moment-card card-first">
                <div className="card-motion-wrapper">
                  <div className="card-inner">
                    <div className="img-frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/assets/moment-1.jpg"
                        alt="Client reflecting by the studio glass window"
                        className="moment-img"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>

                    <div className="card-footer-caption">
                      <span className="caption-label">The Lounge Still</span>
                      <span className="caption-sub">Internal chapters before the ink</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2 */}
              <div className="moment-card card-second">
                <div className="card-motion-wrapper">
                  <div className="card-inner">
                    <div className="img-frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/assets/moment-2.jpg"
                        alt="Artist sharing a joyful moment"
                        className="moment-img"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>

                    <div className="card-footer-caption">
                      <span className="caption-label">Sanctuary Warmth</span>
                      <span className="caption-sub">Genuine joy &amp; family connection</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .moments-section {
          background-color: #0d111b;
          padding: 6.5rem 0;
          position: relative;
          overflow: hidden;
          width: 100%;
          max-width: 100%;
        }

        @media (max-width: 768px) {
          .moments-section {
            padding: 4.5rem 0 3.5rem;
          }
        }

        .moments-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 3rem;
          align-items: center;
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 100%;
        }

        @media (min-width: 992px) {
          .moments-grid {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
            gap: 4.5rem;
          }
        }

        .moments-info {
          position: relative;
          z-index: 5;
          min-width: 0;
          max-width: 100%;
          width: 100%;
        }

        .moments-section-title {
          font-family: var(--font-headings);
          font-size: clamp(1.75rem, 5vw, 3rem);
          font-weight: 800;
          line-height: 1.18;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          color: var(--text-main);
          margin-bottom: 1.25rem;
          word-break: break-word;
        }

        .title-highlight {
          color: #ffa852;
        }

        .moments-description {
          font-family: var(--font-desc);
          color: var(--text-muted);
          font-size: 0.95rem;
          line-height: 1.7;
          margin-bottom: 1.25rem;
          letter-spacing: 0.01em;
        }

        .moments-quote-block {
          display: flex;
          gap: 1rem;
          margin: 1.5rem 0 1rem;
          padding: 1.25rem 1.4rem;
          background: #111622;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 14px;
          position: relative;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          box-shadow: none !important;
        }

        .quote-accent-bar {
          width: 3px;
          background: #ffa852;
          border-radius: 4px;
          flex-shrink: 0;
        }

        .quote-content {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          min-width: 0;
          flex-grow: 1;
        }

        .quote-text {
          font-family: var(--font-headings);
          font-size: clamp(0.85rem, 2.6vw, 0.95rem);
          font-style: italic;
          color: var(--text-main);
          line-height: 1.55;
          letter-spacing: 0.02em;
        }

        .quote-author {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          font-size: 0.72rem;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #ffa852;
          font-weight: 700;
          font-style: normal;
          flex-wrap: wrap;
        }

        .quote-location {
          color: var(--text-muted);
          font-weight: 400;
          letter-spacing: 0.08em;
          border-left: 1px solid rgba(255, 255, 255, 0.15);
          padding-left: 0.75rem;
        }

        .moments-visuals {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          position: relative;
        }

        .moments-cards-track {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.5rem;
          width: 100%;
          max-width: 600px;
          position: relative;
          padding: 1rem 0;
          box-sizing: border-box;
        }

        @media (max-width: 640px) {
          .moments-cards-track {
            grid-template-columns: minmax(0, 1fr);
            gap: 1.5rem;
            width: 100%;
            max-width: 330px;
            margin: 0 auto;
          }
        }

        .moment-card {
          position: relative;
          min-width: 0;
        }

        @media (min-width: 641px) {
          .card-first {
            margin-top: 0;
          }
          .card-second {
            margin-top: 2.5rem;
          }
        }

        .card-motion-wrapper {
          width: 100%;
        }

        .card-inner {
          position: relative;
          border-radius: 16px;
          padding: 0.75rem;
          background: #111622;
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: none !important;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          transition: border-color 0.25s ease;
        }

        .card-inner:hover {
          border-color: rgba(255, 168, 82, 0.4);
        }

        .img-frame {
          position: relative;
          aspect-ratio: 2.7 / 3.7;
          width: 100%;
          border-radius: 10px;
          overflow: hidden;
          background: #0d111b;
        }

        .moment-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .card-inner:hover .moment-img {
          transform: scale(1.03);
        }

        .card-footer-caption {
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
          padding: 0.1rem 0.2rem;
        }

        .caption-label {
          font-family: var(--font-headings);
          font-size: 0.78rem;
          font-weight: 700;
          color: var(--text-main);
          letter-spacing: 0.04em;
        }

        .caption-sub {
          font-family: var(--font-desc);
          font-size: 0.7rem;
          color: var(--text-muted);
        }
      `}</style>
    </section>
  );
}
