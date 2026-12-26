import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getCatalogDimensions, searchFurniture } from "../editor/editorUtils";
import {
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES as CATEGORIES,
  getCategoryName,
} from "../editor/furnitureCatalog";
import { formatBytes, formatDate } from "../lib/format";
import FurnitureThumbnail from "../editor/components/FurnitureThumbnail";
import { PlusIcon, SearchIcon } from "../components/ui/Icons";
import { formatMoney, unitLabel } from "./constants";
import {
  FP_BTN,
  FP_BTN_OUTLINE,
  FP_INPUT,
  InlineNote,
  PanelHeading,
} from "./ui";

// Doors and windows are openings in the floor plan, so only furniture entries
// are offered in this placement library.
const FURNITURE_ONLY = (FURNITURE_CATALOG ?? []).filter(
  (entry) => entry && entry.kind === "furniture",
);

export default function LibraryPanel({
  plan,
  canEdit = true,
  selectedRoom,
  models,
  modelsLoading,
  modelsError,
  onRetryModels,
  onAddBuiltin,
  onAddCustom,
  onOpenModelsTab,
}) {
  const [tab, setTab] = useState("furniture");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const unit = plan.unit;
  const normalized = query.trim().toLowerCase();

  const visibleFurniture = useMemo(() => {
    return searchFurniture(query, category).filter((entry) => entry.kind === "furniture");
  }, [category, query]);

  const visibleModels = useMemo(() => {
    if (!normalized) return models ?? [];
    return (models ?? []).filter((model) => model.name.toLowerCase().includes(normalized));
  }, [models, normalized]);

  const categories = useMemo(() => {
    const known = new Map(CATEGORIES.map((entry) => [entry.id, entry.name]));
    const ids = new Set(FURNITURE_ONLY.map((entry) => entry.category));
    return [...ids].map((id) => ({ id, name: known.get(id) ?? getCategoryName(id) }));
  }, []);

  const roomLabel = selectedRoom?.name ?? null;

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="library-panel"
      data-can-edit={canEdit ? "true" : "false"}
    >
      <PanelHeading eyebrow="Place objects" title="Library" />

      {!canEdit && (
        <InlineNote testId="library-view-only-note">
          View only — you can browse furniture and models, but placing objects needs edit access.
        </InlineNote>
      )}

      <div
        className="flex rounded-xl border border-charcoal/8 bg-linen p-1"
        role="tablist"
        aria-label="Object library"
      >
        {[
          ["furniture", "Furniture"],
          ["models", "My Models"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            data-testid={`library-tab-${id}`}
            onClick={() => {
              setTab(id);
              setQuery("");
            }}
            className={`h-9 flex-1 rounded-lg font-sans text-[0.78rem] font-semibold transition-all duration-200 ${
              tab === id
                ? "bg-cream text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.08)]"
                : "text-taupe hover:text-charcoal"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "models" && onOpenModelsTab && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.76rem] text-taupe">
          <span>Uploaded .glb and .gltf files from your private library.</span>
          {canEdit && (
            <Link
              to="/models"
              className="font-sans text-[0.76rem] font-semibold text-terracotta underline-offset-4 hover:underline"
              onClick={onOpenModelsTab}
            >
              Manage models
            </Link>
          )}
        </div>
      )}

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
        <input
          type="search"
          data-testid="library-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tab === "furniture" ? "Search furniture" : "Search your models"}
          aria-label={tab === "furniture" ? "Search furniture" : "Search your models"}
          className={`${FP_INPUT} pl-9`}
        />
      </div>

      {!roomLabel ? (
        <InlineNote tone="warning" testId="library-room-warning">
          Select a room on the plan first. New pieces are placed inside the selected room and must
          fit within its walls.
        </InlineNote>
      ) : (
        <p className="text-[0.78rem] leading-relaxed text-taupe" data-testid="library-target-room">
          Placing into <span className="font-semibold text-charcoal">{roomLabel}</span>
          {unit === "ft" ? " (sizes shown in feet)" : " (sizes shown in metres)"}.
        </p>
      )}

      {tab === "furniture" ? (
        <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Furniture categories">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={`rounded-full border px-3 py-1.5 font-sans text-[0.74rem] font-semibold transition-colors ${
                category === "all"
                  ? "border-espresso bg-espresso text-ivory"
                  : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/30 hover:text-charcoal"
              }`}
            >
              All
            </button>
            {categories.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCategory(entry.id)}
                aria-pressed={category === entry.id}
                className={`rounded-full border px-3 py-1.5 font-sans text-[0.74rem] font-semibold transition-colors ${
                  category === entry.id
                    ? "border-espresso bg-espresso text-ivory"
                    : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/30 hover:text-charcoal"
                }`}
              >
                {entry.name}
              </button>
            ))}
          </div>

          {visibleFurniture.length === 0 ? (
            <p className="rounded-xl border border-dashed border-charcoal/20 bg-linen/50 px-3 py-5 text-center text-[0.8rem] text-taupe">
              No furniture matches &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul className="space-y-2" data-testid="furniture-library-list">
              {visibleFurniture.map((entry) => {
                const dims = getCatalogDimensions(entry, unit);
                return (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 rounded-xl border border-charcoal/8 bg-cream px-3 py-2.5 transition-all duration-200 hover:border-charcoal/20 hover:shadow-[0_8px_20px_-16px_rgba(39,34,29,0.4)]"
                  >
                    <span
                      className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-charcoal/8 bg-linen"
                      aria-hidden="true"
                    >
                      <span className="inline-flex shrink-0 scale-[0.75]">
                        <FurnitureThumbnail type={entry.id} finish={entry.defaultFinish} />
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-sans text-[0.82rem] font-semibold text-charcoal">
                        {entry.name}
                      </span>
                      <span
                        className="mt-0.5 block truncate font-sans text-[0.72rem] text-taupe"
                        title={`${getCategoryName(entry.category)} furniture${
                          entry.materials?.length ? ` · ${entry.materials.join(", ")}` : ""
                        }`}
                      >
                        {dims.width} &times; {dims.height} {unitLabel(unit)}
                      </span>
                      <span className="mt-0.5 block truncate font-sans text-[0.68rem] font-medium text-taupe">
                        {entry.style ?? "Contemporary"}
                        {typeof entry.price === "number"
                          ? ` · ${formatMoney(entry.price, "INR")}`
                          : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      data-testid={`add-builtin-${entry.id}`}
                      disabled={!canEdit || !selectedRoom}
                      onClick={() => onAddBuiltin(entry.id)}
                      aria-label={`Add ${entry.name}${selectedRoom ? ` to ${selectedRoom.name}` : ""}`}
                      className={`${FP_BTN_OUTLINE} h-8 shrink-0 rounded-lg px-2.5`}
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : modelsLoading ? (
        <div className="space-y-2" aria-busy="true" data-testid="models-in-library-loading">
          {[0, 1, 2].map((entry) => (
            <div key={entry} className="h-16 animate-pulse rounded-xl border border-charcoal/10 bg-parchment" />
          ))}
        </div>
      ) : modelsError ? (
        <div className="rounded-xl border border-terracotta/25 bg-terracotta/[0.05] p-3.5">
          <p role="alert" className="text-[0.8rem] leading-relaxed text-charcoal">
            {modelsError}
          </p>
          <button type="button" className={`${FP_BTN_OUTLINE} mt-3`} onClick={onRetryModels}>
            Try again
          </button>
        </div>
      ) : visibleModels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-charcoal/20 bg-linen/50 p-5 text-center" data-testid="models-in-library-empty">
          <p className="font-display text-[1.2rem] leading-tight text-charcoal">
            {models?.length ? "No models match that search." : "No uploaded models yet."}
          </p>
          <p className="mt-2 text-[0.78rem] leading-relaxed text-taupe">
            Upload a self-contained .glb or .gltf file in My Models, then return here to place it in
            any room.
          </p>
          <Link to="/models" className={`${FP_BTN} mt-4`}>
            Open My Models
          </Link>
        </div>
      ) : (
        <ul className="space-y-2" data-testid="models-library-list">
          {visibleModels.map((model) => (
            <li
              key={model.id}
              data-testid={`library-model-${model.id}`}
              data-model-id={model.id}
              data-model-name={model.name}
              className="flex items-center gap-3 rounded-xl border border-charcoal/8 bg-cream px-3 py-2.5 transition-all duration-200 hover:border-charcoal/20"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-charcoal/8 bg-gradient-to-br from-sand-light to-parchment font-sans text-[0.62rem] font-bold uppercase text-taupe"
                aria-hidden="true"
              >
                {model.format === "glb" ? "GLB" : "glTF"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-sans text-[0.82rem] font-semibold leading-tight text-charcoal">
                  {model.name}
                </span>
                <span className="mt-0.5 block truncate font-sans text-[0.72rem] text-taupe">
                  {formatBytes(model.sizeBytes)} &middot; {formatDate(model.createdAt)}
                </span>
              </span>
              <button
                type="button"
                data-testid={`place-model-${model.id}`}
                disabled={!canEdit || !selectedRoom}
                onClick={() => onAddCustom(model)}
                aria-label={`Place ${model.name}${selectedRoom ? ` in ${selectedRoom.name}` : ""}`}
                className={`${FP_BTN_OUTLINE} h-8 shrink-0 rounded-lg px-2.5`}
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Place
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
