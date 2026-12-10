"use client";

import { useEffect, useRef, useState } from "react";
import {
  Button,
  Card,
  ErrorMessage,
  ImageDropzone,
  Spinner,
  StatusBadge,
  verifyImage,
  type VerifyResponse,
} from "@/components";
import { formatTimestamp } from "@/components/format";
import styles from "./page.module.css";

type VerifyStatus = "idle" | "checking" | "done" | "error";

export default function VerifyPage() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<VerifyStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResponse | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleFileSelect = (nextFile: File | null) => {
    abortRef.current?.abort();
    setFile(nextFile);
    setStatus("idle");
    setErrorMessage(null);
    setResult(null);
  };

  const handleVerify = async () => {
    if (!file) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("checking");
    setErrorMessage(null);
    setResult(null);

    try {
      const response = await verifyImage(file, controller.signal);
      if (controller.signal.aborted) return;
      setResult(response);
      setStatus("done");
    } catch (error) {
      if (controller.signal.aborted) {
        setStatus("idle");
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to query the consent registry."
      );
      setStatus("error");
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setStatus("idle");
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Verify an image</h1>
        <p className={styles.subtitle}>
          Upload an image file to compute its SHA-256 digest and check whether
          an owner registered a do-not-train consent record on-chain.
        </p>
      </header>

      <Card padding="lg" className={styles.lookupPanel}>
        <ImageDropzone
          file={file}
          onFileSelect={handleFileSelect}
          label="Image to verify"
          helperText="Upload the exact cloaked PNG file. Recompression or resizing alters the byte hash."
          disabled={status === "checking"}
        />

        <div className={styles.actionRow}>
          <Button
            onClick={handleVerify}
            disabled={!file || status === "checking"}
            loading={status === "checking"}
          >
            {status === "checking" ? "Checking registry" : "Check registry"}
          </Button>

          {status === "checking" ? (
            <Button variant="ghost" onClick={handleCancel}>
              Cancel
            </Button>
          ) : null}

          {status === "checking" ? (
            <Spinner size="sm" label="Querying ConsentRegistry contract..." />
          ) : null}
        </div>
      </Card>

      {status === "error" && errorMessage ? (
        <ErrorMessage
          title="Verification lookup failed"
          message={errorMessage}
          onRetry={handleVerify}
        />
      ) : null}

      {status === "done" && result ? (
        result.registered ? (
          <Card tone="verified" padding="lg" aria-live="polite">
            <div className={styles.verdictHeader}>
              <div className={styles.verdictTitleWrap}>
                <svg
                  className={styles.sealIconVerified}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  aria-hidden="true"
                >
                  <path d="M12 3L4.5 6.5V11.8C4.5 16.4 7.7 20.1 12 21.3C16.3 20.1 19.5 16.4 19.5 11.8V6.5L12 3Z" />
                  <path d="M9 12.2L11.1 14.3L15.4 9.8" />
                </svg>
                <h2 className={styles.verdictHeading}>
                  Consent record registered
                </h2>
              </div>

              <div className={styles.badgeGroup}>
                <StatusBadge tone="verified">Do not train</StatusBadge>
                {result.isMock ? (
                  <StatusBadge tone="warning">
                    Simulated response (backend offline)
                  </StatusBadge>
                ) : null}
              </div>
            </div>

            <div className={styles.verdictBody}>
              <p className={styles.note}>
                This exact image hash has an active non-consent record on the
                ConsentRegistry smart contract.
              </p>

              <dl className={styles.recordGrid}>
                {result.hash ? (
                  <div className={styles.recordItem}>
                    <dt>Image SHA-256</dt>
                    <dd className="mono">{result.hash}</dd>
                  </div>
                ) : null}
                <div className={styles.recordItem}>
                  <dt>Registered owner</dt>
                  <dd className="mono">{result.owner ?? "Unavailable"}</dd>
                </div>
                <div className={styles.recordItem}>
                  <dt>Registered at</dt>
                  <dd>{formatTimestamp(result.timestamp)}</dd>
                </div>
              </dl>
            </div>
          </Card>
        ) : (
          <Card tone="warn" padding="lg" aria-live="polite">
            <div className={styles.verdictHeader}>
              <div className={styles.verdictTitleWrap}>
                <svg
                  className={styles.sealIconMissing}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8V12.5" />
                  <circle cx="12" cy="16" r="0.6" fill="currentColor" />
                </svg>
                <h2 className={styles.verdictHeading}>
                  No consent record found
                </h2>
              </div>

              <div className={styles.badgeGroup}>
                <StatusBadge tone="warning">Not registered</StatusBadge>
                {result.isMock ? (
                  <StatusBadge tone="warning">
                    Simulated response (backend offline)
                  </StatusBadge>
                ) : null}
              </div>
            </div>

            <div className={styles.verdictBody}>
              <p className={styles.note}>
                No on-chain entry matched this image&apos;s SHA-256 bytes. If
                the photo was re-encoded as JPEG, resized, or cropped after
                cloaking, its byte hash will differ from the registered PNG.
              </p>

              <div className={styles.nextActions}>
                <Button href="/protect" variant="secondary">
                  Protect and register this photo
                </Button>
              </div>
            </div>
          </Card>
        )
      ) : null}
    </div>
  );
}
