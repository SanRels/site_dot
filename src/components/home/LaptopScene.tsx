"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  badgeTexture,
  codeDisplay,
  deskShadow,
  keyboardTexture,
  keys,
  studioLight,
} from "./materials";
import { sceneDpr, type SceneQuality } from "./scene-quality";

type Props = {
  animate: boolean;
  onReady: () => void;
  onLost: () => void;
  quality?: SceneQuality;
};
const PI = Math.PI;
const tiles: [string, string, number, number, number, number][] = [
  ["C++", "#7837be", -2.07, 1.37, 0.65, 0.14],
  ["Linux", "#454366", -2, 0.66, 0.46, -0.11],
  ["Docker", "#1274b8", -2.26, 2.105, 0.52, -0.1],
  ["CSS", "#2262b7", 2.4, 1.48, 0.51, -0.12],
  ["JS", "#c87817", 2.54, 2.17, 0.56, -0.16],
  ["HTML", "#bd402d", 2.51, 0.79, 0.59, -0.14],
  [">_", "#533491", 3.035, 1.38, 0.454, -0.09],
];

function Keyboard() {
  const mesh = useRef<InstancedMesh>(null);
  const texture = useMemo(() => keyboardTexture(), []);
  const geometry = useMemo(
    () => new RoundedBoxGeometry(0.18, 0.034, 0.164, 1, 0.012),
    [],
  );
  useLayoutEffect(() => {
    keys.forEach(({ x, z, w }, i) => {
      mesh.current?.setMatrixAt(
        i,
        new Matrix4().makeScale(w / 0.18, 1, 1).setPosition(x, 0.075, z),
      );
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    return () => {
      texture.dispose();
      geometry.dispose();
    };
  }, [geometry, texture]);
  return (
    <>
      <RoundedBox
        args={[3.16, 0.008, 1.15]}
        position={[0, 0.063, -0.365]}
        radius={0.004}
        smoothness={1}
      >
        <meshStandardMaterial color="#05050a" roughness={0.86} />
      </RoundedBox>
      <instancedMesh ref={mesh} args={[geometry, undefined, keys.length]}>
        <meshStandardMaterial
          color="#18181e"
          roughness={0.61}
          metalness={0.1}
        />
      </instancedMesh>
      <mesh position={[0, 0.093, -0.365]} rotation={[-PI / 2, 0, 0]}>
        <planeGeometry args={[3.11, 1.128]} />
        <meshBasicMaterial
          map={texture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

function Base() {
  return (
    <>
      <RoundedBox
        args={[3.62, 0.11, 2.34]}
        radius={0.052}
        smoothness={3}
        position={[0, -0.021, 0]}
      >
        <meshStandardMaterial
          color="#5e5e68"
          roughness={0.28}
          metalness={0.8}
        />
      </RoundedBox>
      <RoundedBox
        args={[3.63, 0.074, 2.35]}
        radius={0.036}
        smoothness={3}
        position={[0, 0.025, 0]}
      >
        <meshStandardMaterial
          color="#68696a"
          roughness={0.38}
          metalness={0.76}
        />
      </RoundedBox>
      <Keyboard />
      <RoundedBox
        args={[1.38, 0.008, 0.788]}
        position={[0, 0.064, 0.669]}
        radius={0.004}
        smoothness={1}
      >
        <meshStandardMaterial color="#15131a" />
      </RoundedBox>
      <RoundedBox
        args={[1.35, 0.009, 0.758]}
        position={[0, 0.065, 0.669]}
        radius={0.004}
        smoothness={1}
      >
        <meshStandardMaterial
          color="#4a4b4d"
          metalness={0.44}
          roughness={0.53}
        />
      </RoundedBox>
      <RoundedBox
        args={[0.59, 0.021, 0.018]}
        position={[0, 0.038, 1.169]}
        radius={0.008}
        smoothness={1}
      >
        <meshStandardMaterial
          color="#33313a"
          roughness={0.32}
          metalness={0.6}
        />
      </RoundedBox>
      {[-0.92, -0.57, -0.18].map((z) => (
        <RoundedBox
          key={z}
          position={[1.814, 0.006, z]}
          args={[0.009, 0.047, 0.207]}
          radius={0.004}
          smoothness={1}
        >
          <meshStandardMaterial color="#090910" />
        </RoundedBox>
      ))}
      {[-1.28, 0, 1.28].map((x) => (
        <mesh key={x} position={[x, 0.089, -1.089]} rotation={[0, 0, PI / 2]}>
          <cylinderGeometry args={[0.064, 0.064, x === 0 ? 2 : 0.5, 24]} />
          <meshStandardMaterial
            color={x === 0 ? "#1b1924" : "#76747a"}
            roughness={0.26}
            metalness={0.76}
          />
        </mesh>
      ))}
    </>
  );
}

function Studio({ animate }: Pick<Props, "animate">) {
  const laptop = useRef<Group>(null);
  const hinge = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const cover = useRef<Mesh>(null);
  const screen = useRef<MeshBasicMaterial>(null);
  const badges = useRef<Group>(null);
  const elapsed = useRef(animate ? 0 : 2);
  const maps = useMemo(
    () => ({
      room: studioLight(),
      display: codeDisplay(),
      shadow: deskShadow(),
      tiles: tiles.map(([label, color]) => badgeTexture(label, color)),
    }),
    [],
  );
  useEffect(
    () => () => {
      maps.room.dispose();
      maps.display.dispose();
      maps.shadow.dispose();
      maps.tiles.forEach((map) => map.dispose());
    },
    [maps],
  );

  useFrame(({ pointer }, delta) => {
    if (
      !laptop.current ||
      !hinge.current ||
      !shadow.current ||
      !cover.current ||
      !screen.current ||
      !badges.current
    )
      return;
    if (animate) elapsed.current += Math.min(delta, 0.14);
    else if (elapsed.current < 1.7) elapsed.current = 1.7;
    const t = elapsed.current;
    const start = MathUtils.smootherstep(t, 0, 1.06);
    const reveal = MathUtils.smoothstep(t, 0.63, 1.52);
    hinge.current.rotation.x = 1.02 - 1.215 * start;
    screen.current.color.setScalar(
      0.04 + 0.96 * MathUtils.smoothstep(t, 0.4, 0.95),
    );
    cover.current.visible = reveal < 1;
    cover.current.scale.y = 1 - reveal;
    cover.current.position.y = 0.119 + (1 - reveal) * 1.035;
    const lift = 0.04 * Math.sin(t * 1.12);
    laptop.current.position.y = lift;
    shadow.current.scale.setScalar(1 + lift * 0.36);
    if (animate) {
      laptop.current.rotation.y = MathUtils.damp(
        laptop.current.rotation.y,
        -0.3 + pointer.x * 0.085,
        5,
        delta,
      );
      laptop.current.rotation.x = MathUtils.damp(
        laptop.current.rotation.x,
        -pointer.y * 0.03,
        4,
        delta,
      );
    }
    badges.current.children.forEach((item, i) => {
      const [, , x, y, size, angle] = tiles[i];
      item.position.set(
        x,
        y + Math.sin(t * 1.08 + i * 0.74) * 0.045,
        i === 6 ? -0.81 : -0.3,
      );
      item.scale.setScalar(
        size * MathUtils.smootherstep(t, 0.51 + i * 0.05, 1.12 + i * 0.05),
      );
      item.rotation.set(
        -0.15 + Math.sin(t + i) * 0.08,
        (x > 0 ? -0.29 : 0.32) + Math.cos(t * 0.7 + i) * 0.1,
        angle,
      );
    });
  });
  return (
    <>
      <primitive attach="environment" object={maps.room} />
      <directionalLight
        color="#f4f3ff"
        intensity={1.85}
        position={[-1, 6, 3]}
      />
      <pointLight color="#ffb569" intensity={20} position={[3.2, 1.7, -0.02]} />
      <directionalLight
        color="#959eff"
        intensity={2.2}
        position={[-4, 3, -2]}
      />
      <directionalLight color="#ffdbb9" intensity={1.5} position={[2, 2, -4]} />
      <mesh
        ref={shadow}
        position={[-0.06, -0.21, 0]}
        rotation={[-PI / 2, 0, -0.3]}
      >
        <planeGeometry args={[5.34, 3.9]} />
        <meshBasicMaterial
          map={maps.shadow}
          depthWrite={false}
          transparent
          toneMapped={false}
        />
      </mesh>
      <group ref={laptop} rotation={[0, -0.3, 0]}>
        <Base />
        <group
          ref={hinge}
          position={[0, 0.108, -1.088]}
          rotation={[-0.195, 0, 0]}
        >
          <RoundedBox
            args={[3.63, 2.32, 0.082]}
            radius={0.041}
            smoothness={3}
            position={[0, 1.16, 0]}
          >
            <meshStandardMaterial
              color="#7c7c84"
              metalness={0.82}
              roughness={0.28}
            />
          </RoundedBox>
          <RoundedBox
            args={[3.59, 2.285, 0.029]}
            radius={0.014}
            smoothness={2}
            position={[0, 1.16, 0.036]}
          >
            <meshStandardMaterial color="#090810" roughness={0.38} />
          </RoundedBox>
          <mesh position={[0, 1.155, 0.053]}>
            <planeGeometry args={[3.465, 2.072]} />
            <meshBasicMaterial
              ref={screen}
              map={maps.display}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={cover} position={[0, 1.155, 0.055]}>
            <planeGeometry args={[3.47, 2.073]} />
            <meshBasicMaterial color="#0b0b16" toneMapped={false} />
          </mesh>
          <mesh position={[0, 2.246, 0.055]}>
            <circleGeometry args={[0.014, 12]} />
            <meshBasicMaterial color="#383849" />
          </mesh>
        </group>
      </group>
      <group ref={badges}>
        {tiles.map(([label, color], i) => (
          <group key={label}>
            <RoundedBox args={[1, 1, 0.24]} radius={0.119} smoothness={3}>
              <meshPhysicalMaterial
                color={color}
                roughness={0.24}
                metalness={0.34}
                clearcoat={0.85}
                emissive={color}
                emissiveIntensity={0.35}
              />
            </RoundedBox>
            <mesh position={[0, 0, 0.122]}>
              <planeGeometry args={[0.95, 0.95]} />
              <meshBasicMaterial
                map={maps.tiles[i]}
                transparent
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

function configureCamera(
  camera: PerspectiveCamera,
  width: number,
  height: number,
) {
  const frameHeight = Math.max(3.83, (6.35 * height) / width);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(frameHeight / (2 * 11.27)));
  camera.lookAt(0, 0.97, 0);
  camera.updateProjectionMatrix();
}

function CameraAndPacing({ animate, quality, onReady, onLost }: Props) {
  const { gl, camera, size, invalidate, setDpr } = useThree();
  const firstFrame = useRef(false);
  const lost = useRef(false);
  const readyFrame = useRef(0);
  const callbacks = useRef({ onReady, onLost });
  useLayoutEffect(() => {
    callbacks.current = { onReady, onLost };
  }, [onReady, onLost]);
  useLayoutEffect(() => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      size.width <= 0 ||
      size.height <= 0
    )
      return;
    configureCamera(camera, size.width, size.height);
    const dpr = sceneDpr(
      quality ?? "auto",
      size.width,
      size.height,
      window.devicePixelRatio,
    );
    if (Math.abs(gl.getPixelRatio() - dpr) > 0.01) setDpr(dpr);
    invalidate();
  }, [camera, size, invalidate, gl, quality, setDpr]);

  useEffect(() => {
    const canvas = gl.domElement;
    const onLoss = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(readyFrame.current);
      firstFrame.current = false;
      lost.current = true;
      callbacks.current.onLost();
    };
    const restore = () => {
      lost.current = false;
      invalidate();
    };
    canvas.addEventListener("webglcontextlost", onLoss);
    canvas.addEventListener("webglcontextrestored", restore);
    return () => {
      cancelAnimationFrame(readyFrame.current);
      canvas.removeEventListener("webglcontextlost", onLoss);
      canvas.removeEventListener("webglcontextrestored", restore);
    };
  }, [gl, invalidate]);
  useEffect(() => {
    invalidate();
    if (!animate) return;
    const interval = 1000 / (quality === "low" ? 30 : 60);
    let next = 0;
    let handle = 0;
    function pace(now: number) {
      if (now >= next && !lost.current) {
        next = now + interval - Math.min((now - next) % interval, interval / 2);
        invalidate();
      }
      handle = requestAnimationFrame(pace);
    }
    handle = requestAnimationFrame(pace);
    return () => cancelAnimationFrame(handle);
  }, [animate, quality, invalidate]);
  useFrame(() => {
    if (firstFrame.current || lost.current) return;
    firstFrame.current = true;
    readyFrame.current = requestAnimationFrame(() => {
      if (!lost.current) callbacks.current.onReady();
    });
  });
  return null;
}

export default function LaptopScene({ quality = "auto", ...props }: Props) {
  return (
    <Canvas
      dpr={1}
      frameloop="demand"
      camera={{ position: [0, 3.45, 11], near: 1, far: 30 }}
      gl={{ alpha: true, antialias: true }}
    >
      <Studio animate={props.animate} />
      <CameraAndPacing {...props} quality={quality} />
    </Canvas>
  );
}
