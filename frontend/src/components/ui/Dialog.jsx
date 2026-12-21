import { useEffect, useRef } from "react";
import { CloseIcon } from "./Icons";

export default function Dialog({
  children,
  onClose,
  labelledBy,
  disableClose = false,
  initialFocusRef = null,
  dialogClassName = "w-[calc(100%-2rem)] max-w-lg",
  bodyClassName = "relative p-7 sm:p-9",
}) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
  }, [onClose, disableClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (!dialog.open) dialog.showModal();
    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    }

    const handleCancel = (event) => {
      event.preventDefault();
      if (!disableCloseRef.current) onCloseRef.current?.();
    };

    const handleClick = (event) => {
      if (event.target === dialog && !disableCloseRef.current) {
        onCloseRef.current?.();
      }
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("click", handleClick);

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("click", handleClick);
      if (dialog.open) dialog.close();
    };
    // The dialog is mounted only while open; callbacks are read through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className={`studio-dialog m-auto ${dialogClassName} border border-white/70 p-0 text-charcoal`}
    >
      <div className={bodyClassName}>
        <button
          type="button"
          onClick={onClose}
          disabled={disableClose}
          aria-label="Close dialog"
          className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-charcoal/10 bg-white/80 text-taupe transition-all duration-200 hover:border-charcoal hover:bg-espresso hover:text-ivory disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
