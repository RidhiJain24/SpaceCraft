import { useId, useMemo, useRef, useState } from "react";
import {
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  FURNITURE_DRAG_TYPE,
  getCategoryName,
  isArchitectureCatalogItem,
} from "../furnitureCatalog";
import {
  formatNumber,
  getCatalogDimensions,
  searchFurniture,
  unitLabel,
} from "../editorUtils";
import FurnitureThumbnail from "./FurnitureThumbnail";
import { CloseIcon, PlusIcon, SearchIcon } from "../../components/ui/Icons";
import { formatMoney } from "../../floorplan/constants";

const CATEGORY_COUNTS = FURNITURE_CATALOG.reduce((counts, item) => {
  counts[item.category] = (counts[item.category] ?? 0) + 1;
  return counts;
}, {});

export default function FurnitureLibrary({
  unit,
  onAddItem,
  onDragStartItem,
  onDragEndItem,
  onClose = null,
  autoFocusSearch = false,
}) {
  const searchId = useId();
  const searchRef = useRef(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const filtered = useMemo(() => searchFurniture(query, category), [query, category]);
  const trimmedQuery = query.trim();
  const isFiltered = Boolean(trimmedQuery) || category !== "all";

  const resetFilters = () => {
    setQuery("");
    setCategory("all");
    searchRef.current?.focus();
  };

  const handleDragStart = (event, item) => {
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData(FURNITURE_DRAG_TYPE, item.id);
    event.dataTransfer.setData("text/plain", item.id);
    onDragStartItem(item.id);
  };

  const chipClass = (active) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-[0.74rem] font-semibold transition-colors duration-200 ${
      active
        ? "border-espresso bg-espresso text-ivory"
        : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/30 hover:text-charcoal"
    }`;

  return (
    <div className="flex h-full min-h-0 flex-col bg-cream">
      <div className="border-b border-charcoal/8 px-4 pb-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.15em] text-terracotta">
              Catalogue
            </p>
            <h2 className="mt-1 font-display text-[1.65rem] font-normal leading-none tracking-[-0.025em] text-charcoal">
              Library
            </h2>
            <p className="mt-1.5 font-sans text-[0.74rem] font-medium text-taupe">
              {FURNITURE_CATALOG.length} pieces &middot; Furniture &amp; openings
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close furniture library"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-charcoal/10 text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </div>

        <label htmlFor={searchId} className="sr-only">
          Search furniture and architectural elements
        </label>
        <div className="relative mt-4">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
          <input
            ref={searchRef}
            id={searchId}
            type="text"
            inputMode="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search furniture, doors & windows"
            autoComplete="off"
            autoFocus={autoFocusSearch}
            className="h-10 w-full rounded-xl border border-charcoal/12 bg-cream pl-9 pr-9 font-sans text-[0.82rem] text-charcoal shadow-[inset_0_1px_2px_rgba(39,34,29,0.03)] transition-all duration-200 placeholder:text-charcoal/35 hover:border-charcoal/25 focus:border-terracotta focus:outline-none focus:ring-4 focus:ring-terracotta/10"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          className="mt-3 flex flex-wrap gap-1.5"
          role="group"
          aria-label="Furniture categories"
        >
          <button
            type="button"
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
            className={chipClass(category === "all")}
          >
            All
            <span className="tabular-nums opacity-60">{FURNITURE_CATALOG.length}</span>
          </button>
          {FURNITURE_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              aria-pressed={category === item.id}
              className={chipClass(category === item.id)}
            >
              {item.name}
              <span className="tabular-nums opacity-60">
                {CATEGORY_COUNTS[item.id] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="editor-scroll min-h-0 flex-1 overflow-y-auto px-3.5 py-4">
        {isFiltered && (
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <p className="font-sans text-[0.74rem] font-medium text-taupe">
              {filtered.length} {filtered.length === 1 ? "piece" : "pieces"}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="font-sans text-[0.74rem] font-semibold text-terracotta underline-offset-4 transition-colors hover:text-charcoal hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-charcoal/20 bg-linen/50 px-4 py-8 text-center">
            <p className="font-display text-xl font-normal leading-tight tracking-[-0.02em] text-charcoal">
              No pieces <span className="italic text-terracotta">found.</span>
            </p>
            <p className="mt-2 text-[0.8rem] leading-relaxed text-taupe">
              Try a different search or browse every category.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-4 font-sans text-[0.76rem] font-semibold text-charcoal transition-colors duration-200 hover:border-charcoal/35 hover:bg-white"
            >
              Show all furniture
            </button>
          </div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => {
              const dimensions = getCatalogDimensions(item, unit);
              const architecture = isArchitectureCatalogItem(item);
              return (
                <li key={item.id}>
                  <div
                    draggable
                    onDragStart={(event) => handleDragStart(event, item)}
                    onDragEnd={onDragEndItem}
                    title={
                      architecture
                        ? "Drag onto a wall of the floor plan, or use + to place it on the first free wall"
                        : "Drag onto the floor plan, or use + to place it"
                    }
                    className="group flex cursor-grab items-center gap-3 rounded-xl border border-charcoal/8 bg-cream p-2 pr-2.5 transition-all duration-200 hover:border-charcoal/22 hover:shadow-[0_8px_20px_-16px_rgba(39,34,29,0.4)] active:cursor-grabbing"
                  >
                    <div className="flex h-[3.3rem] w-[4.25rem] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-charcoal/8 bg-linen transition-colors duration-200 group-hover:border-charcoal/15">
                      <FurnitureThumbnail type={item.id} finish={item.defaultFinish} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className="line-clamp-2 font-sans text-[0.82rem] font-semibold leading-tight text-charcoal"
                        title={item.name}
                      >
                        {item.name}
                      </p>
                      <p
                        className="mt-1 truncate font-sans text-[0.72rem] text-taupe"
                        title={
                          architecture
                            ? `Default opening width ${formatNumber(dimensions.width, 2)} ${unitLabel(unit)}`
                            : undefined
                        }
                      >
                        {architecture
                          ? `${formatNumber(dimensions.width, 2)} ${unitLabel(unit)} wide`
                          : `${formatNumber(dimensions.width, 1)} × ${formatNumber(dimensions.height, 1)} ${unitLabel(unit)}`}{" "}
                        &middot; {getCategoryName(item.category)}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 truncate font-sans text-[0.68rem] font-medium text-taupe">
                        <span className="rounded-full bg-sand-light px-1.5 py-0.5 text-[0.62rem] uppercase tracking-[0.06em]">
                          {item.style ?? "Contemporary"}
                        </span>
                        {typeof item.price === "number" && (
                          <span className="tabular-nums">{formatMoney(item.price, "INR")}</span>
                        )}
                        {item.materials?.length > 0 && (
                          <span className="truncate opacity-80">{item.materials.join(", ")}</span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddItem(item.id)}
                      aria-label={`Add ${item.name} to room`}
                      title={`Add ${item.name} to the centre of the room`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-charcoal/12 bg-cream text-charcoal transition-colors duration-200 hover:border-espresso hover:bg-espresso hover:text-ivory sm:h-9 sm:w-9"
                    >
                      <PlusIcon className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-charcoal/8 bg-linen/60 px-4 py-3.5">
        <p className="text-[0.76rem] leading-relaxed text-taupe">
          Drag a piece onto the plan, or use{" "}
          <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-charcoal/25 align-middle text-charcoal">
            <PlusIcon className="h-2.5 w-2.5" />
          </span>{" "}
          to place it in the centre. Doors and windows snap to walls and cut real openings.
        </p>
      </div>
    </div>
  );
}
