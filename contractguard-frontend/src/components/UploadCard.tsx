import { useId, useRef, useState } from "react";
import type { DragEvent } from "react";
import { formatFileSize } from "../lib/report";
import {
  Button,
  CloseIcon,
  cx,
  FileIcon,
  IconButton,
  SectionHeader,
  Sheet,
  SignHere,
  UploadIcon,
} from "../design-system";

interface UploadCardProps {
  file: File | null;
  loading: boolean;
  onSelect: (file: File | null) => void;
  onAnalyze: () => void;
}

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
    <Sheet
      as="section"
      elevation="raised"
      padding="lg"
      className="upload-card ds-enter"
      aria-labelledby="upload-title"
    >
      <SectionHeader
        id="upload-title"
        size="card"
        title="Upload a contract"
        subtitle="Choose one contract at a time. We'll pull out the key terms, flag the renewal deadline and list every risk we find."
      />

      <label
        htmlFor={inputId}
        className={cx("dropzone", dragging && "is-dragging", loading && "is-disabled")}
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
          <div className="file-chip ds-enter-fast" key={file.name}>
            <span className="file-chip-icon">
              <FileIcon size={18} />
            </span>
            <span className="file-chip-text">
              <span className="file-chip-name" title={file.name}>
                {file.name}
              </span>
              <span className="file-chip-size">{formatFileSize(file.size)}</span>
            </span>
            <IconButton label={`Remove ${file.name}`} onClick={clearFile} disabled={loading}>
              <CloseIcon size={16} />
            </IconButton>
          </div>
        ) : (
          <p className="upload-empty">No file chosen yet.</p>
        )}

        <SignHere label="START HERE" show={Boolean(file) && !loading}>
          <Button
            variant="primary"
            size="lg"
            block
            onClick={onAnalyze}
            disabled={!file}
            loading={loading}
          >
            {loading ? "Analyzing…" : "Analyze contract"}
          </Button>
        </SignHere>
      </div>

      <p className="upload-note">
        Your file is read on the ContractGuard server and deleted right after. The summary and
        risks are saved to your private history, which only you can see.
      </p>
    </Sheet>
  );
}
