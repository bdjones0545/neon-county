import * as THREE from "three";
import type { Climate } from "./catalog";

export type WeatherFx = {
  points: THREE.Points;
  vel: Float32Array;
  n: number;
  kind: "snow" | "dust" | "rain" | "none";
};

export function createWeather(scene: THREE.Scene, climate: Climate, enabled: boolean): WeatherFx | null {
  if (!enabled) return null;
  const kind: WeatherFx["kind"] = climate.snow ? "snow" : climate.dust ? "dust" : climate.rain ? "rain" : "none";
  if (kind === "none") return null;
  const n = kind === "snow" ? 220 : kind === "rain" ? 180 : 90;
  const pos = new Float32Array(n * 3);
  const vel = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 160;
    pos[i * 3 + 1] = Math.random() * 28;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 160;
    vel[i] = kind === "rain" ? 18 + Math.random() * 10 : kind === "snow" ? 2.4 + Math.random() * 2 : 1.2 + Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: kind === "dust" ? 0xc4a070 : kind === "rain" ? 0xa8c0cc : 0xe8f0f8,
    size: kind === "rain" ? 0.18 : kind === "snow" ? 0.42 : 0.28,
    transparent: true,
    opacity: kind === "dust" ? 0.35 : 0.72,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return { points, vel, n, kind };
}

export function updateWeather(fx: WeatherFx | null, dt: number, cx: number, cz: number) {
  if (!fx) return;
  const pos = fx.points.geometry.getAttribute("position") as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const fall = fx.kind === "rain" ? 1 : fx.kind === "snow" ? 1 : 0.4;
  const drift = fx.kind === "dust" ? 6 : fx.kind === "snow" ? 2.2 : 1.4;
  for (let i = 0; i < fx.n; i++) {
    arr[i * 3 + 1] -= fx.vel[i]! * fall * dt;
    arr[i * 3] += drift * dt * (fx.kind === "dust" ? 1.6 : 0.4);
    if (arr[i * 3 + 1]! < 0) {
      arr[i * 3] = cx + (Math.random() - 0.5) * 90;
      arr[i * 3 + 1] = 8 + Math.random() * 22;
      arr[i * 3 + 2] = cz + (Math.random() - 0.5) * 90;
    }
    if (Math.abs(arr[i * 3]! - cx) > 70) arr[i * 3] = cx + (Math.random() - 0.5) * 80;
    if (Math.abs(arr[i * 3 + 2]! - cz) > 70) arr[i * 3 + 2] = cz + (Math.random() - 0.5) * 80;
  }
  pos.needsUpdate = true;
  fx.points.position.set(0, 0, 0);
}

export function disposeWeather(scene: THREE.Scene, fx: WeatherFx | null) {
  if (!fx) return;
  scene.remove(fx.points);
  fx.points.geometry.dispose();
  (fx.points.material as THREE.Material).dispose();
}
