import { useEffect, useRef, useState } from "react";
import { FINISH_BY_ID } from "../furnitureCatalog";
import {
  canMoveLayer,
  getCatalogName,
  getDisplayName,
  getLayerTypeLabel,
} from "../layerUtils";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsDownIcon,
  ChevronsUpIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  PencilIcon,
  TrashIcon,
  UnlockIcon,
} from "../../components/ui/Icons";

function ActionButton({ label, title, onClick, disabled = false, active = false, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title ?? label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta ${
        active
          ? "border-espresso bg-espresso text-ivory"
          : "border-transparent text-taupe hover:border-charcoal/12 hover:bg-white hover:text-charcoal"
      } disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-transparent disabled:hover:bg-transparent disabled:hover:text-taupe`}
    >
      {children}
    </button>
  );
}

export default function LayersPanel({
  items = [],
  canEdit = true,
  selectedId,
  onSelect,
  onRename,
  onToggleHidden,
  onToggleLocked,
  onMoveLayer,
  onDelete,
  onClose = null,
}) {
  const [editing, setEditing] = useState(null);
  const renameInputRef = useRef(null);
  const renameCancelledRef = useRef(false);

  useEffect(() => {
    if (!editing) return;
    const input = renameInputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [editing]);

  useEffect(() => {
    if (!editing) return;
    if (!items.some((item) => item.id === editing.id)) setEditing(null);
  }, [items, editing]);

  const startRename = (item) => {
    if (!canEdit) return;
    if (editing?.id === item.id) return;
    renameCancelledRef.current = false;
    setEditing({ id: item.id, value: getDisplayName(item) });
  };

  const commitRename = (rawValue) => {
    if (!editing) return;
    if (!canEdit) {
      setEditing(null);
      return;
    }
    if (renameCancelledRef.current) {
      renameCancelledRef.current = false;
      return;
    }
    const id = editing.id;
    setEditing(null);
    onRename(id, rawValue);
  };

  const cancelRename = () => {
    renameCancelledRef.current = true;
    setEditing(null);
  };

  const ordered = items
    .map((item, index) => ({ item, index }))
    .reverse();

  return (
    <section
      aria-label="Layers"
      data-can-edit={canEdit ? "true" : "false"}
      className="flex h-full min-h-0 flex-col bg-cream"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-charcoal/8 px-4 py-3">
        <div className="min-w-0">
          <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.15em] text-terracotta">
            Stack
          </p>
          <h3 className="mt-0.5 font-display text-[1.25rem] font-normal leading-none tracking-[-0.02em] text-charcoal">
            Layers
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-charcoal/10 bg-linen px-2 font-sans text-[0.68rem] font-semibold tabular-nums text-taupe"
            title={`${items.length} ${items.length === 1 ? "layer" : "layers"}`}
          >
            {items.length}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close layers panel"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-charcoal/10 text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {!canEdit && (
        <p
          data-testid="layers-view-only-note"
          className="shrink-0 border-b border-charcoal/8 bg-linen/60 px-4 py-2 font-sans text-[0.7rem] leading-snug text-taupe"
        >
          View only — select layers to inspect them. Order, visibility, locks and names can&rsquo;t
          be changed with your access.
        </p>
      )}

      {items.length === 0 ? (
        <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-4">
          <div className="rounded-xl border border-dashed border-charcoal/20 bg-linen/50 px-4 py-5 text-center">
            <p className="font-display text-lg font-normal leading-tight tracking-[-0.02em] text-charcoal">
              No layers <span className="italic text-terracotta">yet.</span>
            </p>
            <p className="mt-1.5 text-[0.78rem] leading-relaxed text-taupe">
              Pieces placed on the plan appear here in stacking order.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-center justify-between px-4 pb-1 pt-2.5 font-sans text-[0.66rem] font-semibold text-taupe/80">
            <span>Front</span>
            <span>Top of stack first</span>
          </div>
          <div className="editor-scroll min-h-0 flex-1 overflow-y-auto px-2.5 pb-2">
            <ul className="space-y-1.5">
              {ordered.map(({ item, index }) => {
                const name = getDisplayName(item);
                const catalogName = getCatalogName(item);
                const category = getLayerTypeLabel(item);
                const finish = FINISH_BY_ID[item.properties?.finish] ?? FINISH_BY_ID.linen;
                const selected = item.id === selectedId;
                const hidden = item.hidden === true;
                const locked = item.locked === true;
                const isEditing = editing?.id === item.id;
                const isFront = index === items.length - 1;
                const isBack = index === 0;
                const canFront = canMoveLayer(items, item.id, "front");
                const canForward = canMoveLayer(items, item.id, "forward");
                const canBackward = canMoveLayer(items, item.id, "backward");
                const canBack = canMoveLayer(items, item.id, "back");

                return (
                  <li
                    key={item.id}
                    className={`rounded-xl border transition-all duration-150 ${
                      selected
                        ? "border-terracotta/45 bg-parchment/60 shadow-[inset_3px_0_0_0_#b05f3c,0_6px_16px_-12px_rgba(39,34,29,0.4)]"
                        : "border-charcoal/8 bg-cream hover:border-charcoal/20 hover:bg-linen/60"
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2 px-2 py-2">
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-charcoal/10 bg-linen"
                        >
                          <span
                            className="block h-4 w-4 rounded-[4px] border border-charcoal/15"
                            style={{
                              backgroundColor: finish.primary,
                              boxShadow: `inset 0 -4px 0 0 ${finish.secondary}`,
                            }}
                          />
                        </span>
                        <input
                          ref={renameInputRef}
                          type="text"
                          maxLength={80}
                          value={editing.value}
                          aria-label={`Layer name for ${name}`}
                          onChange={(event) =>
                            setEditing((current) =>
                              current ? { ...current, value: event.target.value } : current,
                            )
                          }
                          onBlur={(event) => commitRename(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              event.currentTarget.blur();
                            } else if (event.key === "Escape") {
                              event.preventDefault();
                              event.stopPropagation();
                              cancelRename();
                              event.currentTarget.blur();
                            }
                          }}
                          className="h-8 min-w-0 flex-1 rounded-lg border border-terracotta/40 bg-white px-2 font-sans text-[0.78rem] font-medium text-charcoal focus:outline-none focus:ring-2 focus:ring-terracotta/15"
                        />
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => commitRename(editing.value)}
                          aria-label={`Save name for ${name}`}
                          title="Save name"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-espresso bg-espresso text-ivory transition-colors hover:border-terracotta hover:bg-terracotta"
                        >
                          <CheckIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 px-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onSelect(item.id)}
                            aria-label={`Select ${name}`}
                            aria-pressed={selected}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <span
                              aria-hidden="true"
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-charcoal/8 bg-linen ${
                                hidden ? "opacity-45" : ""
                              }`}
                            >
                              <span
                                className="block h-4 w-4 rounded-[4px] border border-charcoal/15"
                                style={{
                                  backgroundColor: finish.primary,
                                  boxShadow: `inset 0 -4px 0 0 ${finish.secondary}`,
                                }}
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block truncate font-sans text-[0.8rem] font-semibold leading-tight ${
                                  hidden ? "text-taupe line-through decoration-taupe/40" : "text-charcoal"
                                }`}
                              >
                                {name}
                              </span>
                              <span className="mt-0.5 block truncate font-sans text-[0.68rem] text-taupe">
                                {catalogName !== name ? `${catalogName} · ` : ""}
                                {category}
                                {isFront ? " · Front" : isBack ? " · Back" : ""}
                                {hidden ? " · Hidden" : ""}
                                {locked ? " · Locked" : ""}
                              </span>
                            </span>
                          </button>
                          {canEdit && (
                            <ActionButton
                              label={`Remove ${name}`}
                              title="Delete layer"
                              onClick={() => onDelete(item.id)}
                              disabled={locked}
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </ActionButton>
                          )}
                        </div>

                        {canEdit && (
                          <div className="mt-1 flex items-center justify-end gap-0.5 pb-1.5 pl-2 pr-1">
                          <div className="flex shrink-0 items-center gap-0.5">
                            <ActionButton
                              label={`Bring ${name} to front`}
                              title="Bring to front"
                              onClick={() => onMoveLayer(item.id, "front")}
                              disabled={!canFront}
                            >
                              <ChevronsUpIcon className="h-3.5 w-3.5" />
                            </ActionButton>
                            <ActionButton
                              label={`Bring ${name} forward`}
                              title="Bring forward"
                              onClick={() => onMoveLayer(item.id, "forward")}
                              disabled={!canForward}
                            >
                              <ChevronUpIcon className="h-3.5 w-3.5" />
                            </ActionButton>
                            <ActionButton
                              label={`Send ${name} backward`}
                              title="Send backward"
                              onClick={() => onMoveLayer(item.id, "backward")}
                              disabled={!canBackward}
                            >
                              <ChevronDownIcon className="h-3.5 w-3.5" />
                            </ActionButton>
                            <ActionButton
                              label={`Send ${name} to back`}
                              title="Send to back"
                              onClick={() => onMoveLayer(item.id, "back")}
                              disabled={!canBack}
                            >
                              <ChevronsDownIcon className="h-3.5 w-3.5" />
                            </ActionButton>
                            <ActionButton
                              label={hidden ? `Show ${name}` : `Hide ${name}`}
                              title={hidden ? "Show layer" : "Hide layer"}
                              onClick={() => onToggleHidden(item.id)}
                              active={hidden}
                            >
                              {hidden ? (
                                <EyeOffIcon className="h-3.5 w-3.5" />
                              ) : (
                                <EyeIcon className="h-3.5 w-3.5" />
                              )}
                            </ActionButton>
                            <ActionButton
                              label={locked ? `Unlock ${name}` : `Lock ${name}`}
                              title={locked ? "Unlock layer" : "Lock layer"}
                              onClick={() => onToggleLocked(item.id)}
                              active={locked}
                            >
                              {locked ? (
                                <LockIcon className="h-3.5 w-3.5" />
                              ) : (
                                <UnlockIcon className="h-3.5 w-3.5" />
                              )}
                            </ActionButton>
                            <ActionButton
                              label={`Rename ${name}`}
                              title="Rename layer"
                              onClick={() => startRename(item)}
                            >
                              <PencilIcon className="h-3.5 w-3.5" />
                            </ActionButton>
                          </div>
                        </div>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 px-1.5 text-center font-sans text-[0.66rem] font-semibold text-taupe/70">
              Back
            </p>
          </div>
        </>
      )}
    </section>
  );
}
