import { useCallback, useRef, useState } from "react";

const HISTORY_LIMIT = 80;

function sameItems(a, b) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

function reduceHistory(state, action) {
  switch (action.type) {
    case "reset":
      return { past: [], present: action.present, future: [] };
    case "commit": {
      if (sameItems(action.base, action.next)) return state;
      return {
        past: [...state.past, action.base].slice(-HISTORY_LIMIT),
        present: action.next,
        future: [],
      };
    }
    case "live":
      return { ...state, present: action.next };
    case "undo": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return {
        past: [...state.past, state.present],
        present: next,
        future: rest,
      };
    }
    default:
      return state;
  }
}

export function useEditorHistory(initialPresent = []) {
  const initialRef = useRef(null);
  if (initialRef.current === null) {
    initialRef.current = { past: [], present: initialPresent, future: [] };
  }

  const historyRef = useRef(initialRef.current);
  const [history, setHistory] = useState(initialRef.current);
  const interactionBaseRef = useRef(null);

  const dispatch = useCallback((action) => {
    const next = reduceHistory(historyRef.current, action);
    historyRef.current = next;
    setHistory(next);
  }, []);

  const apply = useCallback(
    (nextOrUpdater) => {
      let base = interactionBaseRef.current;
      interactionBaseRef.current = null;

      const current = historyRef.current.present;
      const next =
        typeof nextOrUpdater === "function" ? nextOrUpdater(current) : nextOrUpdater;
      if (!next || sameItems(current, next)) return;

      if (base !== null && !sameItems(base, current)) {
        // A live interaction was still open; preserve its starting point too.
        dispatch({ type: "commit", base, next });
        return;
      }

      dispatch({ type: "commit", base: base ?? current, next });
    },
    [dispatch],
  );

  const begin = useCallback(() => {
    if (interactionBaseRef.current === null) {
      interactionBaseRef.current = historyRef.current.present;
    }
  }, []);

  const live = useCallback(
    (nextOrUpdater) => {
      const current = historyRef.current.present;
      const next =
        typeof nextOrUpdater === "function" ? nextOrUpdater(current) : nextOrUpdater;
      if (!next || sameItems(current, next)) return;
      dispatch({ type: "live", next });
    },
    [dispatch],
  );

  const end = useCallback(() => {
    if (interactionBaseRef.current === null) return;
    const base = interactionBaseRef.current;
    interactionBaseRef.current = null;

    const current = historyRef.current.present;
    if (sameItems(base, current)) return;
    dispatch({ type: "commit", base, next: current });
  }, [dispatch]);

  const cancel = useCallback(() => {
    interactionBaseRef.current = null;
  }, []);

  const undo = useCallback(() => {
    interactionBaseRef.current = null;
    dispatch({ type: "undo" });
  }, [dispatch]);

  const redo = useCallback(() => {
    interactionBaseRef.current = null;
    dispatch({ type: "redo" });
  }, [dispatch]);

  const reset = useCallback(
    (next) => {
      interactionBaseRef.current = null;
      dispatch({ type: "reset", present: next });
    },
    [dispatch],
  );

  return {
    items: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    apply,
    begin,
    live,
    end,
    cancel,
    undo,
    redo,
    reset,
  };
}
