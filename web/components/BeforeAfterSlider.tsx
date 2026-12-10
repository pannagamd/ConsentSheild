"use client";

import { useEffect, useState } from "react";
import styles from "./BeforeAfterSlider.module.css";

export interface BeforeAfterSliderProps {
  originalSrc: string | null;
  cloakedSrc: string | null;
  originalAlt: string;
  cloakedAlt: string;
  sampleLabel: string;
  expectedFilename: string;
  onImageMissing?: () => void;
}

export function BeforeAfterSlider({
  originalSrc,
  cloakedSrc,
  originalAlt,
  cloakedAlt,
  sampleLabel,
  expectedFilename,
  onImageMissing,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const [originalFailed, setOriginalFailed] = useState(false);
  const [cloakedFailed, setCloakedFailed] = useState(false);

  useEffect(() => {
    setOriginalFailed(false);
  }, [originalSrc]);

  useEffect(() => {
    setCloakedFailed(false);
  }, [cloakedSrc]);

  const showOriginalFallback = !originalSrc || originalFailed;
  const showCloakedFallback = !cloakedSrc || cloakedFailed;

  return (
    <div>
      <div className={styles.frame}>
        {/* Background layer: Cloaked */}
        <div className={styles.layer}>
          {showCloakedFallback ? (
            <div
              className={`${styles.fallbackCanvas} ${styles.fallbackCanvasCloaked}`}
            >
              <span className={styles.fallbackTitle}>
                Cloaked specimen: {sampleLabel}
              </span>
              <span className={styles.fallbackHint}>
                Add{" "}
                <code className="mono">
                  web/public/samples/{expectedFilename}
                </code>{" "}
                to render the live photo inside this slider.
              </span>
            </div>
          ) : (
            <img
              src={cloakedSrc}
              alt={cloakedAlt}
              className={styles.image}
              onError={() => {
                setCloakedFailed(true);
                onImageMissing?.();
              }}
            />
          )}
        </div>

        {/* Foreground clipped layer: Original */}
        <div
          className={styles.layer}
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          {showOriginalFallback ? (
            <div className={styles.fallbackCanvas}>
              <span className={styles.fallbackTitle}>
                Original specimen: {sampleLabel}
              </span>
              <span className={styles.fallbackHint}>
                Add{" "}
                <code className="mono">
                  web/public/samples/{expectedFilename}
                </code>{" "}
                to compare pixels directly.
              </span>
            </div>
          ) : (
            <img
              src={originalSrc}
              alt={originalAlt}
              className={styles.image}
              onError={() => {
                setOriginalFailed(true);
                onImageMissing?.();
              }}
            />
          )}
        </div>

        <span className={`${styles.tag} ${styles.tagLeft}`}>Original</span>
        <span className={`${styles.tag} ${styles.tagRight}`}>Cloaked</span>

        <input
          type="range"
          min={0}
          max={100}
          value={position}
          aria-label={`Before and after comparison position for ${sampleLabel}`}
          className={styles.rangeInput}
          onChange={(event) => setPosition(Number(event.target.value))}
        />

        <div
          className={styles.divider}
          style={{ left: `${position}%` }}
          aria-hidden="true"
        >
          <div className={styles.handle}>
            <svg
              className={styles.handleIcon}
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            >
              <path d="M7 6L3 10L7 14" />
              <path d="M13 6L17 10L13 14" />
            </svg>
          </div>
        </div>
      </div>

      <div className={styles.controlsBar}>
        <span>Drag slider or use Left/Right arrow keys</span>
        <span className="mono">Split: {position}% original</span>
      </div>
    </div>
  );
}
