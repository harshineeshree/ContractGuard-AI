import { useId, useRef, useState } from "react";
import type { DragEvent } from "react";
import { formatFileSize } from "../lib/report";
import { CloseIcon, FileIcon, UploadIcon } from "./Icons";

interface UploadCardProps {
  file: File | null;
  loading: boolean;
  onSelect: (file: File | null) => void;
  onAnalyze: () => void;
}

// True on the hosted demo (VITE_API_URL is set at build time). The demo
// does not store anything. Locally it is false, so the old wording stays.
const HOSTED_DEMO = Boolean(import.meta.env.VITE_API_URL);

export function UploadCard({ file, loading, onSelect, onAnalyze }: UploadCardProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const resetDrag = () => {
    dragDepth.current = 0;
    setDragging(false);
  };

  const handleDragEnter = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (loading) return;
    dragDepth.current += 1;
    setDragging(true);
  };

  const handleDragLeave = () => {
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) resetDrag();
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    resetDrag();
    if (loading) return;
    const dropped = event.dataTransfer.files[0];
    if (dropped) onSelect(dropped);
  };

  const clearFile = () => {
    onSelect(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <section className="card upload-card" aria-labelledby="upload-title">
      <div className="card-head">
        <h2 id="upload-title" className="card-title">
          Upload a contract
        </h2>
        <p className="card-subtitle">
          Choose one contract at a time. We'll pull out the key terms, flag the renewal deadline and
          list every risk we find.
        </p>
      </div>

      <label
        htmlFor={inputId}
        className={[
          "dropzone",
          dragging ? "is-dragging" : "",
          loading ? "is-disabled" : "",
        ].join(" ")}
        onDragEnter={handleDragEnter}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <span className="dropzone-icon">
          <UploadIcon size={24} />
        </span>
        <span className="dropzone-title">
          {dragging ? (
            "Drop the file to upload it"
          ) : (
            <>
              Drag a file here, or <span className="dropzone-link">browse</span>
            </>
          )}
        </span>
        <span className="dropzone-hint">PDF, DOCX or TXT · text-based files work best</span>
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          className="visually-hidden"
          disabled={loading}
          onChange={(event) => onSelect(event.target.files?.[0] ?? null)}
        />
      </label>

      <div className="upload-actions">
        {file ? (
          <div className="file-chip">
            <span className="file-chip-icon">
              <FileIcon size={18} />
            </span>
            <span className="file-chip-text">
              <span className="file-chip-name" title={file.name}>
                {file.name}
              </span>
              <span className="file-chip-size">{formatFileSize(file.size)}</span>
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={clearFile}
              disabled={loading}
              aria-label={`Remove ${file.name}`}
              title="Remove file"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        ) : (
          <p className="upload-empty">No file chosen yet.</p>
        )}

        <div className="sign">
          {file && !loading && (
            <span className="flag" aria-hidden="true">
              START HERE
            </span>
          )}
          <button
            type="button"
            className="button button--primary button--block"
            onClick={onAnalyze}
            disabled={!file || loading}
          >
            {loading && <span className="spinner" aria-hidden="true" />}
            {loading ? "Analyzing…" : "Analyze contract"}
          </button>
        </div>
      </div>

      <p className="upload-note">
        {HOSTED_DEMO
          ? "Your file is sent to the ContractGuard server for analysis. Nothing is stored: the file is deleted right after the analysis and the result is not saved."
          : "Your file is sent to your ContractGuard server for analysis, and the results are saved to your history."}
      </p>
    </section>
  );
}
