"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useEffect, useRef } from "react";
import type { Group } from "three";

function Laptop({ animate }: { animate: boolean }) {
  const group = useRef<Group>(null);
  const time = useRef(0);
  useFrame(({ pointer }, delta) => {
    if (!group.current || !animate) return;
    time.current += Math.min(delta, 0.045);
    group.current.position.y = Math.sin(time.current * 1.15) * 0.085;
    group.current.rotation.y += (-0.30 + pointer.x * 0.15 - group.current.rotation.y) * 0.05;
  });
  return (
    <group ref={group} rotation={[0.02, -0.3, -0.035]}>
      <RoundedBox args={[3.55, .13, 2.26]} radius={.06} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color="#6c7077" metalness={.73} roughness={.33} />
      </RoundedBox>
      <RoundedBox args={[2.75,.025,.91]} position={[0,.072,-.35]} radius={.012} smoothness={2}>
        <meshStandardMaterial color="#292b31" metalness={.38} roughness={.72} />
      </RoundedBox>
      {Array.from({ length: 5 }, (_, row) => Array.from({ length: 13 }, (_, col) => (
        <RoundedBox key={row * 13 + col} args={[.165,.032,.124]} position={[(col - 6)*.204,.094,-.69 + row*.168]} radius={.012} smoothness={1}>
          <meshStandardMaterial color="#17191e" roughness={.72} />
        </RoundedBox>
      )))}
      <RoundedBox args={[1.07,.017,.61]} position={[0,.076,.62]} radius={.024} smoothness={2}>
        <meshStandardMaterial color="#525760" metalness={.5} roughness={.46} />
      </RoundedBox>
      <mesh position={[0,.097,-1.03]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.058,.058,2.7,16]} /><meshStandardMaterial color="#30343c" metalness={.75} roughness={.36} /></mesh>
      <group position={[0,.105,-1.064]} rotation={[-.20,0,0]}>
        <RoundedBox args={[3.55,2.16,.11]} position={[0,1.08,0]} radius={.06} smoothness={3} castShadow>
          <meshStandardMaterial color="#555a64" metalness={.72} roughness={.38} />
        </RoundedBox>
        <mesh position={[0,1.08,.059]}><planeGeometry args={[3.37,1.98]} /><meshStandardMaterial color="#101218" roughness={.54} /></mesh>
        <mesh position={[0,1.08,.062]}><planeGeometry args={[3.25,1.85]} /><meshBasicMaterial color="#101a30" /></mesh>
        {Array.from({length: 10}, (_, row) => {
          const length = [.93,1.27,.62,1.42,.97,1.48,.76,1.18,.88,1.31][row];
          return <mesh key={row} position={[-.85 + length/2 + row%3*.15,1.67-row*.112,.064]}><planeGeometry args={[length,.025]} /><meshBasicMaterial color={["#a78bfa","#73c9dc","#d4a976","#5977a0"][row%4]} /></mesh>;
        })}
      </group>
    </group>
  );
}

function CanvasLifecycle({ onReady, onLost }: { onReady: () => void; onLost: () => void }) {
  const gl = useThree((state) => state.gl);
  const firstFrame = useRef(false);
  const readyCallback = useRef(onReady);
  const lostCallback = useRef(onLost);
  useEffect(() => { readyCallback.current = onReady; lostCallback.current = onLost; }, [onReady, onLost]);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = () => { firstFrame.current = false; lostCallback.current(); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl]);
  useFrame(() => { if (!firstFrame.current) { firstFrame.current = true; readyCallback.current(); } });
  return null;
}

export default function LaptopScene({ animate, onReady, onLost }: { animate: boolean; onReady: () => void; onLost: () => void }) {
  return <Canvas dpr={[1,1.5]} frameloop={animate ? "always" : "demand"} camera={{ position: [3.1,2.55,5.6], fov: 47 }} gl={{ alpha: true, antialias: true }}>
    <ambientLight intensity={.47} />
    <directionalLight color="#f0f3ff" intensity={2.2} position={[1,5,4]} />
    <pointLight color="#ffc37d" intensity={14} position={[3,2,1]} />
    <directionalLight color="#8aa7ff" intensity={1.75} position={[-4,3,-2]} />
    <Environment resolution={64} frames={1}>
      <Lightformer intensity={3} position={[0,4,0]} rotation={[Math.PI/2,0,0]} scale={[5,3]} />
      <Lightformer intensity={2} color="#ffca91" position={[4,1,1]} rotation={[0,Math.PI/2,0]} scale={[3,2]} />
      <Lightformer intensity={1.8} color="#7d95cc" position={[-3,1,-2]} scale={[4,3]} />
    </Environment>
    <Laptop animate={animate} />
    <ContactShadows position={[0,-.29,0]} opacity={.55} scale={5.5} blur={3.3} far={3} resolution={256} frames={1} />
    <CanvasLifecycle onReady={onReady} onLost={onLost} />
  </Canvas>;
}
