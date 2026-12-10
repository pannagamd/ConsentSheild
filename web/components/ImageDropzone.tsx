"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./Button";
import styles from "./ImageDropzone.module.css";

export interface ImageDropzoneProps {
  file: File | null;
  onFileSelect: (file: File | null) => void;
  label?: string;
  helperText?: string;
  disabled?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImageDropzone({
  file,
  onFileSelect,
  label = "Photo file",
  helperText = "PNG, JPEG, or WebP. Cloaked outputs are saved as lossless PNG to preserve the SHA-256 hash.",
  disabled = false,
}: ImageDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const handleCandidate = (candidate: File | undefined) => {
    if (!candidate) return;
    if (!candidate.type.startsWith("image/")) {
      setValidationError(
        "Please select a valid image file (PNG, JPEG, or WebP)."
      );
      return;
    }
    setValidationError(null);
    onFileSelect(candidate);
  };

  const clearSelection = () => {
    setValidationError(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onFileSelect(null);
  };

  return (
    <div className={styles.root}>
      <label htmlFor={inputId} className={styles.fieldLabel}>
        {label}
      </label>

      {file && previewUrl ? (
        <div className={styles.previewCard}>
          <div className={styles.previewFrame}>
            <img
              src={previewUrl}
              alt={`Selected photo preview: ${file.name}`}
              className={styles.previewImage}
            />
          </div>
          <div className={styles.metaRow}>
            <div className={styles.fileMeta}>
              <span className={styles.fileName}>{file.name}</span>
              <span className={`${styles.fileSize} mono`}>
                {formatBytes(file.size)} · {file.type || "image"}
              </span>
            </div>
            <Button
              variant="ghost"
              onClick={clearSelection}
              disabled={disabled}
            >
              Choose another
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={[
            styles.dropzone,
            isDragging ? styles.dropzoneActive : "",
            disabled ? styles.dropzoneDisabled : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            if (disabled) return;
            handleCandidate(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            className={styles.input}
            disabled={disabled}
            onChange={(event) => handleCandidate(event.target.files?.[0])}
          />
          <svg
            className={styles.icon}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 15L16.2 10.6L8 18" />
          </svg>
          <span className={styles.prompt}>
            Drop a photo here, or click to select a file
          </span>
          <span className={styles.hint}>{helperText}</span>
        </div>
      )}

      {validationError ? (
        <p className={styles.validationError} role="alert">
          {validationError}
        </p>
      ) : null}
    </div>
  );
}
