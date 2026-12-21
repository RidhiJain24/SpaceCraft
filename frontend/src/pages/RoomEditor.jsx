import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useNavigate } from "react-router-dom";
import { useDesignSaver } from "../editor/hooks/useDesignSaver";
import { useEditorHistory } from "../editor/hooks/useEditorHistory";
import { getFurniture, isArchitectureCatalogItem } from "../editor/furnitureCatalog";
import {
  changeArchitectureWall,
  findFirstArchitectureSlot,
  findFreeSlotOnWall,
  getArchitectureOffset,
  moveArchitectureAlongWall,
  resizeArchitectureWidth,
} from "../editor/architectureUtils";
import {
  addFurnitureToRoom,
  duplicateFurnitureItem,
  moveFurnitureItem,
  normalizeFurnitureForClient,
  normalizeRoomForClient,
  normalizeRotation,
  resizeFurnitureItem,
  rotateFurnitureItem,
} from "../editor/editorUtils";
import {
  finalizeItemLabel,
  insertLayerItem,
  moveLayer,
  setItemLabelDraft,
  toggleItemFlag,
} from "../editor/layerUtils";
import ClearRoomDialog from "../editor/components/ClearRoomDialog";
import EditorCanvas from "../editor/components/EditorCanvas";
import EditorTopbar from "../editor/components/EditorTopbar";
import FurnitureLibrary from "../editor/components/FurnitureLibrary";
import LayersPanel from "../editor/components/LayersPanel";
import PropertiesPanel from "../editor/components/PropertiesPanel";
import UnsavedExitDialog from "../editor/components/UnsavedExitDialog";
import Viewer3DBoundary, {
  Viewer3DLoading,
} from "../editor3d/Viewer3DBoundary";

const MAX_FURNITURE_ITEMS = 80;

export default function RoomEditor({ design }) {
  const navigate = useNavigate();

  const room = useMemo(() => normalizeRoomForClient(design.room), [design.room]);

  const initialItemsRef = useRef(null);
  if (initialItemsRef.current === null) {
    initialItemsRef.current = normalizeFurnitureForClient(design.furniture, room);
  }

  const history = useEditorHistory(initialItemsRef.current);
  const { items } = history;
  const saver = useDesignSaver({
    designId: design.id,
    items,
    initialFurniture: initialItemsRef.current,
    initialUpdatedAt: design.updatedAt,
  });

  const [selectedId, setSelectedId] = useState(null);
  const [draggedType, setDraggedType] = useState(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [noticeState, setNoticeState] = useState({ text: "", token: 0 });
  const notice = noticeState.text;
  const setNotice = useCallback((text) => {
    setNoticeState((current) => ({
      text: text ?? "",
      token: current.token + 1,
    }));
  }, []);
  const [viewMode, setViewMode] = useState("2d");
  const [viewerLoadAttempt, setViewerLoadAttempt] = useState(0);
  const [exitBusy, setExitBusy] = useState(false);
  const [exitError, setExitError] = useState("");

  // Recreate the lazy wrapper after a failed chunk load so Retry re-imports.
  const Viewer3D = useMemo(
    () => lazy(() => import("../editor3d/Viewer3D")),
    [viewerLoadAttempt],
  );

  const handleViewerLoadRetry = useCallback(() => {
    setViewerLoadAttempt((count) => count + 1);
  }, []);

  const handleViewModeChange = useCallback((mode) => {
    if (mode !== "2d" && mode !== "3d") return;
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(false);
    setNotice("");
    setViewMode(mode);
  }, [setNotice]);

  const handleReturnTo2D = useCallback(() => {
    handleViewModeChange("2d");
  }, [handleViewModeChange]);

  const exitBusyRef = useRef(false);
  const isDirtyRef = useRef(false);
  isDirtyRef.current = saver.isDirty;

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const shouldBlockExit = useCallback(({ currentLocation, nextLocation }) => {
    if (!isDirtyRef.current) return false;
    // Session expiry redirects shouldn't trap someone in the editor.
    if (nextLocation.pathname === "/login" || nextLocation.pathname === "/register") {
      return false;
    }
    return (
      nextLocation.pathname !== currentLocation.pathname ||
      nextLocation.search !== currentLocation.search ||
      nextLocation.hash !== currentLocation.hash
    );
  }, []);

  const blocker = useBlocker(shouldBlockExit);

  useEffect(() => {
    if (selectedId && !items.some((item) => item.id === selectedId)) {
      setSelectedId(null);
    }
  }, [items, selectedId]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => {
      setNoticeState((current) => ({ ...current, text: "" }));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [notice, noticeState.token]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${design.name} — SpaceCraft`;
    return () => {
      document.title = previousTitle;
    };
  }, [design.name]);

  useEffect(() => {
    if (!saver.isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saver.isDirty]);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1280px)");
    const handleChange = (event) => {
      if (event.matches) {
        setLibraryOpen(false);
        setLayersOpen(false);
        setPropertiesOpen(false);
      }
    };
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!libraryOpen && !layersOpen && !propertiesOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (document.querySelector("dialog[open]")) return;
      setLibraryOpen(false);
      setLayersOpen(false);
      setPropertiesOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [libraryOpen, layersOpen, propertiesOpen]);

  const closeDrawers = () => {
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(false);
  };

  const openLibrary = () => {
    if (viewMode !== "2d") return;
    setLayersOpen(false);
    setPropertiesOpen(false);
    setLibraryOpen(true);
  };

  const openLayers = () => {
    if (viewMode !== "2d") return;
    setLibraryOpen(false);
    setPropertiesOpen(false);
    setLayersOpen(true);
  };

  const openProperties = () => {
    if (viewMode !== "2d") return;
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(true);
  };

  const handleAddItem = (type, placement = null) => {
    const catalogItem = getFurniture(type);
    if (!catalogItem) return;

    if (items.length >= MAX_FURNITURE_ITEMS) {
      setNotice(`A room can hold up to ${MAX_FURNITURE_ITEMS} pieces.`);
      return;
    }

    let nextItem;
    if (isArchitectureCatalogItem(catalogItem)) {
      if (placement && placement.wall) {
        nextItem = findFreeSlotOnWall(catalogItem, room, items, {
          wall: placement.wall,
          preferredOffset:
            placement.offset ?? getArchitectureOffset(placement, room),
          width: placement.width,
          allowShrink: false,
          finish: placement.finish,
          swing: placement.swing,
          hinge: placement.hinge,
        });
      } else {
        nextItem = findFirstArchitectureSlot(catalogItem, room, items, {
          finish: placement?.finish,
          swing: placement?.swing,
          hinge: placement?.hinge,
        });
      }

      if (!nextItem) {
        setNotice(
          "No free wall space for this element. Try another wall or resize existing openings.",
        );
        return;
      }
    } else {
      nextItem = addFurnitureToRoom(
        catalogItem,
        room,
        placement ?? { x: room.width / 2, y: room.length / 2 },
      );
    }

    history.apply((current) => insertLayerItem(current, nextItem));
    setSelectedId(nextItem.id);
    setLibraryOpen(false);
  };

  const handleMoveStart = history.begin;

  const handleMoveLive = (id, x, y) => {
    history.live((current) =>
      current.map((item) =>
        item.id === id ? moveFurnitureItem(item, x, y, room) : item,
      ),
    );
  };

  const handleMoveEnd = (id, x, y) => {
    history.live((current) =>
      current.map((item) =>
        item.id === id ? moveFurnitureItem(item, x, y, room) : item,
      ),
    );
    history.end();
  };

  const handleTransformStart = history.begin;

  const handleTransformLive = (id, nextItem) => {
    history.live((current) =>
      current.map((item) => (item.id === id ? nextItem : item)),
    );
  };

  const handleTransformEnd = history.end;

  const handlePositionChange = (axis, value) => {
    if (!selectedId || selectedItem?.locked) return;
    history.live((current) =>
      current.map((item) => {
        if (item.id !== selectedId) return item;
        return axis === "x"
          ? moveFurnitureItem(item, value, item.y, room)
          : moveFurnitureItem(item, item.x, value, room);
      }),
    );
  };

  const handleSizeChange = (dimension, value) => {
    if (!selectedId || selectedItem?.locked) return;
    history.live((current) =>
      current.map((item) => {
        if (item.id !== selectedId) return item;
        const catalogItem = getFurniture(item.type);
        if (isArchitectureCatalogItem(catalogItem)) {
          if (dimension !== "width") return item;
          return resizeArchitectureWidth(item, value, room, current);
        }
        return dimension === "width"
          ? resizeFurnitureItem(item, value, item.height, room)
          : resizeFurnitureItem(item, item.width, value, room);
      }),
    );
  };

  const handleRotationChange = (angle) => {
    if (!selectedId || selectedItem?.locked) return;
    const normalized = normalizeRotation(angle);
    history.live((current) =>
      current.map((item) => {
        if (item.id !== selectedId) return item;
        if (isArchitectureCatalogItem(getFurniture(item.type))) return item;
        return rotateFurnitureItem(item, normalized, room) ?? item;
      }),
    );
  };

  const handleArchitectureOffsetChange = (value) => {
    if (!selectedId || selectedItem?.locked) return;
    history.live((current) =>
      current.map((item) => {
        if (item.id !== selectedId) return item;
        if (!isArchitectureCatalogItem(getFurniture(item.type))) return item;
        return moveArchitectureAlongWall(item, value, room, current);
      }),
    );
  };

  const handleWallChange = (wall) => {
    if (!selectedItem || selectedItem.locked) return;
    const catalogItem = getFurniture(selectedItem.type);
    if (!isArchitectureCatalogItem(catalogItem)) return;
    const next = changeArchitectureWall(selectedItem, wall, room, items);
    if (!next) {
      setNotice(`No free space on the ${wall} wall for this element.`);
      return;
    }
    if (next === selectedItem) return;
    history.apply((current) =>
      current.map((item) => (item.id === selectedItem.id ? next : item)),
    );
  };

  const handleSwingChange = (swing) => {
    if (!selectedId || selectedItem?.locked) return;
    history.apply((current) =>
      current.map((item) => {
        if (item.id !== selectedId) return item;
        const catalogItem = getFurniture(item.type);
        if (!isArchitectureCatalogItem(catalogItem) || !catalogItem.allowsSwing) return item;
        return {
          ...item,
          properties: { ...item.properties, swing: swing === "out" ? "out" : "in" },
        };
      }),
    );
  };

  const handleHingeChange = (hinge) => {
    if (!selectedId || selectedItem?.locked) return;
    history.apply((current) =>
      current.map((item) => {
        if (item.id !== selectedId) return item;
        const catalogItem = getFurniture(item.type);
        if (!isArchitectureCatalogItem(catalogItem) || !catalogItem.allowsHinge) return item;
        return {
          ...item,
          properties: { ...item.properties, hinge: hinge === "end" ? "end" : "start" },
        };
      }),
    );
  };

  const handleFinishChange = (finishId) => {
    if (!selectedId || selectedItem?.locked) return;
    history.apply((current) =>
      current.map((item) =>
        item.id === selectedId
          ? { ...item, properties: { ...item.properties, finish: finishId } }
          : item,
      ),
    );
  };

  const handleNameChange = (id, value) => {
    history.live((current) =>
      current.map((item) =>
        item.id === id ? setItemLabelDraft(item, value) : item,
      ),
    );
  };

  const handleNameEnd = (id) => {
    history.live((current) =>
      current.map((item) =>
        item.id === id ? finalizeItemLabel(item) : item,
      ),
    );
    history.end();
  };

  const handleRenameCommit = (id, value) => {
    history.apply((current) =>
      current.map((item) =>
        item.id === id
          ? finalizeItemLabel(setItemLabelDraft(item, value))
          : item,
      ),
    );
  };

  const handleToggleHidden = (id) => {
    history.apply((current) =>
      current.map((item) =>
        item.id === id ? toggleItemFlag(item, "hidden") : item,
      ),
    );
  };

  const handleToggleLocked = (id) => {
    history.apply((current) =>
      current.map((item) =>
        item.id === id ? toggleItemFlag(item, "locked") : item,
      ),
    );
  };

  const handleMoveLayer = (id, action) => {
    history.apply((current) => {
      const next = moveLayer(current, id, action);
      return next === current ? current : next;
    });
  };

  const handleDuplicate = () => {
    if (!selectedItem) return;
    if (selectedItem.locked) {
      setNotice("Unlock this layer before duplicating it.");
      return;
    }
    if (items.length >= MAX_FURNITURE_ITEMS) {
      setNotice(`A room can hold up to ${MAX_FURNITURE_ITEMS} pieces.`);
      return;
    }
    const copy = duplicateFurnitureItem(selectedItem, room, items);
    if (!copy) {
      setNotice("No free wall space to duplicate this element.");
      return;
    }
    history.apply((current) => insertLayerItem(current, copy));
    setSelectedId(copy.id);
  };

  const handleDeleteItem = (id) => {
    const target = items.find((item) => item.id === id);
    if (!target || target.locked) return;
    history.apply((current) => current.filter((item) => item.id !== id));
    setSelectedId((current) => (current === id ? null : current));
  };

  const handleDelete = () => {
    if (!selectedItem) return;
    if (selectedItem.locked) {
      setNotice("Unlock this layer before deleting it.");
      return;
    }
    handleDeleteItem(selectedItem.id);
  };

  const handleConfirmClear = () => {
    history.apply([]);
    setSelectedId(null);
    setClearOpen(false);
  };

  const handleExit = () => {
    navigate("/dashboard");
  };

  const handleRetrySave = () => {
    saver.saveNow();
  };

  const handleStay = () => {
    if (exitBusyRef.current) return;
    setExitError("");
    if (blocker.state === "blocked") blocker.reset();
  };

  const handleLeaveWithoutSaving = () => {
    if (exitBusyRef.current) return;
    setExitError("");
    saver.discard();
    if (blocker.state === "blocked") blocker.proceed();
  };

  const handleSaveAndExit = async () => {
    if (exitBusyRef.current) return;
    exitBusyRef.current = true;
    setExitBusy(true);
    setExitError("");

    const ok = await saver.saveNow();
    if (ok) {
      if (blocker.state === "blocked") blocker.proceed();
      else navigate("/dashboard");
      return;
    }

    exitBusyRef.current = false;
    setExitBusy(false);
    setExitError(
      saver.errorRef.current ||
        "We couldn't save your changes just now. Check your connection and try again.",
    );
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      const isEditable =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT");
      if (isEditable) return;
      if (document.querySelector("dialog[open]")) return;
      if (libraryOpen || layersOpen || propertiesOpen) return;
      // 3D preview is read-only: editing shortcuts only apply in 2D View.
      if (viewMode === "3d") return;

      const key = event.key.toLowerCase();
      const modifier = event.ctrlKey || event.metaKey;

      if (modifier && key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          if (history.canRedo) history.redo();
        } else if (history.canUndo) {
          history.undo();
        }
        return;
      }

      if (modifier && key === "y") {
        event.preventDefault();
        if (history.canRedo) history.redo();
        return;
      }

      if (modifier && key === "d") {
        if (!selectedItem || selectedItem.locked) return;
        event.preventDefault();
        handleDuplicate();
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        if (!selectedItem || selectedItem.locked) return;
        event.preventDefault();
        handleDelete();
        return;
      }

      if (event.key === "Escape" && selectedItem) {
        setSelectedId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const libraryProps = {
    unit: room.unit,
    onAddItem: (type) => handleAddItem(type),
    onDragStartItem: setDraggedType,
    onDragEndItem: () => setDraggedType(null),
  };

  const propertiesProps = {
    selectedItem,
    room,
    items,
    itemCount: items.length,
    onBeginEdit: history.begin,
    onEndEdit: history.end,
    onPositionChange: handlePositionChange,
    onSizeChange: handleSizeChange,
    onRotationChange: handleRotationChange,
    onFinishChange: handleFinishChange,
    onWallChange: handleWallChange,
    onOffsetChange: handleArchitectureOffsetChange,
    onSwingChange: handleSwingChange,
    onHingeChange: handleHingeChange,
    onNameChange: handleNameChange,
    onNameEnd: handleNameEnd,
    onToggleHidden: handleToggleHidden,
    onToggleLocked: handleToggleLocked,
    onMoveLayer: handleMoveLayer,
    onDuplicate: handleDuplicate,
    onDelete: handleDelete,
    onClearRoom: () => setClearOpen(true),
  };

  const layersProps = {
    items,
    selectedId,
    onSelect: setSelectedId,
    onRename: handleRenameCommit,
    onToggleHidden: handleToggleHidden,
    onToggleLocked: handleToggleLocked,
    onMoveLayer: handleMoveLayer,
    onDelete: handleDeleteItem,
  };

  return (
    <>
      <div className="relative flex h-dvh min-h-0 flex-col overflow-hidden overscroll-none bg-cream">
        <EditorTopbar
          designName={design.name}
          room={room}
          status={saver.status}
          saveError={saver.error}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          saving={saver.isSaving}
          onUndo={history.undo}
          onRedo={history.redo}
          onSave={handleRetrySave}
          onExit={handleExit}
          onOpenLibrary={openLibrary}
          onOpenLayers={openLayers}
          onOpenProperties={openProperties}
          libraryOpen={libraryOpen}
          layersOpen={layersOpen}
          propertiesOpen={propertiesOpen}
          hasSelection={Boolean(selectedItem)}
          layerCount={items.length}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
        />

        {saver.status === "error" && (
          <div
            role="alert"
            className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-terracotta/25 bg-terracotta/[0.07] px-3 py-2.5 sm:px-5"
          >
            <p className="min-w-0 flex-1 basis-56 text-[0.78rem] leading-snug text-charcoal">
              <span className="font-semibold">Your latest changes aren&rsquo;t saved.</span>{" "}
              {saver.error}
            </p>
            <button
              type="button"
              onClick={handleRetrySave}
              disabled={saver.isSaving}
              className="shrink-0 rounded-lg border border-terracotta/40 bg-cream px-3 py-1.5 font-sans text-[0.74rem] font-semibold text-terracotta transition-colors duration-200 hover:bg-terracotta hover:text-ivory disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saver.isSaving ? "Saving…" : "Retry save"}
            </button>
          </div>
        )}

        <div className="relative min-h-0 flex-1">
          <div
            className={`absolute inset-0 flex ${
              viewMode === "3d" ? "invisible pointer-events-none" : ""
            }`}
            aria-hidden={viewMode === "3d" ? "true" : undefined}
            inert={viewMode === "3d" ? true : undefined}
            data-view-mode-panel="2d"
          >
            <aside className="hidden w-[18.75rem] shrink-0 flex-col border-r border-charcoal/10 bg-cream xl:flex">
              <FurnitureLibrary {...libraryProps} />
            </aside>

            <main
              className="relative flex min-h-0 min-w-0 flex-1 flex-col"
              aria-label="Room floor plan"
            >
              <div className="relative min-h-0 flex-1">
                <EditorCanvas
                  room={room}
                  items={items}
                  selectedId={selectedId}
                  draggedType={draggedType}
                  onSelect={setSelectedId}
                  onAddFurnitureAt={handleAddItem}
                  onNotice={setNotice}
                  onOpenLibrary={openLibrary}
                  onMoveStart={handleMoveStart}
                  onMoveLive={handleMoveLive}
                  onMoveEnd={handleMoveEnd}
                  onTransformStart={handleTransformStart}
                  onTransformLive={handleTransformLive}
                  onTransformEnd={handleTransformEnd}
                />

                {notice && viewMode === "2d" && (
                  <div
                    role="status"
                    className="pointer-events-none absolute left-1/2 top-4 z-30 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-ivory/15 bg-espresso/95 px-4 py-2.5 text-center font-sans text-[0.78rem] font-medium leading-snug text-ivory shadow-[0_18px_40px_-20px_rgba(36,33,29,0.6)] backdrop-blur-sm"
                  >
                    {notice}
                  </div>
                )}
              </div>
            </main>

            <aside className="hidden w-[20.5rem] shrink-0 flex-col border-l border-charcoal/10 bg-cream xl:flex">
              <div className="flex min-h-0 flex-1 flex-col">
                <PropertiesPanel {...propertiesProps} />
              </div>
              <div className="flex h-[min(40%,19rem)] min-h-[11.5rem] shrink-0 flex-col border-t border-charcoal/10 bg-cream">
                <LayersPanel {...layersProps} />
              </div>
            </aside>
          </div>

          {viewMode === "3d" && (
            <div
              className="absolute inset-0 z-20"
              data-view-mode-panel="3d"
            >
              <Viewer3DBoundary
                onRetry={handleViewerLoadRetry}
                onReturnTo2D={handleReturnTo2D}
              >
                <Suspense
                  fallback={
                    <Viewer3DLoading onReturnTo2D={handleReturnTo2D} />
                  }
                >
                  <Viewer3D
                    room={room}
                    items={items}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onReturnTo2D={handleReturnTo2D}
                  />
                </Suspense>
              </Viewer3DBoundary>
            </div>
          )}
        </div>

        {libraryOpen && (
          <div
            className="absolute inset-0 z-40 xl:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Furniture library"
          >
            <button
              type="button"
              aria-label="Close furniture library"
              onClick={closeDrawers}
              className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
            />
            <div className="editor-drawer-left absolute inset-y-0 left-0 flex w-[min(22rem,92vw)] max-w-full flex-col border-r border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
              <FurnitureLibrary {...libraryProps} onClose={closeDrawers} />
            </div>
          </div>
        )}

        {layersOpen && (
          <div
            className="absolute inset-0 z-40 xl:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Layers"
          >
            <button
              type="button"
              aria-label="Close layers drawer"
              onClick={closeDrawers}
              className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
            />
            <div className="editor-drawer-right absolute inset-y-0 right-0 flex w-[min(23rem,92vw)] max-w-full flex-col border-l border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
              <LayersPanel {...layersProps} onClose={closeDrawers} />
            </div>
          </div>
        )}

        {propertiesOpen && (
          <div
            className="absolute inset-0 z-40 xl:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Properties"
          >
            <button
              type="button"
              aria-label="Close properties panel"
              onClick={closeDrawers}
              className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
            />
            <div className="editor-drawer-right absolute inset-y-0 right-0 flex w-[min(23rem,92vw)] max-w-full flex-col border-l border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
              <PropertiesPanel {...propertiesProps} onClose={closeDrawers} />
            </div>
          </div>
        )}
      </div>

      {blocker.state === "blocked" && (
        <UnsavedExitDialog
          designName={design.name}
          saving={exitBusy}
          error={exitError}
          onStay={handleStay}
          onLeave={handleLeaveWithoutSaving}
          onSaveAndExit={handleSaveAndExit}
        />
      )}

      {clearOpen && (
        <ClearRoomDialog
          room={room}
          count={items.length}
          onCancel={() => setClearOpen(false)}
          onConfirm={handleConfirmClear}
        />
      )}
    </>
  );
}
