import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { designsApi } from "../../lib/api";
import { furnitureSnapshotKey, serializeFurniture } from "../editorUtils";

export const AUTOSAVE_DELAY = 1800;

function saveErrorMessage(error) {
  if (error?.status === 503 || error?.code === "DATABASE_UNAVAILABLE") {
    return "The studio database is unavailable, so your changes weren't saved. Try again once it's back.";
  }
  if (error?.status === 401) {
    return "Your session has expired. Sign in again to save your changes.";
  }
  return (
    error?.message || "We couldn't save your changes. Check your connection and try again."
  );
}

export function useDesignSaver({
  designId,
  items,
  initialFurniture,
  initialUpdatedAt,
  enabled = true,
}) {
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const initialKeyRef = useRef(null);
  if (initialKeyRef.current === null) {
    initialKeyRef.current = furnitureSnapshotKey(initialFurniture);
  }

  const currentKey = useMemo(() => furnitureSnapshotKey(items), [items]);

  const [savedKey, setSavedKey] = useState(initialKeyRef.current);
  const savedKeyRef = useRef(initialKeyRef.current);
  const [status, setStatus] = useState("saved");
  const statusRef = useRef("saved");
  const [error, setError] = useState("");
  const errorRef = useRef("");
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt ?? null);

  const inFlightRef = useRef(null);
  const controllerRef = useRef(null);
  const discardedRef = useRef(false);
  const timerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const saveNow = useCallback(async () => {
    if (!enabled || discardedRef.current) return false;

    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    // Let an earlier request settle, then compare against the latest canvas.
    while (inFlightRef.current) {
      try {
        await inFlightRef.current;
      } catch {
        // The request handles its own error state; re-check below.
      }
    }

    if (discardedRef.current) return false;

    const key = furnitureSnapshotKey(itemsRef.current);
    if (key === savedKeyRef.current) {
      if (statusRef.current !== "saved") {
        statusRef.current = "saved";
        errorRef.current = "";
        if (mountedRef.current) {
          setStatus("saved");
          setError("");
        }
      }
      return true;
    }

    const payload = serializeFurniture(itemsRef.current);
    statusRef.current = "saving";
    errorRef.current = "";
    if (mountedRef.current) {
      setStatus("saving");
      setError("");
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    const request = designsApi.update(
      designId,
      { furniture: payload },
      { signal: controller.signal },
    );
    inFlightRef.current = request;

    try {
      const data = await request;
      if (discardedRef.current) return false;

      savedKeyRef.current = key;
      if (mountedRef.current) {
        setSavedKey(key);
        if (data?.design?.updatedAt) setUpdatedAt(data.design.updatedAt);
      }

      const stillDirty = furnitureSnapshotKey(itemsRef.current) !== key;
      const nextStatus = stillDirty ? "unsaved" : "saved";
      statusRef.current = nextStatus;
      if (mountedRef.current) setStatus(nextStatus);

      return true;
    } catch (saveError) {
      if (discardedRef.current) return false;

      const stillDirty = furnitureSnapshotKey(itemsRef.current) !== savedKeyRef.current;

      if (!stillDirty) {
        statusRef.current = "saved";
        errorRef.current = "";
        if (mountedRef.current) {
          setStatus("saved");
          setError("");
        }
        return true;
      }

      const message = saveErrorMessage(saveError);
      statusRef.current = "error";
      errorRef.current = message;
      if (mountedRef.current) {
        setStatus("error");
        setError(message);
      }
      return false;
    } finally {
      if (inFlightRef.current === request) inFlightRef.current = null;
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, [designId, enabled]);

  const discard = useCallback(() => {
    discardedRef.current = true;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    controllerRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!enabled || discardedRef.current) return undefined;

    if (currentKey === savedKey) {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (statusRef.current !== "saved") {
        statusRef.current = "saved";
        errorRef.current = "";
        setStatus("saved");
        setError("");
      }
      return undefined;
    }

    const nextStatus = inFlightRef.current ? "saving" : "unsaved";
    statusRef.current = nextStatus;
    errorRef.current = "";
    setStatus(nextStatus);
    setError("");

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      saveNow();
    }, AUTOSAVE_DELAY);

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [currentKey, savedKey, enabled, saveNow]);

  const isDirty = currentKey !== savedKey;

  return {
    status,
    error,
    isDirty,
    isSaving: status === "saving",
    saveNow,
    discard,
    updatedAt,
    errorRef,
  };
}
