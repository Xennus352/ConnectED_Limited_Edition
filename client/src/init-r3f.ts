import * as THREE from "three";
import { extend } from "@react-three/fiber";

console.log("[init-r3f] Extending Three.js objects for R3F");

extend({
  Mesh: THREE.Mesh,
  SphereGeometry: THREE.SphereGeometry,
  MeshBasicMaterial: THREE.MeshBasicMaterial,
  MeshPhysicalMaterial: THREE.MeshPhysicalMaterial,
  Color: THREE.Color,
  Fog: THREE.Fog,
  AmbientLight: THREE.AmbientLight,
  DirectionalLight: THREE.DirectionalLight,
  Vector3: THREE.Vector3,
});

console.log("[init-r3f] Extension complete");