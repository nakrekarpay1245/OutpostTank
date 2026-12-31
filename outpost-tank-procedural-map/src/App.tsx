import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildMap } from "./map.js";

// Minimal preview only. ?top = straight-down view, ?debug = wave path discs.
export default function App() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!, query = new URLSearchParams(location.search);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#a99a73");
    const sun = new THREE.DirectionalLight("#fff0d6", 1.9);
    sun.position.set(-40, 80, 35);
    scene.add(new THREE.HemisphereLight("#fff6e4", "#8a7552", 1.7), sun);
    scene.add(buildMap({ debugZones: query.has("debug") }).root);
    const camera = new THREE.PerspectiveCamera(40, 1, 1, 900);
    camera.position.set(0, query.has("top") ? 260 : 115, query.has("top") ? 0.1 : 125);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, -6);
    controls.maxPolarAngle = 1.35;
    controls.maxDistance = 340;
    controls.update();
    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.fov = camera.aspect < 1 ? 62 : 40;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);
    renderer.setAnimationLoop(() => renderer.render(scene, camera));
    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", resize);
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return <div ref={host} className="h-screen w-screen touch-none overflow-hidden" />;
}
