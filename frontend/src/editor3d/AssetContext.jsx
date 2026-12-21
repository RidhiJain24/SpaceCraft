import { createContext, useContext } from "react";
import { getSharedAssets } from "./assets";

const AssetsContext = createContext(null);

// Provides the per-viewer asset cache inside the R3F tree (R3F renders into
// its own reconciler root, so the cache is passed in explicitly).
export function AssetProvider({ cache, children }) {
  return (
    <AssetsContext.Provider value={cache ?? getSharedAssets()}>
      {children}
    </AssetsContext.Provider>
  );
}

export function useAssets() {
  return useContext(AssetsContext) ?? getSharedAssets();
}
