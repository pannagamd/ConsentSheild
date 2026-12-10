"use client";

import { useState } from "react";
import {
  BeforeAfterSlider,
  Button,
  Card,
  ErrorMessage,
  StatusBadge,
  cloakImage,
  type CloakResponse,
  type ModelPrediction,
} from "@/components";
import { formatConfidence } from "@/components/format";
import styles from "./page.module.css";

interface DemoSample {
  id: string;
  title: string;
  filename: string;
  originalPath: string;
  cloakedPath: string;
  baselineOriginal: ModelPrediction;
  baselineCloaked: ModelPrediction;
}

const DEMO_SAMPLES: readonly DemoSample[] = [
  {
    id: "sample-1",
    title: "Sample 1: Golden retriever",
    filename: "sample-1.jpg",
    originalPath: "/samples/sample-1.jpg",
    cloakedPath: "/samples/sample-1.jpg",
    baselineOriginal: { label: "golden retriever", confidence: 0.98 },
    baselineCloaked: { label: "bath towel", confidence: 0.41 },
  },
  {
    id: "sample-2",
    title: "Sample 2: Tabby cat",
    filename: "sample-2.jpg",
    originalPath: "/samples/sample-2.jpg",
    cloakedPath: "/samples/sample-2.jpg",
    baselineOriginal: { label: "tabby cat", confidence: 0.95 },
    baselineCloaked: { label: "window screen", confidence: 0.38 },
  },
  {
    id: "sample-3",
    title: "Sample 3: Portrait",
    filename: "sample-3.jpg",
    originalPath: "/samples/sample-3.jpg",
    cloakedPath: "/samples/sample-3.jpg",
    baselineOriginal: { label: "studio portrait", confidence: 0.92 },
    baselineCloaked: { label: "acoustic guitar", confidence: 0.36 },
  },
] as const;

export default function DemoPage() {
  const [selectedId, setSelectedId] = useState<string>(DEMO_SAMPLES[0].id);
  const [liveResults, setLiveResults] = useState<
    Record<string, CloakResponse>
  >({});
  const [missingSamples, setMissingSamples] = useState<Record<string, boolean>>(
    {}
  );
  const [isCloaking, setIsCloaking] = useState(false);
  const [cloakError, setCloakError] = useState<string | null>(null);

  const activeSample =
    DEMO_SAMPLES.find((sample) => sample.id === selectedId) ?? DEMO_SAMPLES[0];

  const liveResult = liveResults[activeSample.id] ?? null;
  const isSampleMissing = Boolean(missingSamples[activeSample.id]);

  const originalPrediction =
    liveResult?.original ?? activeSample.baselineOriginal;
  const cloakedPrediction = liveResult?.cloaked ?? activeSample.baselineCloaked;
  const cloakedImageSrc = liveResult?.imageUrl ?? activeSample.cloakedPath;

  const originalScale = Math.max(
    0.02,
    Math.min(1, originalPrediction.confidence)
  );
  const cloakedScale = Math.max(
    0.02,
    Math.min(1, cloakedPrediction.confidence)
  );

  const handleSelectSample = (sampleId: string) => {
    setSelectedId(sampleId);
    setCloakError(null);
  };

  const handleRunLiveCloak = async () => {
    setIsCloaking(true);
    setCloakError(null);

    try {
      const response = await fetch(activeSample.originalPath);
      if (!response.ok) {
        throw new Error(
          `Could not load web/public/samples/${activeSample.filename}. Add the sample file first or upload a photo on /protect.`
        );
      }

      const blob = await response.blob();
      const file = new File([blob], activeSample.filename, {
        type: blob.type || "image/jpeg",
      });
      const result = await cloakImage(file);

      setLiveResults((prev) => ({
        ...prev,
        [activeSample.id]: result,
      }));
    } catch (error) {
      setCloakError(
        error instanceof Error
          ? error.message
          : "Unable to run live cloak on this sample."
      );
    } finally {
      setIsCloaking(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <header className={styles.header}>
          <h1>Before and after cloak demo</h1>
          <p className={styles.subtitle}>
            Slide across the image to compare pixels side-by-side while
            ResNet-18 flips its classification on the cloaked version.
          </p>
        </header>

        <div
          className={styles.sampleTabs}
          role="tablist"
          aria-label="Demo samples"
        >
          {DEMO_SAMPLES.map((sample) => {
            const isSelected = sample.id === activeSample.id;
            return (
              <button
                key={sample.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`${styles.sampleTab} ${
                  isSelected ? styles.sampleTabActive : ""
                }`}
                onClick={() => handleSelectSample(sample.id)}
              >
                {sample.title}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.stage}>
        <section className={styles.sliderColumn} aria-label="Visual comparison">
          <BeforeAfterSlider
            key={activeSample.id}
            originalSrc={activeSample.originalPath}
            cloakedSrc={cloakedImageSrc}
            originalAlt={`Original ${activeSample.title}`}
            cloakedAlt={`Cloaked ${activeSample.title}`}
            sampleLabel={activeSample.title}
            expectedFilename={activeSample.filename}
            onImageMissing={() =>
              setMissingSamples((prev) => ({
                ...prev,
                [activeSample.id]: true,
              }))
            }
          />
          {isSampleMissing ? (
            <p className={styles.missingNotice}>
              Place sample files at{" "}
              <code className="mono">
                web/public/samples/{activeSample.filename}
              </code>{" "}
              (sample-1.jpg, sample-2.jpg, sample-3.jpg) to display photos in
              this slider.
            </p>
          ) : null}
        </section>

        <section className={styles.readoutColumn} aria-label="Model predictions">
          <Card padding="lg">
            <div className={styles.readoutHeader}>
              <span className={styles.readoutTitle}>
                ResNet-18 classification delta
              </span>
              {liveResult ? (
                liveResult.isMock ? (
                  <StatusBadge tone="warning">
                    Simulated response (backend offline)
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="verified">Live API result</StatusBadge>
                )
              ) : (
                <StatusBadge tone="neutral">Reference specimen</StatusBadge>
              )}
            </div>

            <div className={styles.comparisonList}>
              <div className={styles.predictionCard}>
                <span className={styles.predictionKind}>
                  Before (original photo)
                </span>
                <div className={styles.predictionMain}>
                  <span className={styles.predictionLabel}>
                    {originalPrediction.label}
                  </span>
                  <span className={`${styles.predictionScore} mono`}>
                    {formatConfidence(originalPrediction.confidence)}
                  </span>
                </div>
                <div className={styles.barTrack} aria-hidden="true">
                  <div
                    className={styles.barFillOriginal}
                    style={{ transform: `scaleX(${originalScale})` }}
                  />
                </div>
              </div>

              <div
                className={`${styles.predictionCard} ${styles.predictionCardCloaked}`}
              >
                <span className={styles.predictionKind}>
                  After (FGSM cloaked PNG)
                </span>
                <div className={styles.predictionMain}>
                  <span className={styles.predictionLabel}>
                    {cloakedPrediction.label}
                  </span>
                  <span className={`${styles.predictionScore} mono`}>
                    {formatConfidence(cloakedPrediction.confidence)}
                  </span>
                </div>
                <div className={styles.barTrack} aria-hidden="true">
                  <div
                    className={styles.barFillCloaked}
                    style={{ transform: `scaleX(${cloakedScale})` }}
                  />
                </div>
              </div>
            </div>

            <p className={styles.takeaway}>
              To a human viewer, the original and cloaked halves look visually
              identical. To the target ResNet-18 classifier, the perturbation
              breaks the feature signal and flips the top prediction.
            </p>

            <div className={styles.liveActions}>
              <Button
                onClick={handleRunLiveCloak}
                loading={isCloaking}
                disabled={isSampleMissing}
              >
                {isCloaking ? "Running /api/cloak" : "Run live cloak on sample"}
              </Button>
              <Button href="/protect" variant="secondary">
                Upload your own photo
              </Button>
            </div>

            {cloakError ? (
              <div style={{ marginTop: "var(--space-4)" }}>
                <ErrorMessage
                  title="Could not cloak sample"
                  message={cloakError}
                />
              </div>
            ) : null}
          </Card>
        </section>
      </div>
    </div>
  );
}
