import { useEffect, useRef, useState } from "react";
import { ApiError, modelsApi } from "../../lib/api";
import { formatBytes } from "../../lib/format";
import {
  modelFormatFromFilename,
  normalizedModelName,
  validateModelName,
  validateSelectedModelFile,
} from "../../lib/modelValidation";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import Button from "../ui/Button";
import { TextField } from "../ui/FormField";
import {
  CheckCircleIcon,
  CloseIcon,
  EyeIcon,
  UploadIcon,
} from "../ui/Icons";

const DROP_ZONE_BASE =
  "flex w-full flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terracotta sm:px-8 sm:py-10";

export default function UploadModelDialog({
  onClose,
  onUploaded,
  onPreview,
  limits,
  usage,
}) {
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);

  const [file, setFile] = useState(null);
  const [name, setName] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [phase, setPhase] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [fileError, setFileError] = useState("");
  const [nameError, setNameError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [uploadedModel, setUploadedModel] = useState(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const uploading = phase === "uploading";
  const success = phase === "success";
  const maxUploadBytes = limits?.maxUploadBytes ?? null;
  const limitReached =
    Number.isFinite(limits?.maxModels) &&
    Number.isFinite(usage?.modelCount) &&
    usage.modelCount >= limits.maxModels;
  const storageFull =
    Number.isFinite(limits?.maxStorageBytes) &&
    Number.isFinite(usage?.totalBytes) &&
    usage.totalBytes >= limits.maxStorageBytes;
  const uploadsBlocked = limitReached || storageFull;
  const format = file ? modelFormatFromFilename(file.name) : null;

  const chooseFile = (nextFile) => {
    if (!nextFile || uploading || success || uploadsBlocked) return;
    const validationError = validateSelectedModelFile(nextFile, maxUploadBytes);
    setErrorMessage("");
    setProgress(0);
    setPhase("idle");
    if (validationError) {
      setFile(null);
      setFileError(validationError);
      return;
    }
    setFileError("");
    setFile(nextFile);
  };

  const handleFileInput = (event) => {
    const selected = event.target.files?.[0];
    chooseFile(selected);
    event.target.value = "";
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (uploading || success || uploadsBlocked) return;
    event.dataTransfer.dropEffect = "copy";
    setDragActive(true);
  };

  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setDragActive(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    if (uploading || success || uploadsBlocked) return;
    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) chooseFile(droppedFile);
  };

  const handleDropZoneKeyDown = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (uploading || success || uploadsBlocked) return;
    inputRef.current?.click();
  };

  const handleRemoveFile = () => {
    if (uploading) return;
    setFile(null);
    setFileError("");
    setErrorMessage("");
    setProgress(0);
    setPhase("idle");
    inputRef.current?.focus();
  };

  const resetForAnother = () => {
    setFile(null);
    setName("");
    setDragActive(false);
    setPhase("idle");
    setProgress(0);
    setFileError("");
    setNameError("");
    setErrorMessage("");
    setUploadedModel(null);
  };

  const handleClose = () => {
    if (uploading) return;
    onClose();
  };

  const handleCancelUpload = () => {
    abortRef.current?.abort();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (uploading || success || uploadsBlocked) return;

    const selectedError = validateSelectedModelFile(file, maxUploadBytes);
    if (selectedError) {
      setFileError(selectedError);
      return;
    }
    setFileError("");

    const trimmedName = normalizedModelName(name);
    if (trimmedName) {
      const validationError = validateModelName(trimmedName);
      if (validationError) {
        setNameError(validationError);
        return;
      }
    }
    setNameError("");
    setErrorMessage("");
    setProgress(0);
    setPhase("uploading");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await modelsApi.upload(file, {
        name: trimmedName,
        onProgress: (nextProgress) => {
          if (mountedRef.current) setProgress(nextProgress.percent);
        },
        signal: controller.signal,
      });

      if (!mountedRef.current) return;
      setProgress(100);
      setPhase("success");
      setUploadedModel(data.model);
      onUploaded?.(data.model);
    } catch (error) {
      if (!mountedRef.current) return;
      if (error instanceof ApiError && error.code === "UPLOAD_ABORTED") {
        setPhase("idle");
        setProgress(0);
        return;
      }
      setPhase("error");
      setProgress(0);
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
        if (error.errors?.name) setNameError(error.errors.name);
      } else {
        setErrorMessage("We couldn't upload this model just now. Please try again.");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  if (success && uploadedModel) {
    return (
      <Dialog onClose={handleClose} labelledBy="upload-model-title">
        <div role="status" aria-live="polite" data-testid="upload-success">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-terracotta/25 bg-terracotta/[0.07] text-terracotta">
            <CheckCircleIcon className="h-5 w-5" />
          </span>
          <Eyebrow className="mt-5">Model uploaded</Eyebrow>
          <h2
            id="upload-model-title"
            className="mt-4 pr-8 break-words font-display text-[2.15rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
          >
            It&rsquo;s on your <span className="italic text-terracotta">shelf.</span>
          </h2>
          <p className="mt-3 max-w-sm text-[0.9rem] leading-relaxed text-taupe">
            <span className="font-medium text-charcoal">{uploadedModel.name}</span> is ready to
            preview in My Models. Your original file stays unchanged.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-charcoal/10 bg-cream px-4 py-3.5 font-sans text-xs">
            <div>
              <dt className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-taupe/80">
                Format
              </dt>
              <dd className="mt-1 font-medium text-charcoal">
                {uploadedModel.format.toUpperCase()}
              </dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-taupe/80">
                File size
              </dt>
              <dd className="mt-1 font-medium text-charcoal">
                {formatBytes(uploadedModel.sizeBytes)}
              </dd>
            </div>
          </dl>
          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={resetForAnother}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Upload another
            </button>
            <Button
              onClick={() => {
                onClose();
                onPreview?.(uploadedModel);
              }}
              icon={<EyeIcon className="h-4 w-4" />}
            >
              Preview model
            </Button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog onClose={handleClose} disableClose={uploading} labelledBy="upload-model-title">
      <form onSubmit={handleSubmit} noValidate>
        <Eyebrow>Custom 3D model</Eyebrow>
        <h2
          id="upload-model-title"
          className="mt-4 pr-10 font-display text-[2.15rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
        >
          Bring a piece <span className="italic text-terracotta">to life.</span>
        </h2>
        <p className="mt-3 max-w-md text-[0.9rem] leading-relaxed text-taupe">
          Upload a self-contained <span className="font-medium text-charcoal">.glb</span> or{" "}
          <span className="font-medium text-charcoal">.gltf</span> file. Buffers and images must
          be embedded inside the file&mdash;separate <code className="text-charcoal">.bin</code>{" "}
          or texture files aren&rsquo;t loaded.
        </p>

        {Number.isFinite(limits?.maxUploadBytes) && (
          <p className="mt-3 font-sans text-[0.74rem] font-medium text-taupe">
            Up to {formatBytes(limits.maxUploadBytes)} per file
            {Number.isFinite(limits?.maxModels)
              ? ` \u00b7 ${usage?.modelCount ?? 0} of ${limits.maxModels} models used`
              : ""}
          </p>
        )}

        {uploadsBlocked && (
          <div
            role="status"
            data-testid="upload-limit-notice"
            className="mt-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
          >
            {limitReached
              ? `You've reached the ${limits.maxModels}-model library limit. Delete a model before uploading another.`
              : "Your model storage allowance is full. Delete a model to free space before uploading another."}
          </div>
        )}

        <div className="mt-6">
          <input
            ref={inputRef}
            id="model-file-input"
            type="file"
            accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
            className="sr-only"
            tabIndex={-1}
            data-testid="model-file-input"
            onChange={handleFileInput}
            disabled={uploading || uploadsBlocked}
          />

          <div
            role="button"
            tabIndex={uploading || success || uploadsBlocked ? -1 : 0}
            aria-label={
              file ? `Replace selected model file ${file.name}` : "Choose a .glb or .gltf model file"
            }
            aria-disabled={uploading || uploadsBlocked}
            data-testid="model-dropzone"
            data-drag-active={dragActive ? "true" : "false"}
            onClick={() => {
              if (!uploading && !uploadsBlocked) inputRef.current?.click();
            }}
            onKeyDown={handleDropZoneKeyDown}
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`${DROP_ZONE_BASE} ${
              dragActive
                ? "border-terracotta bg-terracotta/[0.06]"
                : "border-charcoal/20 bg-parchment/60 hover:border-charcoal/45 hover:bg-parchment"
            } ${uploadsBlocked || uploading ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-charcoal/12 bg-cream text-charcoal">
              <UploadIcon className="h-5 w-5" />
            </span>
            <span className="mt-4 font-display text-[1.3rem] font-normal leading-tight tracking-[-0.02em] text-charcoal">
              {dragActive ? "Drop your model here" : "Drag a model here, or browse"}
            </span>
            <span className="mt-2 font-sans text-[0.72rem] font-medium text-taupe">
              Self-contained .glb or .gltf only
            </span>
          </div>

          {fileError && (
            <p
              id="model-file-error"
              role="alert"
              data-testid="model-file-error"
              className="mt-2 rounded-lg bg-terracotta/[0.07] px-3 py-2 font-sans text-[0.78rem] leading-relaxed text-terracotta"
            >
              {fileError}
            </p>
          )}

          {file && (
            <div
              className="mt-4 flex items-center gap-3.5 rounded-xl border border-charcoal/10 bg-cream px-3.5 py-3"
              data-testid="upload-selected-file"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-charcoal/10 bg-parchment font-sans text-[0.68rem] font-bold uppercase tracking-[0.08em] text-charcoal">
                {format === "glb" ? "GLB" : "GLTF"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.86rem] font-medium text-charcoal" title={file.name}>
                  {file.name}
                </p>
                <p className="mt-0.5 font-sans text-[0.72rem] text-taupe">
                  {formatBytes(file.size)} &middot; {format?.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRemoveFile}
                disabled={uploading}
                aria-label="Remove selected file"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-charcoal/12 text-taupe transition-colors hover:bg-espresso hover:text-ivory disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <TextField
          id="model-upload-name"
          label="Display name (optional)"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (nameError) setNameError("");
          }}
          error={nameError}
          hint="Leave blank to use the file name. Up to 80 characters."
          maxLength={80}
          autoComplete="off"
          disabled={uploading}
          className="mt-6"
          inputClassName="!mt-1"
        />

        {uploading && (
          <div className="mt-5" data-testid="upload-progress">
            <div className="flex items-center justify-between font-sans text-[0.74rem] font-medium text-taupe">
              <span className="truncate">Uploading {file?.name}</span>
              <span aria-live="polite" className="font-semibold text-charcoal">{progress}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Model upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-charcoal/10"
            >
              <div
                className="h-full bg-terracotta transition-[width] duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            data-testid="upload-error"
            className="mt-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          {uploading ? (
            <button
              type="button"
              onClick={handleCancelUpload}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white"
            >
              Cancel upload
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white"
            >
              Cancel
            </button>
          )}
          <Button
            type="submit"
            loading={uploading}
            disabled={!file || uploading || uploadsBlocked}
            icon={<UploadIcon className="h-4 w-4" />}
          >
            {uploading ? "Uploading\u2026" : phase === "error" ? "Try upload again" : "Upload model"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
