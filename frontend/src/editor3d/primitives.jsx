import { useAssets } from "./AssetContext";

// Tiny primitive wrappers around shared unit geometries. `s` is the size on
// each local axis, `p` the centre position, `r` an optional Euler rotation and
// `c` the material colour. Options (`o`) are cached by value. Extra props
// (name, userData, …) are forwarded to the mesh.
export function Box({ s, p, r, c, o, cast = true, receive = true, ...rest }) {
  const assets = useAssets();
  return (
    <mesh
      {...rest}
      geometry={assets.geometry("box")}
      material={assets.material(c, o)}
      position={p}
      rotation={r}
      scale={s}
      castShadow={cast}
      receiveShadow={receive}
    />
  );
}

export function Cyl({ s, p, r, c, o, cast = true, receive = true, ...rest }) {
  const assets = useAssets();
  return (
    <mesh
      {...rest}
      geometry={assets.geometry("cylinder")}
      material={assets.material(c, o)}
      position={p}
      rotation={r}
      scale={s}
      castShadow={cast}
      receiveShadow={receive}
    />
  );
}

export function Frustum({ s, p, r, c, o, cast = true, receive = true, ...rest }) {
  const assets = useAssets();
  return (
    <mesh
      {...rest}
      geometry={assets.geometry("frustum")}
      material={assets.material(c, o)}
      position={p}
      rotation={r}
      scale={s}
      castShadow={cast}
      receiveShadow={receive}
    />
  );
}

export function Sph({ s, p, r, c, o, cast = true, receive = true, ...rest }) {
  const assets = useAssets();
  return (
    <mesh
      {...rest}
      geometry={assets.geometry("sphere")}
      material={assets.material(c, o)}
      position={p}
      rotation={r}
      scale={s}
      castShadow={cast}
      receiveShadow={receive}
    />
  );
}

export function Cone({ s, p, r, c, o, cast = true, receive = true, ...rest }) {
  const assets = useAssets();
  return (
    <mesh
      {...rest}
      geometry={assets.geometry("cone")}
      material={assets.material(c, o)}
      position={p}
      rotation={r}
      scale={s}
      castShadow={cast}
      receiveShadow={receive}
    />
  );
}
