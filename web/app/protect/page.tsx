"use client";

import { useEffect, useRef, useState } from "react";
import {
  Button,
  Card,
  ErrorMessage,
  ImageDropzone,
  Spinner,
  StatusBadge,
  WalletError,
  cloakImage,
  registerConsent,
  type CloakResponse,
  type RegisterResponse,
} from "@/components";
import {
  deriveCloakedFilename,
  formatConfidence,
  formatTimestamp,
} from "@/components/format";
import styles from "./page.module.css";

type CloakStatus = "idle" | "processing" | "success" | "error";
type RegisterStatus = "idle" | "registering" | "registered" | "error";

const PROCESSING_STEPS = [
  "Sending photo to cloaking service",
  "Generating FGSM perturbation on ResNet-18",
  "Encoding lossless PNG and computing SHA-256",
] as const;

export default function ProtectPage() {
  const [file, setFile] = useState<File | null>(null);
  const [cloakStatus, setCloakStatus] = useState<CloakStatus>("idle");
  const [cloakError, setCloakError] = useState<string | null>(null);
  const [cloakResult, setCloakResult] = useState<CloakResponse | null>(null);
  const [activeStep, setActiveStep] = useState(0);

  const [registerStatus, setRegisterStatus] = useState<RegisterStatus>("idle");
  const [registerError, setRegisterError] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [receipt, setReceipt] = useState<RegisterResponse | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (cloakStatus !== "processing") {
      setActiveStep(0);
      return;
    }

    const firstTimer = setTimeout(() => setActiveStep(1), 900);
    const secondTimer = setTimeout(() => setActiveStep(2), 2400);

    return () => {
      clearTimeout(firstTimer);
      clearTimeout(secondTimer);
    };
  }, [cloakStatus]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleFileSelect = (nextFile: File | null) => {
    abortRef.current?.abort();
    setFile(nextFile);
    setCloakStatus("idle");
    setCloakError(null);
    setCloakResult(null);
    setRegisterStatus("idle");
    setRegisterError(null);
    setReceipt(null);
    setCopiedHash(false);
  };

  const handleCloak = async () => {
    if (!file) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setCloakStatus("processing");
    setCloakError(null);
    setCloakResult(null);
    setRegisterStatus("idle");
    setRegisterError(null);
    setReceipt(null);
    setCopiedHash(false);

    try {
      const response = await cloakImage(file, controller.signal);
      if (controller.signal.aborted) return;
      setCloakResult(response);
      setCloakStatus("success");
    } catch (error) {
      if (controller.signal.aborted) {
        setCloakStatus("idle");
        return;
      }
      setCloakError(
        error instanceof Error
          ? error.message
          : "Unable to generate cloaked image."
      );
      setCloakStatus("error");
    }
  };

  const handleCancelCloak = () => {
    abortRef.current?.abort();
    setCloakStatus("idle");
  };

  const handleCopyHash = async () => {
    if (!cloakResult?.hash) return;
    try {
      await navigator.clipboard.writeText(cloakResult.hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      setCopiedHash(false);
    }
  };

  const handleRegister = async () => {
    if (!cloakResult?.hash) return;

    setRegisterStatus("registering");
    setRegisterError(null);

    try {
      const result = await registerConsent(cloakResult.hash);
      setReceipt(result);
      setRegisterStatus("registered");
    } catch (error) {
      if (error instanceof WalletError) {
        const titleMap: Record<WalletError["code"], string> = {
          NO_WALLET: "No wallet installed",
          USER_REJECTED: "Wallet request rejected",
          WRONG_CHAIN: "Wrong network selected",
          TX_FAILED: "Transaction failed",
          TIMEOUT: "Confirmation timed out",
          PROVIDER_ERROR: "Wallet error",
        };
        setRegisterError({
          title: titleMap[error.code],
          message: error.message,
        });
      } else {
        setRegisterError({
          title: "Registration failed",
          message:
            error instanceof Error
              ? error.message
              : "Unable to register consent record on-chain.",
        });
      }
      setRegisterStatus("error");
    }
  };

  const originalScale = cloakResult
    ? Math.max(0.02, Math.min(1, cloakResult.original.confidence))
    : 0;
  const cloakedScale = cloakResult
    ? Math.max(0.02, Math.min(1, cloakResult.cloaked.confidence))
    : 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Protect a photo</h1>
        <p className={styles.subtitle}>
          Add an invisible FGSM perturbation against ResNet-18, download the
          lossless PNG, and register its SHA-256 hash on the consent contract.
        </p>
      </header>

      <div className={styles.workbench}>
        <section className={styles.column} aria-label="Photo upload and cloak">
          <ImageDropzone
            file={file}
            onFileSelect={handleFileSelect}
            label="Original photo"
            disabled={cloakStatus === "processing"}
          />

          <div className={styles.actionRow}>
            <Button
              onClick={handleCloak}
              disabled={!file || cloakStatus === "processing"}
              loading={cloakStatus === "processing"}
            >
              {cloakStatus === "processing" ? "Cloaking photo" : "Cloak photo"}
            </Button>

            {cloakStatus === "processing" ? (
              <Button variant="ghost" onClick={handleCancelCloak}>
                Cancel
              </Button>
            ) : null}
          </div>

          {cloakStatus === "processing" ? (
            <Card tone="subtle" className={styles.progressCard}>
              <div className={styles.progressHeader}>
                <Spinner label="Running adversarial cloak..." />
                <StatusBadge tone="neutral">Processing</StatusBadge>
              </div>
              <ol className={styles.progressSteps} aria-live="polite">
                {PROCESSING_STEPS.map((stepLabel, index) => {
                  const isDone = index < activeStep;
                  const isActive = index === activeStep;
                  return (
                    <li
                      key={stepLabel}
                      className={[
                        styles.progressStep,
                        isActive ? styles.progressStepActive : "",
                        isDone ? styles.progressStepDone : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <span className={styles.stepDot} aria-hidden="true" />
                      <span>{stepLabel}</span>
                    </li>
                  );
                })}
              </ol>
            </Card>
          ) : null}

          {cloakStatus === "error" && cloakError ? (
            <ErrorMessage
              title="Cloaking failed"
              message={cloakError}
              onRetry={handleCloak}
            />
          ) : null}
        </section>

        <section className={styles.column} aria-label="Cloak results and consent registration">
          {cloakStatus === "success" && cloakResult ? (
            <>
              <Card>
                <div className={styles.resultHeader}>
                  <span className={styles.sectionTitle}>
                    ResNet-18 prediction shift
                  </span>
                  {cloakResult.isMock ? (
                    <StatusBadge tone="warning">
                      Simulated response (backend offline)
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone="verified">Cloak generated</StatusBadge>
                  )}
                </div>

                <div className={styles.predictions}>
                  <div className={styles.predictionRow}>
                    <div className={styles.predictionTop}>
                      <span className={styles.predictionLabel}>Original</span>
                      <span className={`${styles.predictionScore} mono`}>
                        {cloakResult.original.label}{" "}
                        {formatConfidence(cloakResult.original.confidence)}
                      </span>
                    </div>
                    <div className={styles.barTrack} aria-hidden="true">
                      <div
                        className={styles.barFillOriginal}
                        style={{ transform: `scaleX(${originalScale})` }}
                      />
                    </div>
                  </div>

                  <div className={styles.predictionRow}>
                    <div className={styles.predictionTop}>
                      <span className={styles.predictionLabel}>Cloaked</span>
                      <span className={`${styles.predictionScore} mono`}>
                        {cloakResult.cloaked.label}{" "}
                        {formatConfidence(cloakResult.cloaked.confidence)}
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

                <div className={styles.cloakedBlock}>
                  <div className={styles.resultHeader}>
                    <span className={styles.sectionTitle}>
                      Cloaked PNG output
                    </span>
                    <a
                      href={cloakResult.imageUrl}
                      download={deriveCloakedFilename(file?.name)}
                      className={styles.downloadLink}
                    >
                      Download lossless PNG
                    </a>
                  </div>
                  <div className={styles.cloakedFrame}>
                    <img
                      src={cloakResult.imageUrl}
                      alt="Cloaked PNG output"
                      className={styles.cloakedImage}
                    />
                  </div>
                </div>

                <div className={styles.hashBlock}>
                  <span className={styles.sectionTitle}>
                    Cloaked image SHA-256 hash
                  </span>
                  <div className={styles.hashRow}>
                    <code className={`${styles.hashCode} mono`}>
                      {cloakResult.hash}
                    </code>
                    <Button variant="secondary" onClick={handleCopyHash}>
                      {copiedHash ? "Copied" : "Copy hash"}
                    </Button>
                  </div>
                </div>

                <div className={styles.registerArea}>
                  <Button
                    onClick={handleRegister}
                    loading={registerStatus === "registering"}
                    disabled={
                      registerStatus === "registering" ||
                      registerStatus === "registered"
                    }
                    fullWidth
                  >
                    {registerStatus === "registered"
                      ? "Consent registered"
                      : registerStatus === "registering"
                        ? "Registering on-chain"
                        : "Register consent"}
                  </Button>
                  {registerStatus === "registering" ? (
                    <p className={styles.registerHint} aria-live="polite">
                      Approve the network switch and transaction signature in
                      your browser wallet, then wait for confirmation.
                    </p>
                  ) : null}
                  {registerStatus === "error" && registerError ? (
                    <ErrorMessage
                      title={registerError.title}
                      message={registerError.message}
                      onRetry={handleRegister}
                    />
                  ) : null}
                </div>
              </Card>

              {registerStatus === "registered" && receipt ? (
                <Card tone="verified">
                  <div className={styles.resultHeader}>
                    <span className={styles.sectionTitle}>
                      On-chain consent receipt
                    </span>
                    {receipt.isMock ? (
                      <StatusBadge tone="warning">
                        Simulated receipt (backend offline)
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="verified">Registered</StatusBadge>
                    )}
                  </div>

                  <dl className={styles.receiptList}>
                    <div className={styles.receiptItem}>
                      <dt>Transaction hash</dt>
                      <dd className="mono">{receipt.txHash}</dd>
                    </div>
                    <div className={styles.receiptItem}>
                      <dt>Owner address</dt>
                      <dd className="mono">{receipt.owner}</dd>
                    </div>
                    <div className={styles.receiptItem}>
                      <dt>Block timestamp</dt>
                      <dd>{formatTimestamp(receipt.timestamp)}</dd>
                    </div>
                  </dl>
                </Card>
              ) : null}
            </>
          ) : (
            <Card tone="subtle" padding="lg" className={styles.emptyPanel}>
              <h2 className={styles.emptyTitle}>
                Cloaked output and consent receipt
              </h2>
              <p>
                Select a photo and run the cloak to inspect the before/after
                ResNet-18 predictions, copy the SHA-256 digest, and write a
                do-not-train record to the contract.
              </p>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
