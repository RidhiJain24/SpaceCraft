import {
  Component,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { createAssetCache } from "../editor3d/assets";
import { AssetProvider, useAssets } from "../editor3d/AssetContext";
import { Box, Cyl, Sph } from "../editor3d/primitives";
import { FurnitureLayer } from "../editor3d/Furniture3D";
import { buildWallPieces } from "../editor3d/openingLayout";
import {
  FLOOR_THICKNESS,
  ROOM_HEIGHT,
  WALL_THICKNESS,
} from "../editor3d/constants";
import { loadPreviewModel, describePreviewError } from "../customModels/gltfPreview";
import { ApiError, modelsApi } from "../lib/api";
import {
  FitIcon,
  MinusIcon,
  PlusIcon,
  ResetViewIcon,
} from "../components/ui/Icons";
import { buildFloor3DSceneData, wallColorFor } from "./floor3dGeometry";

const BACKGROUND = "#e9e0d2";
const GROUND_COLOR = "#dcd1c2";
const SLAB_COLOR = "#b7a691";
const TRIM_DARK = "#8a6f52";
const TRIM_SOFT = "#b29a80";
const DOOR_COLOR = "#ac8c6b";
const DOOR_PANEL = "#98785a";
const KNOB_COLOR = "#6a5e52";
const GLASS_COLOR = "#c8ddd9";
const SELECT_COLOR = "#b05f3c";
const HIDDEN_WALL_COS = 0.32;

const FRAME_OPTS = { roughness: 0.58, metalness: 0.04 };
const LEAF_OPTS = { roughness: 0.62, metalness: 0.02 };
const HARDWARE_OPTS = { roughness: 0.32, metalness: 0.55 };
const GLASS_OPTS = {
  roughness: 0.12,
  metalness: 0.04,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  doubleSide: true,
};
const PLACEHOLDER_OPTS = {
  roughness: 0.85,
  metalness: 0,
  transparent: true,
  opacity: 0.2,
  depthWrite: false,
  doubleSide: true,
};
const SELECT_OPTS = {
  roughness: 0.6,
  metalness: 0,
  emissive: SELECT_COLOR,
  emissiveIntensity: 0.5,
};

function r4(value) {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function roundArray(values, digits = 4) {
  const factor = 10 ** digits;
  return values.map((value) => Math.round((value + Number.EPSILON) * factor) / factor);
}

function detectWebGL() {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (!window.WebGLRenderingContext && !window.WebGL2RenderingContext) return false;
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function detectModelFormat(buffer) {
  const bytes = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength ?? 0));
  const magic = String.fromCharCode(...bytes);
  return magic === "glTF" ? "glb" : "gltf";
}

function createModelStore() {
  let entries = new Map();
  let controller = new AbortController();
  let disposed = false;

  function load(modelId) {
    if (!modelId) return Promise.reject(new Error("Missing model reference."));
    // React StrictMode runs effect cleanups between its development remount
    // checks. Revive the store lazily so models still load after that cleanup.
    if (disposed) {
      entries = new Map();
      controller = new AbortController();
      disposed = false;
    }
    const existing = entries.get(modelId);
    if (existing) return existing.promise;

    const entry = { promise: null, value: null };
    const loadController = controller;
    entry.promise = (async () => {
      const buffer = await modelsApi.fetchFile(modelId, {
        signal: loadController.signal,
      });
      if (loadController.signal.aborted) throw new Error("3D view closed.");
      const format = detectModelFormat(buffer);
      const loaded = await loadPreviewModel(buffer, format);
      if (loadController.signal.aborted) {
        loaded.dispose();
        throw new Error("3D view closed.");
      }
      entry.value = loaded;
      return loaded;
    })();
    entry.promise.catch(() => {});
    entries.set(modelId, entry);
    return entry.promise;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    controller.abort();
    for (const entry of entries.values()) {
      try {
        entry.value?.dispose?.();
      } catch {
        // Ignore disposal errors for partially loaded assets.
      }
    }
    entries.clear();
  }

  return { load, dispose };
}

// ---------------------------------------------------------------------------
// Scene pieces
// ---------------------------------------------------------------------------

const OpeningAssembly = memo(function OpeningAssembly({
  opening,
  wall,
  selected = false,
  onSelectOpening,
}) {
  const width = Math.max(0.05, opening.end - opening.start);
  const height = Math.max(0.05, opening.top - opening.sill);
  const centerX = (opening.start + opening.end) / 2 - wall.lengthM / 2;
  const T = wall.thicknessM;
  const frameD = T + 0.05;
  const frameT = Math.max(0.045, Math.min(0.07, width * 0.08));
  const frameColor = selected ? SELECT_COLOR : TRIM_DARK;
  const frameOpts = selected
    ? { ...FRAME_OPTS, emissive: SELECT_COLOR, emissiveIntensity: 0.35 }
    : FRAME_OPTS;
  const leaf =
    opening.leaf === "interior" || opening.leaf === "entrance" ? opening.leaf : null;
  const isWindow = opening.connectionType === "window";

  const handleClick = (event) => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onSelectOpening?.(opening.id, wall.roomId ?? wall.roomA);
  };

  return (
    <group
      name={`opening-${opening.id}`}
      userData={{
        role: "opening",
        connectionId: opening.id,
        openingType: opening.connectionType,
        widthM: r4(width),
        sillM: r4(opening.sill),
        topM: r4(opening.top),
      }}
      onClick={handleClick}
    >
      {/* Side jambs */}
      {[-1, 1].map((side) => (
        <Box
          key={`jamb-${side}`}
          s={[frameT, height, frameD]}
          p={[centerX + side * (width / 2 - frameT / 2), opening.sill + height / 2, 0]}
          c={frameColor}
          o={frameOpts}
          cast={false}
        />
      ))}
      {/* Head trim */}
      <Box
        s={[width, frameT, frameD]}
        p={[centerX, opening.top - frameT / 2, 0]}
        c={frameColor}
        o={frameOpts}
        cast={false}
      />
      {isWindow && (
        <>
          <Box
            s={[width, frameT, frameD]}
            p={[centerX, opening.sill + frameT / 2, 0]}
            c={frameColor}
            o={frameOpts}
            cast={false}
          />
          <Box
            s={[
              Math.max(0.05, width - frameT * 2),
              Math.max(0.05, height - frameT * 2),
              0.03,
            ]}
            p={[centerX, opening.sill + height / 2, 0]}
            c={GLASS_COLOR}
            o={GLASS_OPTS}
            cast={false}
            receive={false}
            userData={{ role: "opening-glass" }}
          />
          <Box
            s={[0.045, Math.max(0.05, height - frameT * 2), frameD * 0.55]}
            p={[centerX, opening.sill + height / 2, 0]}
            c={frameColor}
            o={frameOpts}
            cast={false}
          />
          {width > 1.5 && (
            <Box
              s={[Math.max(0.05, width - frameT * 2), 0.04, frameD * 0.55]}
              p={[centerX, opening.sill + height / 2, 0]}
              c={frameColor}
              o={frameOpts}
              cast={false}
            />
          )}
        </>
      )}
      {leaf && (
        <group
          position={[centerX - width / 2 + 0.055, 0, 0]}
          rotation={[0, leaf === "interior" ? -1.03 : -0.18, 0]}
          userData={{ role: "door-leaf", openingId: opening.id }}
        >
          {(() => {
            const leafW = Math.max(0.18, width - 0.12);
            const leafH = Math.max(0.2, opening.top - 0.06);
            return (
              <>
                <Box
                  s={[leafW, leafH, 0.045]}
                  p={[leafW / 2, leafH / 2, 0]}
                  c={DOOR_COLOR}
                  o={LEAF_OPTS}
                />
                <Box
                  s={[leafW * 0.62, leafH * 0.66, 0.052]}
                  p={[leafW / 2, leafH * 0.52, 0]}
                  c={DOOR_PANEL}
                  o={LEAF_OPTS}
                  cast={false}
                />
                <Sph
                  s={[0.06, 0.06, 0.06]}
                  p={[leafW - 0.1, 1.02, 0.055]}
                  c={KNOB_COLOR}
                  o={HARDWARE_OPTS}
                  cast={false}
                />
                <Sph
                  s={[0.06, 0.06, 0.06]}
                  p={[leafW - 0.1, 1.02, -0.055]}
                  c={KNOB_COLOR}
                  o={HARDWARE_OPTS}
                  cast={false}
                />
              </>
            );
          })()}
        </group>
      )}
      {leaf && (
        <Box
          s={[width, 0.025, frameD + 0.03]}
          p={[centerX, 0.0125, 0]}
          c={TRIM_SOFT}
          o={FRAME_OPTS}
          cast={false}
        />
      )}
    </group>
  );
});

function WallPieces({
  wall,
  color,
  thickness,
  zOffset,
  openings,
}) {
  const pieces = useMemo(
    () =>
      buildWallPieces(
        wall.lengthM,
        openings.map((opening) => ({
          start: opening.start,
          end: opening.end,
          sill: opening.sill,
          top: opening.top,
        })),
        thickness,
        wall.heightM,
        { start: 0, end: wall.lengthM },
      ),
    [openings, thickness, wall.heightM, wall.lengthM],
  );

  return (
    <>
      {pieces.map((piece, index) => {
        const w = piece.x1 - piece.x0;
        const h = piece.y1 - piece.y0;
        if (w <= 0.002 || h <= 0.002) return null;
        return (
          <Box
            key={`piece-${index}`}
            s={[w, h, thickness]}
            p={[
              piece.x0 + w / 2 - wall.lengthM / 2,
              piece.y0 + h / 2,
              zOffset,
            ]}
            c={color}
            o={{ roughness: 0.94 }}
            userData={{ role: "wall-piece" }}
          />
        );
      })}
    </>
  );
}

const WallSegment3D = memo(function WallSegment3D({
  wall,
  selectedConnectionId,
  onSelectRoom,
  onSelectOpening,
}) {
  const openings = wall.openings ?? [];
  const sharedTwoTone = wall.kind === "shared" && wall.colorB;
  const HALF = wall.thicknessM / 2;
  const zA = sharedTwoTone ? wall.sideA * (HALF / 2) : 0;
  const zB = sharedTwoTone ? -wall.sideA * (HALF / 2) : 0;

  const handleWallClick = (event) => {
    if (event.delta > 4) return;
    event.stopPropagation();
    const targetRoom = wall.roomId ?? wall.roomA ?? wall.roomB;
    if (targetRoom) onSelectRoom?.(targetRoom);
  };

  return (
    <group
      name={`wall-${wall.id}`}
      position={[wall.midX, 0, wall.midZ]}
      rotation={[0, wall.rotationY, 0]}
      userData={{
        role: "floor-wall",
        wallData: wall,
        wallId: wall.id,
        wallKind: wall.kind,
        roomId: wall.roomId,
        roomA: wall.roomA,
        roomB: wall.roomB,
        lengthM: wall.lengthM,
        heightM: wall.heightM,
        thicknessM: wall.thicknessM,
        openings: openings.map((opening) => ({
          id: opening.id,
          type: opening.connectionType,
          start: r4(opening.start),
          end: r4(opening.end),
          sill: r4(opening.sill),
          top: r4(opening.top),
        })),
        cutaway: false,
      }}
      onClick={handleWallClick}
    >
      {sharedTwoTone ? (
        <>
          <WallPieces
            wall={wall}
            color={wall.colorA}
            thickness={HALF}
            zOffset={zA}
            openings={openings}
          />
          <WallPieces
            wall={wall}
            color={wall.colorB}
            thickness={HALF}
            zOffset={zB}
            openings={openings}
          />
        </>
      ) : (
        <WallPieces
          wall={wall}
          color={wall.colorA}
          thickness={wall.thicknessM}
          zOffset={0}
          openings={openings}
        />
      )}
      {openings.map((opening) => (
        <OpeningAssembly
          key={`${opening.id}-${opening.connectionType}`}
          opening={opening}
          wall={wall}
          selected={opening.id === selectedConnectionId}
          onSelectOpening={onSelectOpening}
        />
      ))}
    </group>
  );
});

function WallLayer({
  walls,
  cutaway,
  centerX,
  centerZ,
  selectedConnectionId,
  onSelectRoom,
  onSelectOpening,
}) {
  const groupRef = useRef(null);

  useFrame((state) => {
    const group = groupRef.current;
    if (!group) return;
    const camera = state.camera;
    const camX = camera.position.x - centerX;
    const camZ = camera.position.z - centerZ;
    const viewLen = Math.hypot(camX, camZ) || 1;
    let changed = false;
    for (const child of group.children) {
      const wall = child.userData?.wallData;
      if (!wall) continue;
      let hide = false;
      if (cutaway) {
        const rx = wall.midX - centerX;
        const rz = wall.midZ - centerZ;
        const rLen = Math.hypot(rx, rz);
        if (rLen > 0.02) {
          const cos = (rx * camX + rz * camZ) / (rLen * viewLen);
          hide = cos > HIDDEN_WALL_COS;
        }
      }
      const visible = !hide;
      if (child.visible !== visible) {
        child.visible = visible;
        changed = true;
      }
      if (child.userData.cutaway !== hide) child.userData.cutaway = hide;
    }
    if (changed) {
      state.gl.shadowMap.needsUpdate = true;
      state.invalidate();
    }
  });

  return (
    <group ref={groupRef} name="wall-layer" userData={{ role: "wall-layer" }}>
      {walls.map((wall) => (
        <WallSegment3D
          key={wall.id}
          wall={wall}
          selectedConnectionId={selectedConnectionId}
          onSelectRoom={onSelectRoom}
          onSelectOpening={onSelectOpening}
        />
      ))}
    </group>
  );
}

function RoomFloor3D({ outline, selected, onSelectRoom }) {
  const assets = useAssets();
  const { geometry, outlineGeometry } = useMemo(() => {
    const shape = new THREE.Shape();
    outline.points.forEach((point, index) => {
      if (index === 0) shape.moveTo(point.x, point.z);
      else shape.lineTo(point.x, point.z);
    });
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: FLOOR_THICKNESS,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geo.rotateX(Math.PI / 2);
    const positions = [];
    for (const point of outline.points) positions.push(point.x, 0.035, point.z);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    return { geometry: geo, outlineGeometry: lineGeo };
  }, [outline.points]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => outlineGeometry.dispose(), [outlineGeometry]);

  const floorOptions = selected
    ? {
        roughness: 0.78,
        emissive: SELECT_COLOR,
        emissiveIntensity: 0.16,
      }
    : { roughness: 0.78 };
  const floorMaterial = assets.material(outline.floorColor, floorOptions);
  const slabMaterial = assets.material(SLAB_COLOR, { roughness: 0.9 });

  const handleClick = (event) => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onSelectRoom?.(outline.id);
  };

  return (
    <group
      name={`room-floor-${outline.id}`}
      userData={{
        role: "floor-room",
        roomId: outline.id,
        roomName: outline.name,
        selected: Boolean(selected),
      }}
      onClick={handleClick}
    >
      <mesh
        name="floor-slab"
        geometry={geometry}
        material={[floorMaterial, slabMaterial]}
        receiveShadow
        castShadow={false}
        userData={{ role: "floor-slab", roomId: outline.id }}
      />
      <lineLoop geometry={outlineGeometry}>
        <lineBasicMaterial color={selected ? SELECT_COLOR : "#8d7a64"} />
      </lineLoop>
    </group>
  );
}

function SelectionFrame({ widthM, depthM }) {
  const t = 0.035;
  const pad = 0.06;
  const w = widthM + pad * 2;
  const d = depthM + pad * 2;
  return (
    <group userData={{ role: "selection-frame" }}>
      {[-1, 1].map((side) => (
        <Box
          key={`x-${side}`}
          s={[w + t, t, t]}
          p={[0, 0.032, side * (d / 2)]}
          c={SELECT_COLOR}
          o={SELECT_OPTS}
          cast={false}
          receive={false}
        />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={`z-${side}`}
          s={[t, t, d]}
          p={[side * (w / 2), 0.032, 0]}
          c={SELECT_COLOR}
          o={SELECT_OPTS}
          cast={false}
          receive={false}
        />
      ))}
    </group>
  );
}

const CustomModelItem3D = memo(function CustomModelItem3D({
  item,
  roomId,
  factor,
  store,
  selected,
  onSelect,
  onStatus,
}) {
  const unavailable = item.modelAvailable === false;
  const [state, setState] = useState(() =>
    unavailable ? { status: "missing" } : { status: "loading" },
  );

  useEffect(() => {
    if (unavailable) {
      setState({ status: "missing" });
      onStatus?.(item.id, "missing");
      return undefined;
    }
    let active = true;
    setState({ status: "loading" });
    store
      .load(item.modelId)
      .then((entry) => {
        if (!active) return;
        const object = entry.scene.clone(true);
        setState({ status: "ready", object, metrics: entry.metrics });
        onStatus?.(item.id, "ready");
      })
      .catch((error) => {
        if (!active) return;
        const message =
          error instanceof ApiError
            ? error.message
            : describePreviewError(error);
        setState({ status: "error", message });
        onStatus?.(item.id, "error");
      });
    return () => {
      active = false;
    };
  }, [item.id, item.modelId, item.modelAvailable, onStatus, store, unavailable]);

  const W = Math.max(0.2, Number(item.width) * factor);
  const D = Math.max(0.2, Number(item.height) * factor);
  const rotationY = -((Number(item.rotation) || 0) * Math.PI) / 180;
  const xM = Number(item.x) * factor;
  const zM = Number(item.y) * factor;
  const ready = state.status === "ready" && state.object;
  let fitScale = 1;
  if (ready) {
    const bounds = state.metrics?.bounds ?? {};
    const modelW = Math.max(bounds.width ?? 0, 0.001);
    const modelD = Math.max(bounds.depth ?? 0, 0.001);
    const modelH = Math.max(bounds.height ?? 0, 0.001);
    const maxHeight = ROOM_HEIGHT - 0.12;
    fitScale = Math.min(W / modelW, D / modelD, maxHeight / modelH);
    if (!Number.isFinite(fitScale) || fitScale <= 0) fitScale = 1;
  }
  const placeholderH = Math.min(
    ROOM_HEIGHT - 0.25,
    Math.max(0.45, Math.min(W, D) * 0.9),
  );

  const handleClick = (event) => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onSelect?.();
  };

  return (
    <group
      name={`custom-model-${item.id}`}
      position={[xM, 0, zM]}
      rotation={[0, rotationY, 0]}
      onClick={handleClick}
      userData={{
        role: ready ? "custom-model" : "custom-model-placeholder",
        id: item.id,
        roomId,
        modelId: item.modelId,
        label: item.label ?? "",
        status: ready ? "ready" : state.status,
        selected: Boolean(selected),
        widthM: r4(W),
        depthM: r4(D),
        rotationDeg: Number(item.rotation) || 0,
      }}
    >
      {ready ? (
        <group scale={[fitScale, fitScale, fitScale]}>
          <primitive object={state.object} dispose={null} />
        </group>
      ) : (
        <Box
          s={[W * 0.82, placeholderH, D * 0.82]}
          p={[0, placeholderH / 2, 0]}
          c={SELECT_COLOR}
          o={{
            ...PLACEHOLDER_OPTS,
            opacity: state.status === "loading" ? 0.14 : 0.24,
          }}
          cast={false}
          receive={false}
          userData={{ role: "custom-model-placeholder-box", id: item.id }}
        />
      )}
      {selected && <SelectionFrame widthM={W} depthM={D} />}
    </group>
  );
});

function Lighting({ bounds }) {
  const size = Math.max(bounds.widthM, bounds.lengthM, 6);
  const mapSize = size > 24 ? 1536 : 1024;
  const reach = Math.max(8, size * 0.95);
  return (
    <>
      <ambientLight intensity={0.62} color="#fff6e9" />
      <hemisphereLight args={["#fff8ef", "#b6a38b", 0.72]} />
      <directionalLight
        castShadow
        position={[
          bounds.centerX + size * 0.55,
          Math.max(9, size * 0.95),
          bounds.centerZ + size * 0.45,
        ]}
        intensity={1.95}
        color="#fff1dd"
        shadow-mapSize-width={mapSize}
        shadow-mapSize-height={mapSize}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={0.1}
        shadow-camera-far={size * 4 + 30}
      />
      <directionalLight
        position={[
          bounds.centerX - size * 0.4,
          size * 0.5,
          bounds.centerZ - size * 0.45,
        ]}
        intensity={0.42}
        color="#dfe7f2"
      />
    </>
  );
}

function ShadowUpdater({ dependencyKey }) {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [dependencyKey, gl, invalidate]);
  return null;
}

function ReadySignal({ onReady }) {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    let first = 0;
    let second = 0;
    let third = 0;
    first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        gl.shadowMap.needsUpdate = true;
        invalidate();
        third = requestAnimationFrame(() => {
          onReady?.();
        });
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      cancelAnimationFrame(third);
    };
  }, [gl, invalidate, onReady]);
  return null;
}

function ContextWatcher({ onContextLost }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event) => {
      event.preventDefault();
      onContextLost?.();
    };
    canvas.addEventListener("webglcontextlost", handleLost, false);
    return () => canvas.removeEventListener("webglcontextlost", handleLost, false);
  }, [gl, onContextLost]);
  return null;
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------

const FLOOR_DIRECTION = new THREE.Vector3(0.5, 0.86, 0.78).normalize();
const ROOM_DIRECTION = new THREE.Vector3(0.48, 0.62, 0.86).normalize();

function CameraRig({ commandRef, bounds, mode, viewKey, resetToken }) {
  const controlsRef = useRef(null);
  const animationRef = useRef(null);
  const lastResetRef = useRef(resetToken);
  const { camera, size, invalidate } = useThree();

  const target = useMemo(
    () =>
      new THREE.Vector3(
        bounds.centerX,
        Math.min(1.15, ROOM_HEIGHT * 0.42),
        bounds.centerZ,
      ),
    [bounds.centerX, bounds.centerZ],
  );
  const direction = mode === "room" ? ROOM_DIRECTION : FLOOR_DIRECTION;
  const aspect = size.width / Math.max(size.height, 1);
  const fitDistance = useMemo(() => {
    const radius = Math.max(bounds.radius, 1.1);
    const verticalFov = THREE.MathUtils.degToRad(camera.fov || 40);
    const horizontalFov =
      2 * Math.atan(Math.tan(verticalFov / 2) * Math.max(aspect, 0.45));
    const limiting = Math.min(verticalFov, horizontalFov);
    const multiplier = mode === "room" ? 0.98 : 0.86;
    return THREE.MathUtils.clamp(
      (radius / Math.sin(limiting / 2)) * multiplier,
      2.2,
      220,
    );
  }, [aspect, bounds.radius, camera, mode]);

  const defaultStateRef = useRef(null);

  const animateTo = useCallback(
    (toPosition, toTarget, duration) => {
      const controls = controlsRef.current;
      if (!controls) return;
      if (!duration) {
        animationRef.current = null;
        camera.position.copy(toPosition);
        controls.target.copy(toTarget);
        controls.update();
        invalidate();
        return;
      }
      animationRef.current = {
        fromPosition: camera.position.clone(),
        fromTarget: controls.target.clone(),
        toPosition: toPosition.clone(),
        toTarget: toTarget.clone(),
        startedAt: performance.now(),
        duration,
      };
      invalidate();
    },
    [camera, controlsRef, invalidate],
  );

  const applyDefaultView = useCallback(
    (duration = 0) => {
      const position = target
        .clone()
        .addScaledVector(direction, fitDistance);
      defaultStateRef.current = {
        position: roundArray(position.toArray()),
        target: roundArray(target.toArray()),
        distance: r4(fitDistance),
      };
      animateTo(position, target, duration);
    },
    [animateTo, direction, fitDistance, target],
  );

  // Snap whenever the fitted view (mode, room, floor size, viewport) changes.
  useLayoutEffect(() => {
    applyDefaultView(0);
    // viewKey is included so switching rooms/modes refits immediately.
  }, [applyDefaultView, viewKey]);

  useEffect(() => {
    if (lastResetRef.current === resetToken) return;
    lastResetRef.current = resetToken;
    applyDefaultView(380);
  }, [applyDefaultView, resetToken]);

  const zoomBy = useCallback(
    (factor) => {
      const controls = controlsRef.current;
      if (!controls) return;
      const offset = camera.position.clone().sub(controls.target);
      const nextLength = THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance + 0.01,
        controls.maxDistance - 0.01,
      );
      offset.setLength(nextLength);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      invalidate();
    },
    [camera, controlsRef, invalidate],
  );

  useFrame(() => {
    const animation = animationRef.current;
    const controls = controlsRef.current;
    if (!animation || !controls) return;
    const elapsed = performance.now() - animation.startedAt;
    const progress = THREE.MathUtils.clamp(elapsed / animation.duration, 0, 1);
    const eased =
      progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    camera.position.lerpVectors(animation.fromPosition, animation.toPosition, eased);
    controls.target.lerpVectors(animation.fromTarget, animation.toTarget, eased);
    if (progress >= 1) animationRef.current = null;
    controls.update();
    invalidate();
  });

  useEffect(() => {
    const api = {
      fit: () => applyDefaultView(360),
      reset: () => applyDefaultView(420),
      zoomIn: () => zoomBy(0.82),
      zoomOut: () => zoomBy(1.22),
      zoomBy,
      getState: () => {
        const controls = controlsRef.current;
        const viewTarget = controls ? controls.target : target;
        return {
          position: roundArray(camera.position.toArray()),
          target: roundArray(viewTarget.toArray()),
          distance: r4(camera.position.distanceTo(viewTarget)),
          fov: camera.fov,
          aspect: r4(camera.aspect || aspect),
          animating: Boolean(animationRef.current),
          minDistance: controls ? r4(controls.minDistance) : null,
          maxDistance: controls ? r4(controls.maxDistance) : null,
        };
      },
    };
    commandRef.current = api;
    return () => {
      if (commandRef.current === api) commandRef.current = null;
    };
  }, [applyDefaultView, aspect, camera, commandRef, controlsRef, target, zoomBy]);

  const handleStart = useCallback(() => {
    animationRef.current = null;
  }, []);

  const minDistance = Math.max(0.7, bounds.radius * 0.16);
  const maxDistance = Math.max(18, bounds.radius * 5);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.78}
      zoomSpeed={0.86}
      panSpeed={0.82}
      screenSpacePanning={false}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={0.06}
      maxPolarAngle={Math.PI * 0.48}
      onStart={handleStart}
    />
  );
}

// ---------------------------------------------------------------------------
// Introspection (development only)
// ---------------------------------------------------------------------------

function buildSceneSnapshot(scene, camera, gl, commandRef, data, cutaway, frameCountRef) {
  scene.updateMatrixWorld(true);
  const walls = [];
  const rooms = [];
  const furniture = [];
  const customModels = [];
  const openings = [];
  let meshCount = 0;

  const worldPosition = (object) => {
    const vector = new THREE.Vector3();
    object.getWorldPosition(vector);
    return roundArray(vector.toArray());
  };

  scene.traverse((object) => {
    if (object.isMesh) meshCount += 1;
    const role = object.userData?.role;
    if (role === "floor-room") {
      const bounds = new THREE.Box3().setFromObject(object);
      rooms.push({
        id: object.userData.roomId,
        name: object.userData.roomName,
        selected: Boolean(object.userData.selected),
        bounds: {
          min: roundArray(bounds.min.toArray()),
          max: roundArray(bounds.max.toArray()),
        },
      });
    } else if (role === "floor-wall") {
      const renderedPieces = object.children.filter(
        (child) => child.userData?.role === "wall-piece",
      ).length;
      const renderedOpenings = object.children.filter(
        (child) => child.userData?.role === "opening",
      ).length;
      walls.push({
        id: object.userData.wallId,
        kind: object.userData.wallKind,
        roomId: object.userData.roomId ?? null,
        roomA: object.userData.roomA ?? null,
        roomB: object.userData.roomB ?? null,
        lengthM: object.userData.lengthM,
        heightM: object.userData.heightM,
        thicknessM: object.userData.thicknessM,
        openingDeclarations: object.userData.openings,
        renderedPieces,
        renderedOpenings,
        visible: object.visible,
        cutaway: Boolean(object.userData.cutaway),
        worldPosition: worldPosition(object),
      });
    } else if (role === "furniture") {
      let roomId = null;
      let parent = object.parent;
      while (parent && !roomId) {
        if (parent.userData?.roomId) roomId = parent.userData.roomId;
        parent = parent.parent;
      }
      furniture.push({
        id: object.userData.id,
        roomId,
        type: object.userData.type,
        modelKind: object.userData.modelKind,
        position: roundArray(object.position.toArray()),
        worldPosition: worldPosition(object),
        rotationY: r4(object.rotation.y),
        widthM: object.userData.widthM,
        depthM: object.userData.depthM,
        heightM: object.userData.heightM,
        selected: Boolean(object.userData.selected),
      });
    } else if (role === "custom-model" || role === "custom-model-placeholder") {
      customModels.push({
        id: object.userData.id,
        roomId: object.userData.roomId,
        modelId: object.userData.modelId,
        label: object.userData.label,
        status: object.userData.status,
        selected: Boolean(object.userData.selected),
        widthM: object.userData.widthM,
        depthM: object.userData.depthM,
        rotationDeg: object.userData.rotationDeg,
        position: roundArray(object.position.toArray()),
        worldPosition: worldPosition(object),
        meshes: (() => {
          let count = 0;
          object.traverse((child) => {
            if (child.isMesh) count += 1;
          });
          return count;
        })(),
      });
    } else if (role === "opening") {
      openings.push({
        connectionId: object.userData.connectionId,
        type: object.userData.openingType,
        widthM: object.userData.widthM,
        sillM: object.userData.sillM,
        topM: object.userData.topM,
        visible: object.visible,
      });
    }
  });

  return {
    version: "floor3d-1",
    viewMode: data.mode,
    roomId: data.roomId,
    unit: data.unit,
    factor: data.factor,
    cutaway: Boolean(cutaway),
    bounds: data.bounds,
    rooms,
    walls,
    furniture,
    customModels,
    openings,
    counts: {
      rooms: rooms.length,
      walls: walls.length,
      visibleWalls: walls.filter((wall) => wall.visible).length,
      cutawayWalls: walls.filter((wall) => wall.cutaway).length,
      sharedWalls: data.counts.sharedWalls,
      exteriorWalls: data.counts.exteriorWalls,
      openingDeclarations: data.counts.openings,
      openingAssemblies: openings.length,
      furniture: furniture.length,
      customModels: customModels.length,
      customModelsReady: customModels.filter((entry) => entry.status === "ready").length,
      customModelsMissing: customModels.filter((entry) => entry.status === "error" || entry.status === "missing").length,
      meshes: meshCount,
    },
    camera: commandRef.current?.getState?.() ?? {
      position: roundArray(camera.position.toArray()),
      target: [data.bounds.centerX, 1.1, data.bounds.centerZ],
    },
    renderer: {
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    },
    frameCount: frameCountRef.current,
  };
}

function IntrospectionBridge({ commandRef, data, cutaway, frameCountRef }) {
  const { scene, camera, gl } = useThree();
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const api = {
      version: "floor3d-1",
      getSnapshot: () =>
        buildSceneSnapshot(scene, camera, gl, commandRef, data, cutaway, frameCountRef),
      getData: () => data,
      command: (name) => {
        const fn = commandRef.current?.[name];
        return typeof fn === "function" ? fn() : null;
      },
      getState: () => commandRef.current?.getState?.() ?? null,
      project: (x, y, z) => {
        const vector = new THREE.Vector3(x, y, z).project(camera);
        const rect = gl.domElement.getBoundingClientRect();
        return {
          x: rect.left + ((vector.x + 1) / 2) * rect.width,
          y: rect.top + ((1 - vector.y) / 2) * rect.height,
          ndcZ: r4(vector.z),
        };
      },
      scene,
      camera,
      gl,
    };
    window.__SPACECRAFT_FLOOR3D__ = api;
    return () => {
      if (window.__SPACECRAFT_FLOOR3D__ === api) delete window.__SPACECRAFT_FLOOR3D__;
    };
  }, [camera, commandRef, cutaway, data, frameCountRef, gl, scene]);
  return null;
}

function FrameCounter({ frameCountRef }) {
  useFrame(() => {
    frameCountRef.current += 1;
  });
  return null;
}

// ---------------------------------------------------------------------------
// R3F scene + Canvas wrapper
// ---------------------------------------------------------------------------

function FloorScene({
  plan,
  data,
  mode,
  cutaway,
  assets,
  modelStore,
  selectedRoomId,
  selectedItemId,
  selectedConnectionId,
  onSelectRoom,
  onSelectItem,
  onSelectOpening,
  onClearSelection,
  commandRef,
  resetToken,
  viewKey,
  onModelStatus,
  onReady,
  onContextLost,
  frameCountRef,
}) {
  const center = data.bounds;
  const shadowKey = useMemo(
    () => `${data.mode}:${data.walls.length}:${data.rooms.length}:${plan.rooms?.length ?? 0}`,
    [data.mode, data.rooms.length, data.walls.length, plan.rooms?.length],
  );
  const objectsDependency = useMemo(() => {
    let count = 0;
    for (const room of plan.rooms ?? []) count += (room.items?.length ?? 0) + 1;
    return count;
  }, [plan.rooms]);

  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <Lighting bounds={data.bounds} />
      <AssetProvider cache={assets}>
        <group
          name="floor-scene"
          userData={{ role: "floor-scene", mode: data.mode }}
        >
          <mesh
            position={[center.centerX, -FLOOR_THICKNESS - 0.03, center.centerZ]}
            receiveShadow
            userData={{ role: "ground" }}
          >
            <boxGeometry
              args={[
                Math.max(60, center.widthM * 6),
                0.04,
                Math.max(60, center.lengthM * 6),
              ]}
            />
            <meshStandardMaterial color={GROUND_COLOR} roughness={1} />
          </mesh>

          {data.rooms.map((outline) => (
            <RoomFloor3D
              key={`floor-${outline.id}`}
              outline={outline}
              selected={outline.id === selectedRoomId}
              onSelectRoom={onSelectRoom}
            />
          ))}

          <WallLayer
            walls={data.walls}
            cutaway={cutaway}
            centerX={center.centerX}
            centerZ={center.centerZ}
            selectedConnectionId={selectedConnectionId}
            onSelectRoom={onSelectRoom}
            onSelectOpening={onSelectOpening}
          />

          {data.rooms.map((outline) => {
            const room = outline.room;
            const customItems = (room.items ?? []).filter(
              (item) => item && item.kind === "custom" && item.hidden !== true,
            );
            return (
              <group
                key={`objects-${room.id}`}
                name={`room-objects-${room.id}`}
                position={[room.x * data.factor, 0, room.y * data.factor]}
                userData={{ role: "room-objects", roomId: room.id }}
              >
                <FurnitureLayer
                  items={(room.items ?? []).filter((item) => item?.kind !== "custom")}
                  factor={data.factor}
                  selectedId={selectedItemId}
                  onSelect={(itemId) => onSelectItem?.(room.id, itemId)}
                />
                {customItems.map((item) => (
                  <CustomModelItem3D
                    key={`${item.id}-${item.modelId}`}
                    item={item}
                    roomId={room.id}
                    factor={data.factor}
                    store={modelStore}
                    selected={item.id === selectedItemId}
                    onSelect={() => onSelectItem?.(room.id, item.id)}
                    onStatus={onModelStatus}
                  />
                ))}
              </group>
            );
          })}
        </group>
      </AssetProvider>

      <CameraRig
        commandRef={commandRef}
        bounds={data.bounds}
        mode={data.mode}
        viewKey={viewKey}
        resetToken={resetToken}
      />
      <ShadowUpdater dependencyKey={`${shadowKey}:${objectsDependency}`} />
      <FrameCounter frameCountRef={frameCountRef} />
      <ContextWatcher onContextLost={onContextLost} />
      <ReadySignal onReady={onReady} />
      {import.meta.env.DEV && (
        <IntrospectionBridge
          commandRef={commandRef}
          data={data}
          cutaway={cutaway}
          frameCountRef={frameCountRef}
        />
      )}
    </>
  );
}

function Floor3DErrorCard({ message, onRetry, testId = "floor-3d-error" }) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#e9e0d2] p-4 sm:p-8"
      data-testid={testId}
      role="alert"
    >
      <div className="w-full max-w-[22rem] rounded-2xl border border-charcoal/10 bg-cream p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.55)] sm:p-7">
        <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta" aria-hidden="true" />
        <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
          3D view
        </p>
        <h3 className="mt-2.5 font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
          3D view hit a snag.
        </h3>
        <p className="mt-3 text-[0.84rem] leading-relaxed text-taupe">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-xl border border-espresso bg-espresso px-4 font-sans text-[0.78rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta"
          >
            Reload 3D view
          </button>
        )}
      </div>
    </div>
  );
}

class Floor3DBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Floor 3D view error:", error, info);
  }

  handleRetry() {
    this.setState({ error: null });
    this.props.onRetry?.();
  }

  render() {
    if (this.state.error) {
      return (
        <Floor3DErrorCard
          message="Something went wrong while building the 3D floor view. Your floor plan is safe and unchanged."
          onRetry={this.handleRetry}
        />
      );
    }
    return this.props.children;
  }
}

function Floor3DControls({ onCommand, disabled }) {
  return (
    <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-charcoal/10 bg-cream/95 p-1 shadow-[0_14px_34px_-24px_rgba(36,33,29,0.65)] backdrop-blur-sm">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onCommand("zoomOut")}
        aria-label="Zoom 3D view out"
        title="Zoom out"
        data-testid="floor-3d-zoom-out"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-40"
      >
        <MinusIcon className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onCommand("zoomIn")}
        aria-label="Zoom 3D view in"
        title="Zoom in"
        data-testid="floor-3d-zoom-in"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-40"
      >
        <PlusIcon className="h-3.5 w-3.5" />
      </button>
      <span className="mx-0.5 my-1.5 w-px bg-charcoal/10" aria-hidden="true" />
      <button
        type="button"
        disabled={disabled}
        onClick={() => onCommand("fit")}
        aria-label="Fit floor in 3D view"
        title="Fit floor"
        data-testid="floor-3d-fit"
        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FitIcon className="h-3.5 w-3.5" />
        Fit
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onCommand("reset")}
        aria-label="Reset 3D view"
        title="Reset view"
        data-testid="floor-3d-reset"
        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ResetViewIcon className="h-3.5 w-3.5" />
        Reset
      </button>
    </div>
  );
}

export default function Floor3D({
  plan,
  mode = "floor",
  roomId = null,
  selectedRoomId = null,
  selectedItemId = null,
  selectedConnectionId = null,
  cutaway = true,
  resetToken = 0,
  onSelectRoom,
  onSelectItem,
  onSelectOpening,
  onClearSelection,
  onReady,
}) {
  const [webgl] = useState(() => detectWebGL());
  const [resetKey, setResetKey] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [ready, setReady] = useState(false);
  const [runtimeIssues, setRuntimeIssues] = useState({});
  const commandRef = useRef(null);
  const frameCountRef = useRef(0);

  const assets = useMemo(() => createAssetCache(), []);
  useEffect(() => {
    assets.cancelDispose();
    return () => {
      assets.scheduleDispose();
    };
  }, [assets]);

  const modelStore = useMemo(() => createModelStore(), []);
  useEffect(() => () => modelStore.dispose(), [modelStore]);

  useEffect(() => {
    setRuntimeIssues({});
    setReady(false);
    setContextLost(false);
  }, [plan?.id, resetKey]);

  const data = useMemo(
    () =>
      buildFloor3DSceneData(
        {
          unit: plan?.unit,
          width: plan?.width,
          length: plan?.length,
          rooms: plan?.rooms,
          connections: plan?.connections,
        },
        { mode, roomId },
      ),
    [mode, plan?.connections, plan?.length, plan?.rooms, plan?.unit, plan?.width, roomId],
  );

  const reportModelStatus = useCallback((itemId, status) => {
    if (status === "error" || status === "missing") {
      setRuntimeIssues((prev) =>
        prev[itemId] === status ? prev : { ...prev, [itemId]: status },
      );
    } else {
      setRuntimeIssues((prev) => {
        if (!(itemId in prev)) return prev;
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    }
  }, []);

  const handleContextLost = useCallback(() => {
    setContextLost(true);
  }, []);

  const handleReady = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  const handleCommand = useCallback((name) => {
    commandRef.current?.[name]?.();
  }, []);

  const missingItemCount = useMemo(() => {
    let count = 0;
    for (const room of plan?.rooms ?? []) {
      for (const item of room.items ?? []) {
        if (item.kind !== "custom") continue;
        if (item.modelAvailable === false || runtimeIssues[item.id]) count += 1;
      }
    }
    return count;
  }, [plan?.rooms, runtimeIssues]);

  const noRooms = data.rooms.length === 0;
  const viewKey = `${mode}:${roomId ?? "all"}:${plan?.unit}:${data.rooms.length}:${r4(data.bounds.widthM)}:${r4(data.bounds.lengthM)}`;
  const canvasDisabled = contextLost || noRooms || !webgl;

  return (
    <div
      className="floor-3d-shell relative h-full min-h-[22rem] w-full overflow-hidden bg-[#e9e0d2]"
      data-testid="floor-3d-view"
      data-view-mode={mode}
      data-cutaway={cutaway ? "on" : "off"}
      data-ready={ready ? "true" : "false"}
      data-room-id={roomId ?? ""}
    >
      {webgl && !noRooms && !contextLost && (
        <Floor3DBoundary
          key={resetKey}
          onRetry={() => {
            setRuntimeIssues({});
            setReady(false);
            setResetKey((value) => value + 1);
          }}
        >
          <div className="absolute inset-0" data-testid="floor-3d-canvas">
            <Canvas
              shadows="soft"
              frameloop="demand"
              dpr={[1, 1.65]}
              camera={{
                fov: 40,
                near: 0.05,
                far: 600,
                position: [8, 9, 10],
              }}
              gl={{
                antialias: true,
                alpha: false,
                powerPreference: "high-performance",
              }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 1.04;
                gl.shadowMap.autoUpdate = false;
                gl.shadowMap.needsUpdate = true;
              }}
              onPointerMissed={() => onClearSelection?.()}
            >
              <FloorScene
                plan={plan}
                data={data}
                mode={mode}
                cutaway={cutaway}
                assets={assets}
                modelStore={modelStore}
                selectedRoomId={selectedRoomId}
                selectedItemId={selectedItemId}
                selectedConnectionId={selectedConnectionId}
                onSelectRoom={onSelectRoom}
                onSelectItem={onSelectItem}
                onSelectOpening={onSelectOpening}
                onClearSelection={onClearSelection}
                commandRef={commandRef}
                resetToken={resetToken}
                viewKey={viewKey}
                onModelStatus={reportModelStatus}
                onReady={handleReady}
                onContextLost={handleContextLost}
                frameCountRef={frameCountRef}
              />
            </Canvas>
          </div>
        </Floor3DBoundary>
      )}

      {!webgl && (
        <Floor3DErrorCard
          testId="floor-3d-error"
          message="3D views aren't available in this browser or device. Enable WebGL or try another browser. Your floor plan is still fully editable in 2D."
        />
      )}

      {webgl && noRooms && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#e9e0d2] p-4 sm:p-8"
          data-testid="floor-3d-empty"
        >
          <div className="w-full max-w-[23rem] rounded-2xl border border-charcoal/10 bg-cream p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.55)] sm:p-7">
            <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta" aria-hidden="true" />
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              3D floor view
            </p>
            <h3 className="mt-2.5 font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
              {mode === "room" ? "Choose a room to inspect." : "Your floor is waiting for rooms."}
            </h3>
            <p className="mt-3 text-[0.84rem] leading-relaxed text-taupe">
              {mode === "room"
                ? "Select any room on the floor plan or in the room list, then open Individual Room view to inspect it up close."
                : "Add rooms in the 2D Floor Plan, then return here to walk around the finished layout in 3D."}
            </p>
          </div>
        </div>
      )}

      {webgl && !noRooms && contextLost && (
        <Floor3DErrorCard
          testId="floor-3d-error"
          message="The 3D view stopped responding. Reload it to continue exploring your floor plan. Nothing in your plan was changed."
          onRetry={() => {
            setContextLost(false);
            setRuntimeIssues({});
            setReady(false);
            setResetKey((value) => value + 1);
          }}
        />
      )}

      {!ready && webgl && !noRooms && !contextLost && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
          data-testid="floor-3d-loading"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-charcoal/10 bg-cream/95 px-5 py-3.5 shadow-[0_20px_50px_-30px_rgba(36,33,29,0.5)]">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            <span className="font-sans text-[0.78rem] font-semibold text-charcoal">
              Preparing 3D view
            </span>
          </div>
        </div>
      )}

      {!noRooms && webgl && !contextLost && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 flex flex-col items-end gap-2 sm:right-4 sm:top-4">
          <Floor3DControls onCommand={handleCommand} disabled={!ready} />
        </div>
      )}

      {missingItemCount > 0 && (
        <div
          role="status"
          data-testid="floor-3d-missing-models"
          className="pointer-events-none absolute left-3 top-3 z-20 max-w-[min(20rem,calc(100%-7rem))] rounded-xl border border-terracotta/35 bg-cream/95 px-3.5 py-2.5 font-sans text-[0.74rem] leading-relaxed text-charcoal shadow-[0_14px_34px_-24px_rgba(36,33,29,0.65)] backdrop-blur-sm sm:left-4 sm:top-4"
        >
          {missingItemCount === 1
            ? "1 placed model is unavailable in 3D. Its footprint is shown as a placeholder."
            : `${missingItemCount} placed models are unavailable in 3D. Their footprints are shown as placeholders.`}
        </div>
      )}

      {!noRooms && webgl && !contextLost && (
        <p className="pointer-events-none absolute bottom-3 left-3 z-20 hidden rounded-full border border-charcoal/10 bg-cream/88 px-3.5 py-1.5 font-sans text-[0.72rem] font-medium text-taupe shadow-[0_10px_30px_-24px_rgba(36,33,29,0.6)] backdrop-blur-sm sm:bottom-4 sm:left-4 sm:block">
          Drag to orbit &middot; Scroll to zoom &middot; Right-drag to pan
        </p>
      )}
    </div>
  );
}
