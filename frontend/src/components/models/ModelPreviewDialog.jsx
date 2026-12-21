import { useEffect, useState } from "react";
import { formatBytes, formatDate } from "../../lib/format";
import ModelPreviewStage from "../../customModels/ModelPreviewStage";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";

export default function ModelPreviewDialog({ model, onClose }) {
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <Dialog
      onClose={onClose}
      labelledBy="model-preview-title"
      dialogClassName="w-[calc(100%-1.5rem)] max-w-5xl"
      bodyClassName="relative flex flex-col"
    >
      <div className="border-b border-charcoal/8 px-5 py-4 pr-16 sm:px-7 sm:py-5 sm:pr-20">
        <Eyebrow>Model preview</Eyebrow>
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
          <h2
            id="model-preview-title"
            className="min-w-0 break-words font-display text-[1.6rem] font-normal leading-tight tracking-[-0.025em] text-charcoal sm:text-[1.9rem]"
          >
            {model.name}
          </h2>
          <p
            className="font-sans text-[0.74rem] font-medium text-taupe"
            data-testid="model-preview-meta"
          >
            {model.format.toUpperCase()} &middot; {formatBytes(model.sizeBytes)} &middot;{" "}
            {model.originalFilename}
          </p>
        </div>
      </div>

      <ModelPreviewStage
        model={model}
        reloadToken={reloadToken}
        onRetry={() => setReloadToken((token) => token + 1)}
        onClose={onClose}
      />

      <div className="flex flex-col gap-1.5 border-t border-charcoal/8 bg-cream px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-7">
        <p className="text-[0.78rem] leading-relaxed text-taupe">
          Rendered from your uploaded file. The original file is never modified.
        </p>
        <p className="shrink-0 font-sans text-[0.72rem] font-medium text-taupe">
          Uploaded {formatDate(model.createdAt)}
        </p>
      </div>
    </Dialog>
  );
}
