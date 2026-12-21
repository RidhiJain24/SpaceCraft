import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { createAssetCache } from "./assets";
import { AssetProvider } from "./AssetContext";
import { Room3D } from "./Room3D";
import { FurnitureLayer } from "./Furniture3D";
import {
  FLOOR_THICKNESS,
  ROOM_HEIGHT,
  WALL_THICKNESS,
  unitToMetres,
} from "./constants";
import { WALLS } from "./openingLayout";

const BACKGROUND = "#e9e0d2";
const DEFAULT_DIRECTION = new THREE.Vector3(0.56, 0.64, 0.94).normalize();
const TARGET_Y = ROOM_HEIGHT * 0.42;

function round(value, digits = 4) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function roundArray(values, digits = 4) {
  return values.map((value) => round(value, digits));
}

function CameraRig({ commandRef, widthM, lengthM }) {
  const orbitRef = useRef(null);
  const animationRef = useRef(null);
  const { camera, invalidate } = useThree();

  const getFitDistance = useCallback(
    (aspect) => {
      const radius =
        0.5 *
        Math.sqrt(
          widthM * widthM + lengthM * lengthM + ROOM_HEIGHT * ROOM_HEIGHT,
        );
      const verticalFov = THREE.MathUtils.degToRad(camera.fov || 42);
      const horizontalFov =
        2 *
        Math.atan(
          Math.tan(verticalFov / 2) *
            Math.max(aspect || camera.aspect || 1, 0.35),
        );
      const limiting = Math.min(verticalFov, horizontalFov);
      return THREE.MathUtils.clamp(
        (radius / Math.sin(limiting / 2)) * 1.04,
        1.8,
        120,
      );
    },
    [camera, widthM, lengthM],
  );

  const roomCenter = useCallback(
    () => new THREE.Vector3(widthM / 2, TARGET_Y, lengthM / 2),
    [widthM, lengthM],
  );

  const maxDistance = useMemo(
    () => Math.max(14, (widthM + lengthM) * 2.4),
    [widthM, lengthM],
  );

  const animateTo = useCallback(
    (toPos, toTarget, duration) => {
      const controls = orbitRef.current;
      if (!controls) return;
      if (!duration) {
        animationRef.current = null;
        camera.position.copy(toPos);
        controls.target.copy(toTarget);
        controls.update();
        invalidate();
        return;
      }
      animationRef.current = {
        fromPos: camera.position.clone(),
        fromTarget: controls.target.clone(),
        toPos: toPos.clone(),
        toTarget: toTarget.clone(),
        start: performance.now(),
        duration,
      };
      invalidate();
    },
    [camera, invalidate],
  );

  const reset = useCallback(
    (duration = 560) => {
      const center = roomCenter();
      const distance = getFitDistance(camera.aspect);
      const position = center
        .clone()
        .addScaledVector(DEFAULT_DIRECTION, distance);
      animateTo(position, center, duration);
    },
    [animateTo, camera, getFitDistance, roomCenter],
  );

  const fit = useCallback(
    (duration = 460) => {
      const controls = orbitRef.current;
      if (!controls) return;
      const center = roomCenter();
      const direction = camera.position.clone().sub(controls.target);
      if (direction.lengthSq() < 1e-6) direction.copy(DEFAULT_DIRECTION);
      direction.normalize();
      const distance = getFitDistance(camera.aspect);
      const position = center.clone().addScaledVector(direction, distance);
      animateTo(position, center, duration);
    },
    [animateTo, camera, getFitDistance, roomCenter],
  );

  const zoomBy = useCallback(
    (factor) => {
      const controls = orbitRef.current;
      if (!controls) return;
      animationRef.current = null;
      const offset = camera.position.clone().sub(controls.target);
      const currentDistance = offset.length();
      if (currentDistance < 1e-5) return;
      const nextDistance = THREE.MathUtils.clamp(
        currentDistance * factor,
        0.7,
        maxDistance,
      );
      const position = controls.target
        .clone()
        .add(offset.normalize().multiplyScalar(nextDistance));
      animateTo(position, controls.target.clone(), 260);
    },
    [animateTo, camera, maxDistance],
  );

  // Snap to the default three-quarter view whenever the room dimensions change
  // (and on first mount). Subsequent interactions keep the user's camera.
  useLayoutEffect(() => {
    reset(0);
  }, [reset, widthM, lengthM]);

  useFrame(() => {
    const animation = animationRef.current;
    const controls = orbitRef.current;
    if (!animation || !controls) return;
    const elapsed = performance.now() - animation.start;
    const progress = THREE.MathUtils.clamp(elapsed / animation.duration, 0, 1);
    const eased =
      progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    camera.position.lerpVectors(
      animation.fromPos,
      animation.toPos,
      eased,
    );
    controls.target.lerpVectors(
      animation.fromTarget,
      animation.toTarget,
      eased,
    );
    if (progress >= 1) animationRef.current = null;
    controls.update();
    invalidate();
  });

  useEffect(() => {
    const api = {
      fit: () => fit(),
      reset: () => reset(),
      zoomIn: () => zoomBy(0.82),
      zoomOut: () => zoomBy(1.22),
      zoomBy: (factor) => zoomBy(factor),
      getState: () => {
        const controls = orbitRef.current;
        const target = controls ? controls.target : roomCenter();
        return {
          position: roundArray(camera.position.toArray()),
          target: roundArray(target.toArray()),
          distance: round(camera.position.distanceTo(target)),
          fov: camera.fov,
          aspect: round(camera.aspect, 3),
          animating: Boolean(animationRef.current),
        };
      },
    };
    commandRef.current = api;
    return () => {
      if (commandRef.current === api) commandRef.current = null;
    };
  }, [camera, commandRef, fit, reset, roomCenter, zoomBy]);

  const handleStart = useCallback(() => {
    animationRef.current = null;
  }, []);

  return (
    <OrbitControls
      ref={orbitRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.78}
      zoomSpeed={0.85}
      panSpeed={0.8}
      minDistance={0.65}
      maxDistance={maxDistance}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={handleStart}
    />
  );
}

function Lighting({ widthM, lengthM }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  const extent = Math.max(widthM, lengthM) * 0.8 + 2.2;
  const cx = widthM / 2;
  const cz = lengthM / 2;

  return (
    <>
      <ambientLight intensity={0.38} color="#fff4e6" />
      <hemisphereLight args={["#fff7ec", "#a89680", 0.85]} />
      <primitive object={target} position={[cx, 0.4, cz]} />
      <directionalLight
        position={[
          cx + extent * 0.75,
          6.2 + extent * 0.55,
          cz + extent * 0.62,
        ]}
        target={target}
        intensity={2.15}
        color="#fff0d8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-extent}
        shadow-camera-right={extent}
        shadow-camera-top={extent}
        shadow-camera-bottom={-extent}
        shadow-camera-near={0.5}
        shadow-camera-far={extent * 4 + 12}
        shadow-bias={-0.0004}
        shadow-normalBias={0.028}
      />
      <directionalLight
        position={[
          cx - extent * 0.7,
          4.5 + extent * 0.35,
          cz - extent * 0.55,
        ]}
        intensity={0.5}
        color="#dfe7f2"
      />
    </>
  );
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
    return () => {
      canvas.removeEventListener("webglcontextlost", handleLost, false);
    };
  }, [gl, onContextLost]);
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

function buildSceneSnapshot(scene, camera, gl, commandRef, room, factor) {
  scene.updateMatrixWorld(true);
  const widthM = room.width * factor;
  const lengthM = room.length * factor;
  const walls = [];
  const architecture = [];
  const furniture = [];
  const lights = [];
  let floor = null;
  let floorSlab = null;
  let meshCount = 0;
  let totalObjects = 0;

  const worldPosition = (object) => {
    const vector = new THREE.Vector3();
    object.getWorldPosition(vector);
    return roundArray(vector.toArray());
  };

  scene.traverse((object) => {
    totalObjects += 1;
    if (object.isMesh) meshCount += 1;
    if (object.isLight) {
      lights.push({
        type: object.type,
        intensity: round(object.intensity, 3),
        color: object.color ? `#${object.color.getHexString()}` : null,
        castShadow: Boolean(object.castShadow),
        position: roundArray(object.position.toArray()),
      });
    }
    const data = object.userData || {};
    if (data.role === "wall") {
      const renderedPieces = [];
      const renderedBaseboards = [];
      let elementMeshes = 0;
      object.traverse((child) => {
        const childData = child.userData || {};
        if (child.isMesh && childData.role === "wall-piece") {
          renderedPieces.push({
            position: roundArray(child.position.toArray()),
            scale: roundArray(child.scale.toArray()),
          });
        }
        if (child.isMesh && childData.role === "baseboard") {
          renderedBaseboards.push({
            position: roundArray(child.position.toArray()),
            scale: roundArray(child.scale.toArray()),
          });
        }
        if (child !== object && childData.role === "architecture") {
          elementMeshes += 1;
        }
      });
      walls.push({
        wall: data.wall,
        groupName: object.name,
        lengthM: data.lengthM,
        heightM: data.heightM,
        thicknessM: data.thicknessM,
        bounds: data.bounds,
        pieces: data.pieces,
        renderedPieces,
        baseboards: renderedBaseboards,
        openings: data.openings,
        cutaway: Boolean(data.cutaway),
        visible: object.visible,
        position: roundArray(object.position.toArray()),
        rotationY: round(object.rotation.y),
        worldPosition: worldPosition(object),
        architectureDescendants: elementMeshes,
      });
    }
    if (data.role === "architecture") {
      let meshes = 0;
      const parts = {
        doorLeaves: [],
        slidingPanels: [],
        windowSashes: 0,
        mullions: 0,
        glass: 0,
      };
      object.traverse((child) => {
        if (child.isMesh) meshes += 1;
        const role = child.userData?.role;
        if (role === "door-leaf") {
          parts.doorLeaves.push({
            hinge: child.userData.hinge ?? null,
            swingAngle: round(child.userData.swingAngle ?? child.rotation.y),
            x: round(child.position.x),
            z: round(child.position.z),
          });
        } else if (role === "sliding-panel") {
          parts.slidingPanels.push({
            panel: child.userData.panel ?? null,
            x: round(child.position.x),
            z: round(child.position.z),
          });
        } else if (role === "window-sash") {
          parts.windowSashes += 1;
        } else if (role === "window-mullion") {
          parts.mullions += 1;
        } else if (role === "glass") {
          parts.glass += 1;
        }
      });
      architecture.push({
        id: data.id,
        type: data.type,
        elementType: data.elementType,
        wall: data.wall,
        offsetM: round(data.offsetM),
        widthM: round(data.widthM),
        finish: data.finish,
        glazed: Boolean(data.glazed),
        swing: data.swing,
        hinge: data.hinge,
        selected: Boolean(data.selected),
        opening: data.opening,
        meshes,
        parts,
        position: roundArray(object.position.toArray()),
        rotationY: round(object.rotation.y),
        worldPosition: worldPosition(object),
      });
    }
    if (data.role === "furniture") {
      let meshes = 0;
      object.traverse((child) => {
        if (child.isMesh) meshes += 1;
      });
      const bounds = new THREE.Box3().setFromObject(object);
      furniture.push({
        id: data.id,
        type: data.type,
        modelKind: data.modelKind,
        modelName: data.modelName,
        widthM: round(data.widthM),
        depthM: round(data.depthM),
        heightM: round(data.heightM),
        rotationDeg: data.rotationDeg,
        finish: data.finish,
        selected: Boolean(data.selected),
        xM: round(object.position.x),
        zM: round(object.position.z),
        position: roundArray(object.position.toArray()),
        rotationY: round(object.rotation.y),
        worldPosition: worldPosition(object),
        meshes,
        bounds: {
          min: roundArray(bounds.min.toArray()),
          max: roundArray(bounds.max.toArray()),
          size: roundArray(bounds.getSize(new THREE.Vector3()).toArray()),
        },
      });
    }
    if (data.role === "floor") {
      floor = {
        widthM: data.widthM,
        lengthM: data.lengthM,
        thicknessM: data.thicknessM,
        topY: data.topY,
      };
      object.traverse((child) => {
        if (child.isMesh && child.userData?.role === "floor-slab") {
          floorSlab = {
            position: roundArray(child.position.toArray()),
            scale: roundArray(child.scale.toArray()),
          };
        }
      });
    }
  });

  walls.sort((a, b) => WALLS.indexOf(a.wall) - WALLS.indexOf(b.wall));

  const cameraState = commandRef.current?.getState?.() ?? {
    position: roundArray(camera.position.toArray()),
    target: roundArray([widthM / 2, TARGET_Y, lengthM / 2]),
    distance: round(
      camera.position.distanceTo(
        new THREE.Vector3(widthM / 2, TARGET_Y, lengthM / 2),
      ),
    ),
    fov: camera.fov,
    aspect: round(camera.aspect, 3),
    animating: false,
  };

  return {
    version: 1,
    room: {
      width: room.width,
      length: room.length,
      unit: room.unit,
      widthM: round(widthM),
      lengthM: round(lengthM),
      factor,
      heightM: ROOM_HEIGHT,
      wallThicknessM: WALL_THICKNESS,
      floorThicknessM: FLOOR_THICKNESS,
    },
    floor: floor ? { ...floor, slab: floorSlab } : null,
    walls,
    architecture,
    furniture,
    lights,
    camera: cameraState,
    counts: {
      walls: walls.length,
      wallPieces: walls.reduce(
        (sum, wall) => sum + wall.renderedPieces.length,
        0,
      ),
      baseboards: walls.reduce(
        (sum, wall) => sum + wall.baseboards.length,
        0,
      ),
      openings: walls.reduce((sum, wall) => sum + wall.openings.length, 0),
      architecture: architecture.length,
      furniture: furniture.length,
      furnitureDetailed: furniture.filter(
        (item) => item.modelKind === "detailed",
      ).length,
      furnitureSimplified: furniture.filter(
        (item) => item.modelKind === "simplified",
      ).length,
      meshes: meshCount,
      lights: lights.length,
      objects: totalObjects,
    },
    renderer: {
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    },
  };
}

function IntrospectionBridge({ commandRef, room, factor }) {
  const { scene, camera, gl } = useThree();
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const api = {
      version: 1,
      getSnapshot: () =>
        buildSceneSnapshot(scene, camera, gl, commandRef, room, factor),
      command: (name, arg) => {
        const fn = commandRef.current?.[name];
        return typeof fn === "function" ? fn(arg) : null;
      },
      project: (x, y, z) => {
        const vector = new THREE.Vector3(x, y, z).project(camera);
        const rect = gl.domElement.getBoundingClientRect();
        return {
          x: rect.left + ((vector.x + 1) / 2) * rect.width,
          y: rect.top + ((1 - vector.y) / 2) * rect.height,
          ndcZ: round(vector.z),
        };
      },
      scene,
      camera,
      gl,
    };
    window.__SPACECRAFT_3D__ = api;
    return () => {
      if (window.__SPACECRAFT_3D__ === api) delete window.__SPACECRAFT_3D__;
    };
  }, [camera, commandRef, factor, gl, room, scene]);
  return null;
}

function Scene3D({
  room,
  items,
  selectedId,
  onSelect,
  commandRef,
  onReady,
  onContextLost,
}) {
  const factor = unitToMetres(1, room.unit) || 1;
  const widthM = room.width * factor;
  const lengthM = room.length * factor;
  const assets = useMemo(() => createAssetCache(), []);

  useEffect(() => {
    assets.cancelDispose();
    return () => {
      assets.scheduleDispose();
    };
  }, [assets]);

  const handleMissed = useCallback(() => {
    onSelect?.(null);
  }, [onSelect]);

  return (
    <Canvas
      shadows="soft"
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{
        fov: 42,
        near: 0.05,
        far: 250,
        position: [widthM + 4, ROOM_HEIGHT * 2, lengthM + 5],
      }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = true;
      }}
      onPointerMissed={handleMissed}
    >
      <color attach="background" args={[BACKGROUND]} />
      <Lighting widthM={widthM} lengthM={lengthM} />
      <AssetProvider cache={assets}>
        <Room3D
          room={room}
          items={items}
          factor={factor}
          selectedId={selectedId}
          onSelect={onSelect}
        />
        <FurnitureLayer
          items={items}
          factor={factor}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      </AssetProvider>
      <CameraRig
        commandRef={commandRef}
        widthM={widthM}
        lengthM={lengthM}
      />
      <ContextWatcher onContextLost={onContextLost} />
      <ReadySignal onReady={onReady} />
      {import.meta.env.DEV && (
        <IntrospectionBridge
          commandRef={commandRef}
          room={room}
          factor={factor}
        />
      )}
    </Canvas>
  );
}

export default memo(Scene3D);
