import {
  Component,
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
import { ApiError, modelsApi } from "../lib/api";
import { describePreviewError, loadPreviewModel } from "./gltfPreview";
import { ResetViewIcon } from "../components/ui/Icons";

const DEFAULT_DIRECTION = new THREE.Vector3(0.62, 0.42, 0.95).normalize();
const FOV = 38;

function supportsWebGL() {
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

function roundArray(values, digits = 4) {
  const factor = 10 ** digits;
  return values.map((value) => Math.round((value + Number.EPSILON) * factor) / factor);
}

function PreviewErrorOverlay({ message, onRetry, onClose, testId = "model-preview-error" }) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#e9e0d2]/95 p-4 sm:p-8"
      data-testid={testId}
    >
      <div
        role="alert"
        className="w-full max-w-[24rem] rounded-2xl border border-charcoal/10 bg-cream p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.55)] sm:p-7"
      >
        <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta" aria-hidden="true" />
        <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
          Model preview
        </p>
        <h3 className="mt-2.5 font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
          We couldn&rsquo;t preview this model.
        </h3>
        <p className="mt-3 text-[0.84rem] leading-relaxed text-taupe">{message}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-espresso bg-espresso px-4 font-sans text-[0.76rem] font-semibold text-ivory transition-all duration-200 hover:border-terracotta hover:bg-terracotta"
            >
              Try again
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-4 font-sans text-[0.76rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white"
            >
              Close preview
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

class PreviewCanvasBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Model preview render error:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <PreviewErrorOverlay
          message="Something went wrong while rendering this model. Your uploaded file is safe and unchanged."
          onRetry={this.props.onRetry}
          onClose={this.props.onClose}
        />
      );
    }
    return this.props.children;
  }
}

function PreviewCameraRig({
  commandRef,
  controlsRef,
  defaultStateRef,
  metrics,
}) {
  const animationRef = useRef(null);
  const { camera, size, invalidate } = useThree();

  const target = useMemo(
    () => new THREE.Vector3(...metrics.bounds.center),
    [metrics],
  );
  const radius = Math.max(metrics.radius, 0.25);
  const aspect = size.width / Math.max(size.height, 1);

  const fitDistance = useMemo(() => {
    const verticalFov = THREE.MathUtils.degToRad(camera.fov || FOV);
    const horizontalFov =
      2 * Math.atan(Math.tan(verticalFov / 2) * Math.max(aspect, 0.45));
    const limiting = Math.min(verticalFov, horizontalFov);
    return THREE.MathUtils.clamp(
      (radius / Math.sin(limiting / 2)) * 1.16,
      radius * 1.4 + 0.4,
      40,
    );
  }, [aspect, camera, radius]);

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
    (duration = 460) => {
      const distance = fitDistance;
      const position = target.clone().addScaledVector(DEFAULT_DIRECTION, distance);
      defaultStateRef.current = {
        position: roundArray(position.toArray()),
        target: roundArray(target.toArray()),
        distance: Math.round(distance * 10000) / 10000,
      };
      animateTo(position, target, duration);
    },
    [animateTo, defaultStateRef, fitDistance, target],
  );

  useLayoutEffect(() => {
    applyDefaultView(0);
  }, [applyDefaultView]);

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
      reset: () => applyDefaultView(460),
      fit: () => applyDefaultView(420),
      getState: () => {
        const controls = controlsRef.current;
        const viewTarget = controls ? controls.target : target;
        return {
          position: roundArray(camera.position.toArray()),
          target: roundArray(viewTarget.toArray()),
          distance:
            Math.round(camera.position.distanceTo(viewTarget) * 10000) / 10000,
          animating: Boolean(animationRef.current),
        };
      },
    };
    commandRef.current = api;
    return () => {
      if (commandRef.current === api) commandRef.current = null;
    };
  }, [applyDefaultView, camera, commandRef, controlsRef, target]);

  const handleStart = useCallback(() => {
    animationRef.current = null;
  }, []);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.8}
      zoomSpeed={0.9}
      panSpeed={0.8}
      minDistance={Math.max(0.4, radius * 0.35)}
      maxDistance={Math.max(12, radius * 10)}
      minPolarAngle={0.08}
      maxPolarAngle={Math.PI * 0.92}
      onStart={handleStart}
    />
  );
}

function PreviewScene({
  model,
  preview,
  commandRef,
  onContextLost,
}) {
  const controlsRef = useRef(null);
  const defaultStateRef = useRef(null);
  const frameCountRef = useRef(0);
  const { gl, camera } = useThree();
  const { metrics, scene } = preview;
  const { bounds } = metrics;
  const groundRadius = Math.max(2.4, metrics.radius * 2.5);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event) => {
      event.preventDefault();
      onContextLost?.();
    };
    canvas.addEventListener("webglcontextlost", handleLost, false);
    return () => canvas.removeEventListener("webglcontextlost", handleLost, false);
  }, [gl, onContextLost]);

  useFrame(() => {
    frameCountRef.current += 1;
  });

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;

    const api = {
      version: "model-preview-3a",
      modelId: model.id,
      getSnapshot() {
        const controls = controlsRef.current;
        const cameraState = commandRef.current?.getState?.() ?? null;
        return {
          modelId: model.id,
          format: model.format,
          loaded: true,
          frameCount: frameCountRef.current,
          meshCount: metrics.meshCount,
          triangleCount: metrics.triangleCount,
          animationCount: metrics.animationCount,
          bounds: metrics.bounds,
          radius: metrics.radius,
          sourceSize: metrics.sourceSize,
          camera: cameraState,
          defaultView: defaultStateRef.current,
          target: controls ? roundArray(controls.target.toArray()) : null,
          renderer: {
            calls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            geometries: gl.info.memory.geometries,
            textures: gl.info.memory.textures,
          },
        };
      },
      command(name) {
        if (name === "reset") {
          commandRef.current?.reset?.();
          return true;
        }
        if (name === "snapshot") return api.getSnapshot();
        return false;
      },
      cameraPosition() {
        return roundArray(camera.position.toArray());
      },
    };

    window.__SPACECRAFT_MODEL_PREVIEW__ = api;
    return () => {
      if (window.__SPACECRAFT_MODEL_PREVIEW__ === api) {
        delete window.__SPACECRAFT_MODEL_PREVIEW__;
      }
    };
  }, [camera, commandRef, gl, metrics, model.format, model.id]);

  return (
    <>
      <color attach="background" args={["#e9e0d2"]} />
      <ambientLight intensity={0.82} color="#fff5e8" />
      <hemisphereLight args={["#fff8ee", "#b29d84", 0.72]} />
      <directionalLight
        castShadow
        position={[3.4, 5.4, 4]}
        intensity={2.1}
        color="#fff1dc"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.6}
        shadow-camera-bottom={-2.2}
        shadow-camera-near={0.1}
        shadow-camera-far={20}
      />
      <directionalLight position={[-4, 2.4, -3.2]} intensity={0.62} color="#dfe7f2" />

      <primitive object={scene} dispose={null} />

      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, bounds.floorY - 0.004, 0]}
        receiveShadow
        name="preview-ground"
      >
        <circleGeometry args={[groundRadius, 64]} />
        <meshStandardMaterial color="#d8cab8" roughness={1} metalness={0} />
      </mesh>

      <PreviewCameraRig
        commandRef={commandRef}
        controlsRef={controlsRef}
        defaultStateRef={defaultStateRef}
        metrics={metrics}
      />
    </>
  );
}

function PreviewCanvas({ model, preview, commandRef, onContextLost }) {
  return (
    <Canvas
      shadows="soft"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{
        fov: FOV,
        near: 0.01,
        far: 80,
        position: [3, 2.4, 4],
      }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
      className="absolute inset-0"
      aria-label={`Interactive 3D preview of ${model.name}`}
      data-testid="model-preview-canvas"
    >
      <PreviewScene
        model={model}
        preview={preview}
        commandRef={commandRef}
        onContextLost={onContextLost}
      />
    </Canvas>
  );
}

function PreviewLoadingOverlay({ model }) {
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#e9e0d2] p-4"
      data-testid="model-preview-loading"
    >
      <div
        role="status"
        aria-live="polite"
        className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-charcoal/10 bg-cream/95 px-6 py-5 text-center shadow-[0_20px_50px_-30px_rgba(36,33,29,0.5)]"
      >
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
          aria-hidden="true"
        />
        <p className="font-sans text-[0.78rem] font-semibold text-charcoal">
          Preparing model&hellip;
        </p>
        <p className="max-w-[16rem] truncate font-sans text-[0.74rem] text-taupe">
          {model.originalFilename}
        </p>
      </div>
    </div>
  );
}

export default function ModelPreviewStage({
  model,
  reloadToken = 0,
  onRetry,
  onClose,
}) {
  const [state, setState] = useState({ status: "loading", error: "", preview: null });
  const disposeRef = useRef(null);
  const commandRef = useRef(null);

  const handleContextLost = useCallback(() => {
    disposeRef.current?.();
    disposeRef.current = null;
    setState({
      status: "error",
      error: "The 3D preview stopped responding. Try again to reload the model.",
      preview: null,
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    disposeRef.current?.();
    disposeRef.current = null;
    setState({ status: "loading", error: "", preview: null });

    async function prepare() {
      if (!supportsWebGL()) {
        if (!cancelled) {
          setState({
            status: "error",
            error:
              "3D previews aren't available in this browser or device. Enable WebGL or try another browser.",
            preview: null,
          });
        }
        return;
      }

      try {
        const buffer = await modelsApi.fetchFile(model.id, {
          signal: controller.signal,
        });
        const loaded = await loadPreviewModel(buffer, model.format);
        if (cancelled) {
          loaded.dispose();
          return;
        }
        disposeRef.current = loaded.dispose;
        setState({ status: "ready", error: "", preview: loaded });
      } catch (error) {
        if (cancelled || error?.name === "AbortError") return;
        const message =
          error instanceof ApiError
            ? error.message
            : describePreviewError(error);
        setState({ status: "error", error: message, preview: null });
      }
    }

    prepare();

    return () => {
      cancelled = true;
      controller.abort();
      disposeRef.current?.();
      disposeRef.current = null;
    };
  }, [model.format, model.id, reloadToken]);

  const handleReset = useCallback(() => {
    commandRef.current?.reset?.();
  }, []);

  return (
    <div
      className="relative h-[min(58svh,34rem)] min-h-[16rem] w-full overflow-hidden bg-[#e9e0d2] sm:h-[min(64svh,36rem)] sm:min-h-[22rem]"
      data-testid="model-preview-stage"
      data-preview-state={state.status}
      data-model-id={model.id}
      data-model-format={model.format}
    >
      {state.status === "ready" && state.preview && (
        <PreviewCanvasBoundary key={reloadToken} onRetry={onRetry} onClose={onClose}>
          <PreviewCanvas
            model={model}
            preview={state.preview}
            commandRef={commandRef}
            onContextLost={handleContextLost}
          />
        </PreviewCanvasBoundary>
      )}

      {state.status === "loading" && <PreviewLoadingOverlay model={model} />}

      {state.status === "error" && (
        <PreviewErrorOverlay
          message={state.error}
          onRetry={onRetry}
          onClose={onClose}
        />
      )}

      {state.status === "ready" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
          <p className="hidden w-fit rounded-full border border-charcoal/10 bg-cream/90 px-3.5 py-2 font-sans text-[0.72rem] font-medium text-taupe shadow-[0_10px_30px_-24px_rgba(36,33,29,0.6)] backdrop-blur-sm sm:block">
            Drag to orbit &middot; Scroll to zoom &middot; Right-drag to pan
          </p>
          <p className="w-fit rounded-full border border-charcoal/10 bg-cream/90 px-3.5 py-2 font-sans text-[0.72rem] font-medium text-taupe shadow-[0_10px_30px_-24px_rgba(36,33,29,0.6)] backdrop-blur-sm sm:hidden">
            Drag to orbit &middot; Pinch to zoom &middot; Two-finger drag to pan
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="pointer-events-auto inline-flex h-9 w-fit items-center justify-center gap-2 rounded-xl border border-charcoal/10 bg-cream/95 px-3.5 font-sans text-[0.76rem] font-semibold text-charcoal shadow-[0_10px_30px_-22px_rgba(36,33,29,0.65)] backdrop-blur-sm transition-all duration-200 hover:border-espresso hover:bg-espresso hover:text-ivory"
          >
            <ResetViewIcon className="h-3.5 w-3.5" />
            Reset view
          </button>
        </div>
      )}
    </div>
  );
}
