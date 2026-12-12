"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/* ============================================================
   Floating Particles
   ============================================================ */

interface ParticleProps {
  position: [number, number, number];
  size: number;
  color: string;
  opacity: number;
  speed: number;
  phase: number;
}

const Particle = React.memo(function Particle({ position, size, color, opacity, speed, phase }: ParticleProps) {
  const meshRef = React.useRef<THREE.Mesh>(null!);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.position.y += Math.sin(phase + performance.now() * 0.0005 * speed) * 0.002 * speed;
      meshRef.current.rotation.y += delta * 0.1 * speed;
      meshRef.current.rotation.x += delta * 0.05 * speed;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[size, 16, 16]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        side={2}
      />
    </mesh>
  );
});

/* ============================================================
   Floating Orbs (Larger gradient spheres)
   ============================================================ */

interface OrbProps {
  position: [number, number, number];
  scale: number;
  color: string;
  speed: number;
}

const Orb = React.memo(function Orb({ position, scale, color, speed }: OrbProps) {
  const meshRef = React.useRef<THREE.Mesh>(null!);
  const timeRef = React.useRef(0);

  useFrame((_, delta) => {
    timeRef.current += delta;
    if (meshRef.current) {
      const t = timeRef.current * speed;
      meshRef.current.position.x = position[0] + Math.sin(t * 0.7) * 0.5;
      meshRef.current.position.y = position[1] + Math.cos(t * 0.5) * 0.5;
      meshRef.current.position.z = position[2] + Math.sin(t * 0.3) * 0.3;
      meshRef.current.rotation.x += delta * 0.05 * speed;
      meshRef.current.rotation.y += delta * 0.08 * speed;
    }
  });

  return (
    <mesh ref={meshRef} position={position} scale={scale}>
      <sphereGeometry args={[1, 32, 32]} />
      <meshPhysicalMaterial
        color={color}
        transparent
        opacity={0.15}
        roughness={0}
        metalness={0.1}
        transmission={0.9}
        thickness={0.5}
        clearcoat={1}
        clearcoatRoughness={0.1}
        ior={1.5}
      />
    </mesh>
  );
});

/* ============================================================
   Mouse Interaction
   ============================================================ */

interface MouseInteractionProps {
  intensity?: number;
}

const MouseInteraction = ({ intensity = 1 }: MouseInteractionProps) => {
  const { camera, mouse } = useThree();
  const targetRef = React.useRef(new THREE.Vector3());
  const currentRef = React.useRef(new THREE.Vector3());

  useFrame(() => {
    if (mouse.x !== 0 || mouse.y !== 0) {
      targetRef.current.set(mouse.x * intensity, -mouse.y * intensity, 0);
    } else {
      targetRef.current.lerp(new THREE.Vector3(0, 0, 0), 0.02);
    }
    currentRef.current.lerp(targetRef.current, 0.05);
    camera.position.lerp(new THREE.Vector3(currentRef.current.x, currentRef.current.y, 15), 0.1);
    camera.lookAt(0, 0, 0);
  });

  return null;
};

/* ============================================================
   Main Scene Background
   ============================================================ */

interface SceneBackgroundProps {
  className?: string;
  variant?: "particles" | "orbs" | "mixed";
  interactive?: boolean;
  children?: React.ReactNode;
}

export function SceneBackground({
  className,
  variant = "mixed",
  interactive = true,
  children,
}: SceneBackgroundProps) {
  const isReducedMotion = typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (isReducedMotion) {
    return (
      <div className={cn("fixed inset-0 -z-10", className)} aria-hidden="true">
        {children}
      </div>
    );
  }

  return (
    <div className={cn("fixed inset-0 -z-10 overflow-hidden", className)} aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 15], fov: 45 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        {/* Transparent canvas keeps the liquid-glass page background visible. */}

        {/* Ambient light */}
        <ambientLight intensity={0.5} />

        {/* Directional lights for depth */}
        <directionalLight position={[10, 10, 5]} intensity={0.3} color="#3b82f6" />
        <directionalLight position={[-10, -5, 5]} intensity={0.2} color="#a855f7" />
        <directionalLight position={[5, -10, -5]} intensity={0.2} color="#06b6d4" />

        {/* Variant-specific content */}
        {variant === "particles" || variant === "mixed" && (
          <>
            {/* Floating particles */}
            {Array.from({ length: variant === "mixed" ? 60 : 120 }, (_, i) => (
              <Particle
                key={i}
                position={[
                  (Math.random() - 0.5) * 30,
                  (Math.random() - 0.5) * 30,
                  (Math.random() - 0.5) * 30,
                ]}
                size={Math.random() * 0.08 + 0.02}
                color={["#3b82f6", "#a855f7", "#06b6d4", "#f59e0b", "#ec4899"][Math.floor(Math.random() * 5)]}
                opacity={Math.random() * 0.4 + 0.1}
                speed={Math.random() * 0.5 + 0.3}
                phase={Math.random() * Math.PI * 2}
              />
            ))}

            {/* Larger glowing particles */}
            {Array.from({ length: variant === "mixed" ? 8 : 15 }, (_, i) => (
              <Particle
                key={`glow-${i}`}
                position={[
                  (Math.random() - 0.5) * 25,
                  (Math.random() - 0.5) * 25,
                  (Math.random() - 0.5) * 25,
                ]}
                size={Math.random() * 0.3 + 0.15}
                color={["#3b82f6", "#a855f7", "#06b6d4"][Math.floor(Math.random() * 3)]}
                opacity={Math.random() * 0.2 + 0.05}
                speed={Math.random() * 0.3 + 0.2}
                phase={Math.random() * Math.PI * 2}
              />
            ))}
          </>
        )}

        {variant === "orbs" || variant === "mixed" && (
          <>
            {/* Glass orbs */}
            <Orb
              position={[-5, 3, -2]}
              scale={2.5}
              color="#3b82f6"
              speed={0.4}
            />
            <Orb
              position={[6, -2, -3]}
              scale={1.8}
              color="#a855f7"
              speed={0.35}
            />
            <Orb
              position={[-3, -4, 1]}
              scale={2.2}
              color="#06b6d4"
              speed={0.3}
            />
            <Orb
              position={[4, 5, -4]}
              scale={1.5}
              color="#f59e0b"
              speed={0.45}
            />
            <Orb
              position={[-6, 1, 2]}
              scale={1.3}
              color="#ec4899"
              speed={0.5}
            />
          </>
        )}

        {interactive && <MouseInteraction intensity={2} />}

        {children}
      </Canvas>
    </div>
  );
}

/* ============================================================
   Specialized Backgrounds
   ============================================================ */

/* Login Page Background */
export function LoginBackground({ className }: { className?: string }) {
  return (
    <SceneBackground variant="orbs" className={className} />
  );
}

/* Dashboard Background */
export function DashboardBackground({ className }: { className?: string }) {
  return (
    <SceneBackground variant="particles" interactive={false} className={className} />
  );
}

/* Safe dashboard background: probe WebGL support first so devices without
   WebGL (or with a broken context) fall back to the CSS liquid ground
   instead of crashing the whole dashboard. */
export function SafeDashboardBackground({ className }: { className?: string }) {
  const [supported, setSupported] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    setSupported(!!gl);
  }, []);

  if (supported === false) return null;

  return <DashboardBackground className={className} />;
}

/* Last-resort boundary: if the WebGL scene throws during render for any
   reason, show nothing rather than taking down the whole app. */
export class SceneBackgroundBoundary extends React.Component<
  { children: React.ReactNode; className?: string },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; className?: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Swallow: the CSS liquid background already provides the fallback.
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/* Hero Background */
export function HeroBackground({ className }: { className?: string }) {
  return (
    <SceneBackground variant="mixed" className={className} />
  );
}

/* Subtle Background (for content pages) */
export function SubtleBackground({ className }: { className?: string }) {
  return (
    <SceneBackground variant="particles" interactive={false} className={className} />
  );
}

/* ============================================================
   3D Card Wrapper (for glass cards with 3D tilt)
   ============================================================ */

interface Card3DProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  scale?: number;
}

export function Card3D({ children, className, intensity = 15, scale = 1.02 }: Card3DProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [{ x, y }, setRotation] = React.useState({ x: 0, y: 0 });

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const deltaX = (e.clientX - centerX) / (rect.width / 2);
      const deltaY = (e.clientY - centerY) / (rect.height / 2);

      setRotation({
        x: -deltaY * intensity,
        y: deltaX * intensity,
      });
    };

    const handleLeave = () => {
      setRotation({ x: 0, y: 0 });
    };

    el.addEventListener("mousemove", handleMove);
    el.addEventListener("mouseleave", handleLeave);

    return () => {
      el.removeEventListener("mousemove", handleMove);
      el.removeEventListener("mouseleave", handleLeave);
    };
  }, [intensity]);

  const isReducedMotion = typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <motion.div
      ref={ref}
      className={cn("relative transform-style-3d", className)}
      style={{
        transform: isReducedMotion
          ? undefined
          : `perspective(1000px) rotateX(${x}deg) rotateY(${y}deg) scale3d(${scale}, ${scale}, ${scale})`,
        transformStyle: "preserve-3d",
        transition: "transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)",
      }}
    >
      {children}
    </motion.div>
  );
}

/* ============================================================
   Floating Label (3D text that follows mouse)
   ============================================================ */

interface FloatingLabelProps {
  children: React.ReactNode;
  className?: string;
  depth?: number;
}

export function FloatingLabel({ children, className, depth = 30 }: FloatingLabelProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [{ x, y }, setOffset] = React.useState({ x: 0, y: 0 });

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const deltaX = (e.clientX - centerX) / (rect.width / 2);
      const deltaY = (e.clientY - centerY) / (rect.height / 2);

      setOffset({
        x: deltaX * depth,
        y: deltaY * depth,
      });
    };

    const handleLeave = () => {
      setOffset({ x: 0, y: 0 });
    };

    el.addEventListener("mousemove", handleMove);
    el.addEventListener("mouseleave", handleLeave);

    return () => {
      el.removeEventListener("mousemove", handleMove);
      el.removeEventListener("mouseleave", handleLeave);
    };
  }, [depth]);

  const isReducedMotion = typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div ref={ref} className={cn("inline-block", className)}>
      <motion.span
        style={{
          transform: isReducedMotion ? undefined : `translate3d(${x}px, ${y}px, 0)`,
          transition: "transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)",
          display: "inline-block",
        }}
      >
        {children}
      </motion.span>
    </div>
  );
}
