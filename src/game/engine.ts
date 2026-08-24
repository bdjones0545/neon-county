import * as THREE from "three";
import { createInput } from "./input";
import { createAudio } from "./audio";
import { buildRegion, disposeRegion, parseRegion } from "./regions";

import { createWeather, updateWeather, disposeWeather, type WeatherFx } from "./regions/weather";
import { REGIONS } from "./regions/catalog";
import { loadSave, writeSave } from "./economy";


import { createGameplay, getTrauma } from "./gameplay";
import { useHudStore } from "./hudStore";
import { sharedMats } from "./models";
import type { TouchState } from "./types";
import {
  isTouchClient,
  loadSettings,
  writeSettings,
  tierFor,
  type MobileSettings,
  type QualityTier,
} from "./mobile";

export type GameHandle = {
  dispose: () => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  setTouch: (t: Partial<TouchState>) => void;
  playing: () => boolean;
  deal: (id: string) => void;
  toggleBag: () => void;
  equipSlot: (n: number) => void;
  applySettings: (p: Partial<MobileSettings>) => void;
  settings: () => MobileSettings;
};

function lerpColor(a: THREE.Color, b: THREE.Color, t: number, out: THREE.Color) {
  return out.copy(a).lerp(b, t);
}

export function createGame(canvas: HTMLCanvasElement): GameHandle {
  const touchClient = isTouchClient();
  let settings = loadSettings();
  let autoScale = 1;
  let quality: QualityTier = tierFor(settings.perf, touchClient, autoScale);
  let fpsEma = 16.6;
  let degradeT = 0;
  let recoverT = 0;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !touchClient && settings.perf !== "performance",
    powerPreference: "high-performance",
    alpha: false,
  });
  renderer.setClearColor(0x07090d);
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(touchClient ? 62 : 58, 1, 0.12, quality.far);
  camera.position.set(40, 48, 90);

  const input = createInput();
  const audio = createAudio();
  audio.setMuted(!settings.audio);
  const keepLights: THREE.Object3D[] = [];
  let world = buildRegion(scene, parseRegion(loadSave().region));
  let gameplay = createGameplay(scene, world, audio);
  let trauma = getTrauma(gameplay);

  let weather: WeatherFx | null = createWeather(scene, world.climate, quality.scale > 0.78 && settings.perf !== "performance");


  const nightPoints: THREE.PointLight[] = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xffd9a0, 0, 28, 1.6);
    scene.add(pl);
    nightPoints.push(pl);
  }
  const headSpot = new THREE.SpotLight(0xfff4d6, 0, 42, 0.42, 0.45, 1.1);
  headSpot.position.set(0, 0.8, 0);
  scene.add(headSpot);
  scene.add(headSpot.target);
  keepLights.push(headSpot, headSpot.target, ...nightPoints);

  function travelTo(id: string) {
    const dest = parseRegion(id);
    if (dest === world.region) return false;
    if (gameplay.isSport()) gameplay.leaveSport();
    if (gameplay.isDrone()) gameplay.recallDrone();
    const s = loadSave();
    s.region = dest;
    s.arriveAirport = true;
    if (!s.visited.includes(dest)) s.visited.push(dest);
    writeSave(s);
    disposeWeather(scene, weather);
    weather = null;
    disposeRegion(scene, world, keepLights);
    world = buildRegion(scene, dest);
    gameplay = createGameplay(scene, world, audio);
    trauma = getTrauma(gameplay);
    syncClimateColors();
    weather = createWeather(scene, world.climate, quality.scale > 0.78 && settings.perf !== "performance");
    camInited = false;
    bindQa();
    return true;
  }



  let playing = false;
  let paused = false;
  let disposed = false;
  let cinematic = 1;
  let titleT = 0;
  let timeOfDay = 0.58;
  let hudAcc = 0;
  let last = performance.now();
  let acc = 0;
  const FIXED = 1 / 60;
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let orbitYaw = 0;
  let orbitPitch = 0;
  let camYawWorld = 0;
  let camInited = false;
  const topDay = new THREE.Color();
  const topDusk = new THREE.Color(0xee6b4d);
  const topNight = new THREE.Color();
  const botDay = new THREE.Color();
  const botDusk = new THREE.Color(0xffb070);
  const botNight = new THREE.Color();
  const fogDay = new THREE.Color();
  const fogDusk = new THREE.Color(0xc07050);
  const fogNight = new THREE.Color();
  const tmpC = new THREE.Color();
  const tmpC2 = new THREE.Color();

  function syncClimateColors() {
    const c = world.climate;
    topDay.set(c.skyTop);
    botDay.set(c.skyBot);
    fogDay.set(c.fog);
    topNight.set(c.nightTop);
    botNight.set(c.nightBot);
    fogNight.set(c.nightFog);
    if (c.id === "snow") {
      topDusk.set(0x8a6a70);
      botDusk.set(0xc8b0b0);
      fogDusk.set(0x8a7880);
    } else if (c.id === "desert") {
      topDusk.set(0xee8040);
      botDusk.set(0xffc080);
      fogDusk.set(0xc08050);
    } else if (c.id === "mountain") {
      topDusk.set(0x6a7080);
      botDusk.set(0xb8c0b0);
      fogDusk.set(0x708078);
    } else {
      topDusk.set(0xee6b4d);
      botDusk.set(0xffb070);
      fogDusk.set(0xc07050);
    }
  }
  syncClimateColors();


  function applyQuality(next: QualityTier) {
    quality = next;
    camera.far = quality.far;
    camera.updateProjectionMatrix();
    resize();
  }

  function resize() {
    const parent = canvas.parentElement;
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round(vv?.width ?? parent?.clientWidth ?? canvas.clientWidth ?? window.innerWidth));
    const h = Math.max(1, Math.round(vv?.height ?? parent?.clientHeight ?? canvas.clientHeight ?? window.innerHeight));
    const cap = touchClient ? (w < 500 ? 1.15 : 1.35) : w < 700 ? 1.2 : 1.6;
    const dpr = Math.min(window.devicePixelRatio || 1, cap) * quality.scale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement ?? canvas);
  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("scroll", resize);

  const onVis = () => {
    if (document.hidden) {
      if (playing && !paused && !gameplay.busted && !gameplay.wasted) {
        paused = true;
        useHudStore.getState().patch({ mode: "paused" });
      }
      gameplay.flushSave();
      input.clearHeld();
    } else {
      audio.unlock();
    }
    last = performance.now();
    acc = 0;
  };
  document.addEventListener("visibilitychange", onVis);

  const onPointerDown = (e: PointerEvent) => {
    if (!playing || paused) return;
    if (e.pointerType === "touch" || e.pointerType === "pen") return;
    if (e.button === 0) {
      input.setMouse(0, true);
      input.pulseAttack();
    }
    if (e.button === 2) input.setMouse(2, true);
  };
  const onPointerUp = (e: PointerEvent) => {
    input.setMouse(e.button, false);
  };
  const onContext = (e: Event) => e.preventDefault();
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("contextmenu", onContext);

  function applyDayNight() {
    const t = timeOfDay;
    const elev = -Math.cos(t * Math.PI * 2);
    const sunH = Math.max(0, elev);
    const dusk = THREE.MathUtils.smoothstep(0.05, 0.45, 1 - Math.abs(elev));
    const night = 1 - THREE.MathUtils.smoothstep(0.02, 0.28, sunH);

    lerpColor(topDay, topDusk, dusk, tmpC);
    lerpColor(tmpC, topNight, night, world.skyUniforms.topColor.value);
    lerpColor(botDay, botDusk, dusk, tmpC);
    lerpColor(tmpC, botNight, night, world.skyUniforms.bottomColor.value);
    lerpColor(fogDay, fogDusk, dusk, tmpC);
    lerpColor(tmpC, fogNight, night, world.fog.color);
    scene.background = world.fog.color;

    world.sun.position.set(Math.sin(t * Math.PI * 2) * 110, elev * 90 + 8, Math.cos(t * Math.PI * 2) * 50);
    world.sun.intensity = 0.55 + sunH * 1.05;
    world.sun.color.setRGB(1, 0.96 - dusk * 0.18, 0.88 - night * 0.35);
    world.hemi.intensity = 0.7 + sunH * 0.3;
    world.hemi.color.set(night > 0.6 ? 0x4a6088 : 0xe8f2ff);
    world.hemi.groundColor.set(night > 0.6 ? 0x2a2420 : 0x5a4030);
    renderer.toneMappingExposure = 1.05 + sunH * 0.2;

    const win = world.windowMesh.material as THREE.MeshStandardMaterial;
    win.emissiveIntensity = 0.12 + night * 1.35;
    const lamp = world.lampHeads.material as THREE.MeshStandardMaterial;
    lamp.emissiveIntensity = 0.15 + night * 1.8;
    for (const m of world.neonMats) m.emissiveIntensity = 0.25 + night * 1.3;
    for (const m of world.courtLights) m.emissiveIntensity = 0.2 + night * 2.1;
    sharedMats.head.emissiveIntensity = night * 1.6;
    (world.water.material as THREE.MeshPhongMaterial).color.set(
      world.climate.ice ? (night > 0.5 ? 0x6a8898 : 0xb8d0dc) : night > 0.5 ? 0x0d3a44 : 0x17808c,
    );
    world.sun.intensity = (0.55 + sunH * 1.05) * (world.climate.sunInt / 1.15);
    renderer.toneMappingExposure = world.climate.exposure * (0.92 + sunH * 0.16);

    const px = gameplay.player.vehicle?.x ?? gameplay.player.x;
    const pz = gameplay.player.vehicle?.z ?? gameplay.player.z;
    const lights = world.streetLights

      .map((l, i) => ({ l, i, d: (l.x - px) ** 2 + (l.z - pz) ** 2 }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < nightPoints.length; i++) {
      const pl = nightPoints[i]!;
      const src = lights[i]?.l;
      if (src && night > 0.35 && i < quality.nightLights) {
        pl.position.set(src.x, src.y, src.z);
        pl.intensity = night * 2.8;
      } else pl.intensity = 0;
    }

    if (gameplay.player.vehicle && night > 0.4) {
      const v = gameplay.player.vehicle;
      const f = gameplay.getForward();
      headSpot.position.set(v.x + f.x * 1.4, 0.9, v.z + f.z * 1.4);
      headSpot.target.position.set(v.x + f.x * 18, 0.2, v.z + f.z * 18);
      headSpot.intensity = 3.2 * night;
    } else headSpot.intensity = 0;

    return night;
  }

  function clockLabel() {
    const minutes = Math.floor(timeOfDay * 24 * 60);
    const h = Math.floor(minutes / 60) % 24;
    const m = minutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function chaseCamera(dt: number, lookX: number, lookY: number) {
    const view = gameplay.getView();
    const base = gameplay.getForward();
    const sens = 0.0042 * settings.camSens * (touchClient ? 0.72 : 1);
    if (!camInited) {
      camYawWorld = view.yaw;
      camInited = true;
    }
    if (gameplay.camSnap) {
      camYawWorld = view.yaw;
      orbitPitch = 0;
    }
    if (view.kind !== "sport" && view.kind !== "drone") {
      if (Math.abs(lookX) > 0.2 || Math.abs(lookY) > 0.2) {
        camYawWorld -= lookX * sens;
        orbitPitch = THREE.MathUtils.clamp(orbitPitch - lookY * sens, -0.48, 0.38);
      } else if (view.kind === "player" && gameplay.player.vehicle) {
        const kFollow = 1 - Math.exp(-1.55 * dt);
        const d = Math.atan2(Math.sin(view.yaw - camYawWorld), Math.cos(view.yaw - camYawWorld));
        camYawWorld += d * kFollow;
      } else if (!touchClient) {
        const kFollow = 1 - Math.exp(-5.4 * dt);
        const d = Math.atan2(Math.sin(view.yaw - camYawWorld), Math.cos(view.yaw - camYawWorld));
        camYawWorld += d * kFollow;
      }
    } else {
      camYawWorld = view.yaw;
    }
    orbitYaw = Math.atan2(Math.sin(camYawWorld - view.yaw), Math.cos(camYawWorld - view.yaw));
    const cy = Math.cos(orbitPitch);
    const fx0 = -Math.sin(camYawWorld) * cy;
    const fz0 = -Math.cos(camYawWorld) * cy;
    const fy = Math.sin(orbitPitch);
    const f = view.kind === "sport" || view.kind === "drone" ? base : { x: fx0, z: fz0 };
    if (view.kind === "drone") {
      desired.set(view.x - f.x * 6.4, view.y + 2.5, view.z - f.z * 6.4);
      lookAt.set(view.x + f.x * 5.5, view.y - 0.3, view.z + f.z * 5.5);
      const k = 1 - Math.exp(-7.5 * dt);
      camPos.lerp(desired, k);
      camLook.lerp(lookAt, k);
      const nextFov = THREE.MathUtils.lerp(camera.fov, 62, 0.1);
      if (Math.abs(nextFov - camera.fov) > 0.05) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      return;
    }
    if (view.kind === "sport") {
      const pull = view.pull ?? 8.2;
      const height = view.height ?? 6.2;
      desired.set(view.x - f.x * pull, view.y + height, view.z - f.z * pull);
      lookAt.set(view.x + f.x * 2.4, view.y + 0.7, view.z + f.z * 2.4);
      const k = gameplay.camSnap ? 1 : 1 - Math.exp(-5.2 * dt);
      camPos.lerp(desired, k);
      camLook.lerp(lookAt, k);
      if (gameplay.camSnap) gameplay.camSnap = false;
      const nextFov = THREE.MathUtils.lerp(camera.fov, 50, 0.12);
      if (Math.abs(nextFov - camera.fov) > 0.05) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      return;
    }
    const v = gameplay.player.vehicle;
    const px = view.x;
    const py = view.y;
    const pz = view.z;
    const spd = v ? Math.hypot(v.vx, v.vz) : 0;
    let fx = f.x;
    let fz = f.z;
    if (v && spd > 1.2) {
      const mx = v.vx / spd;
      const mz = v.vz / spd;
      fx = THREE.MathUtils.lerp(fx, mx, 0.35);
      fz = THREE.MathUtils.lerp(fz, mz, 0.35);
      f.x = fx;
      f.z = fz;
    }
    const aiming = !!view.aiming && !v;
    const pull = v ? 8.6 + Math.min(5.2, spd * 0.11) : aiming ? 4.55 : touchClient ? 5.55 : 6.15;
    const height = v ? 3.45 + Math.min(1.15, spd * 0.028) : aiming ? 2.08 : touchClient ? 2.45 : 2.72;
    const look = v ? 6.4 : aiming ? 5.4 : 2.45;
    desired.set(px - f.x * pull, py + height - fy * 7.2, pz - f.z * pull);
    lookAt.set(px + f.x * look, py + 1.15 + fy * 5.2, pz + f.z * look);
    const rx = fz;
    const rz = -fx;
    const steer = v ? THREE.MathUtils.clamp((v as { roll?: number }).roll ?? 0, -0.4, 0.4) : 0;
    desired.x += rx * steer * 2.4;
    desired.z += rz * steer * 2.4;

    for (const b of world.colliders) {
      if (
        desired.x > b.minX - 0.8 &&
        desired.x < b.maxX + 0.8 &&
        desired.z > b.minZ - 0.8 &&
        desired.z < b.maxZ + 0.8
      ) {
        desired.y = Math.max(desired.y, b.maxY + 2.2);
      }
    }

    const rate = cinematic > 0 ? 1.4 : v ? 3.6 : 6.4;
    const k = gameplay.camSnap ? 1 : 1 - Math.exp(-rate * dt);
    camPos.lerp(desired, k);
    camLook.lerp(lookAt, k);
    if (gameplay.camSnap) gameplay.camSnap = false;
    camLook.lerp(lookAt, k);
    const targetFov = v
      ? (touchClient ? 58 : 56) + Math.min(10, spd * 0.22)
      : aiming
        ? 48
        : touchClient
          ? 60
          : 55;
    const nextFov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.08);
    if (Math.abs(nextFov - camera.fov) > 0.04) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    const t = performance.now() * 0.001;
    const shakeMul = settings.reducedShake || reduced ? 0.22 : 1;
    const shake = trauma.value * trauma.value * shakeMul;
    const sx = Math.sin(t * 37.1) * shake * 0.42;
    const sy = Math.cos(t * 31.7) * shake * 0.22;
    const sz = Math.sin(t * 29.3 + 1.7) * shake * 0.42;
    camera.position.set(camPos.x + sx, camPos.y + sy, camPos.z + sz);
    camera.lookAt(camLook);
    trauma.value = Math.max(0, trauma.value - dt * 1.8);
  }

  function titleCamera(dt: number) {
    titleT += dt;
    const r = 96;
    const ang = titleT * 0.11;
    camera.position.set(Math.sin(ang) * r, 38, Math.cos(ang) * r);
    camera.lookAt(8, 10, -20);
    camera.fov = 52;
    camera.updateProjectionMatrix();
    camPos.copy(camera.position);
    camLook.set(8, 10, -20);
  }

  function pushHud(night: number) {
    const snap = gameplay.snapshot();
    const view = gameplay.getView();
    useHudStore.getState().patch({
      ready: true,
      mode: !playing ? "title" : paused ? "paused" : gameplay.busted ? "busted" : gameplay.wasted ? "wasted" : "play",
      health: snap.health,
      money: snap.money,
      streetRep: snap.streetRep,
      wanted: snap.wanted,
      speed: snap.speed,
      inVehicle: snap.inVehicle,
      vehicleName: snap.vehicleName,
      vehicleHealth: snap.vehicleHealth,
      missionTitle: snap.missionTitle,
      objective: snap.objective,
      prompt: snap.prompt,
      promptSub: snap.promptSub,
      interactLabel: snap.interactLabel,
      toast: snap.toast,
      toastKind: snap.toastKind,
      district: snap.district,
      regionName: REGIONS[world.region].name,
      cityName: REGIONS[world.region].city,

      timeLabel: clockLabel(),
      night: night > 0.45,
      countdown: snap.countdown,
      message: snap.message,
      delivery: snap.delivery,
      droneHud: snap.droneActive
        ? { active: true, signal: snap.droneSignal, altitude: snap.droneAlt }
        : null,
      tokensFound: snap.tokensFound,
      tokenTotal: 20,
      heatStatus: snap.heatStatus,
      canReset: snap.canReset,
      payoutFlash: snap.payoutFlash,
      deal: snap.deal,
      invOpen: snap.invOpen,
      invLines: snap.invLines,
      sport: snap.sport,
      athleteRep: snap.athleteRep,
      combat: snap.combat,
      minimap: {
        x: view.x,
        z: view.z,
        yaw: view.yaw,
        blips: gameplay.getBlips(),
      },
    });
  }

  let lookSampleX = 0;
  let lookSampleY = 0;

  function physicsStep(dt: number) {
    const actions = input.update();
    lookSampleX += actions.lookX;
    lookSampleY += actions.lookY;
    if (!playing) return;
    if (actions.escapePressed && gameplay.isDrone()) {
      gameplay.recallDrone();
      return;
    }
    if (
      (actions.pausePressed || (actions.escapePressed && !gameplay.isDrone())) &&
      !gameplay.busted &&
      !gameplay.wasted
    ) {
      paused = !paused;
      useHudStore.getState().patch({ mode: paused ? "paused" : "play" });
      if (paused) input.clearHeld();
      return;
    }
    if (paused) return;
    if (gameplay.busted || gameplay.wasted) return;
    const hop = gameplay.consumeTravel();
    if (hop) {
      travelTo(hop);
      return;
    }

    const nightAmt =
      1 -
      THREE.MathUtils.smoothstep(
        0.02,
        0.28,
        Math.max(0, -Math.cos(timeOfDay * Math.PI * 2)),
      );
    gameplay.update(dt, actions, {
      night: nightAmt > 0.45,
      timeOfDay,
      camYaw: camYawWorld || gameplay.getView().yaw,
      aimAssist: settings.aimAssist && touchClient,
      copCap: quality.copCap,
      pedCull: quality.pedCull,
      trafficCull: quality.trafficCull,
      skipFarAi: quality.skipFarAi,
    });
    const spd = gameplay.player.vehicle
      ? Math.hypot(gameplay.player.vehicle.vx, gameplay.player.vehicle.vz)
      : 0;
    audio.setEngine(spd, !!gameplay.player.vehicle && !gameplay.isDrone());
    const slip = gameplay.player.vehicle?.slip ?? 0;
    audio.setSkid(spd > 8 ? Math.min(1, slip / 10) : 0);
  }

  function tuneQuality(dt: number) {
    if (settings.perf !== "auto" || !playing || paused) return;
    if (fpsEma > 36) {
      degradeT += dt;
      recoverT = 0;
    } else if (fpsEma < 20) {
      recoverT += dt;
      degradeT = 0;
    } else {
      degradeT = 0;
      recoverT = 0;
    }
    if (degradeT > 1.8 && autoScale > 0.7) {
      autoScale = Math.max(0.7, autoScale - 0.08);
      degradeT = 0;
      applyQuality(tierFor("auto", touchClient, autoScale));
    } else if (recoverT > 5.5 && autoScale < 1) {
      autoScale = Math.min(1, autoScale + 0.05);
      recoverT = 0;
      applyQuality(tierFor("auto", touchClient, autoScale));
    }
  }

  function frame(now: number) {
    if (disposed) return;
    const raw = Math.min(0.1, (now - last) / 1000);
    last = now;
    fpsEma = fpsEma * 0.9 + raw * 1000 * 0.1;
    acc += raw;
    while (acc >= FIXED) {
      physicsStep(FIXED);
      acc -= FIXED;
    }
    timeOfDay = playing && !paused ? (timeOfDay + raw / 280) % 1 : timeOfDay;
    const night = applyDayNight();
    audio.setCity(night > 0.45, playing && !paused);
    const px = gameplay.player.vehicle?.x ?? gameplay.player.x;
    const pz = gameplay.player.vehicle?.z ?? gameplay.player.z;
    updateWeather(weather, raw, px, pz);


    if (!playing) titleCamera(raw);
    else {
      if (cinematic > 0 && !reduced) {
        cinematic = Math.max(0, cinematic - raw * 0.7);
      }
      chaseCamera(raw, lookSampleX, lookSampleY);
      lookSampleX = 0;
      lookSampleY = 0;
    }

    hudAcc += raw;
    if (hudAcc > 0.08) {
      hudAcc = 0;
      pushHud(night);
    }

    tuneQuality(raw);
    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(frame);
  pushHud(0);
  useHudStore.getState().patch({ ready: true, mode: "title" });

  const handle: GameHandle = {
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      input.dispose();
      audio.dispose();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("scroll", resize);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("contextmenu", onContext);
      input.clearMouse();
      renderer.dispose();
      if (import.meta.env.DEV || new URLSearchParams(location.search).has("qa")) {
        delete window.__controlsTest;
      }
    },
    start() {
      audio.unlock();
      audio.setMuted(!settings.audio);
      playing = true;
      paused = false;
      cinematic = reduced ? 0 : 1;
      camLook.set(8, 10, -20);
      last = performance.now();
      acc = 0;
      useHudStore.getState().patch({ mode: "play" });
    },
    pause() {
      paused = true;
      input.clearHeld();
      useHudStore.getState().patch({ mode: "paused" });
    },
    resume() {
      if (gameplay.busted || gameplay.wasted) {
        gameplay.resetPlayer(gameplay.busted ? "busted" : "wasted");
      }
      paused = false;
      playing = true;
      last = performance.now();
      acc = 0;
      input.clearHeld();
      audio.unlock();
      useHudStore.getState().patch({ mode: "play" });
    },
    setTouch(t) {
      if (t.interact) input.pulseInteract();
      if (t.jump) input.pulseJump();
      if (t.deploy) input.pulseDeploy();
      if (t.reset) input.pulseReset();
      if (t.bag) input.pulseBag();
      if (t.attack) input.pulseAttack();
      if (t.lookX) input.touch.lookX += t.lookX;
      if (t.lookY) input.touch.lookY += t.lookY;
      const rest = { ...t };
      delete rest.lookX;
      delete rest.lookY;
      Object.assign(input.touch, rest);
    },
    playing: () => playing && !paused,
    deal: (id) => gameplay.dealAction(id),
    toggleBag: () => gameplay.toggleBag(),
    equipSlot: (n) => {
      gameplay.equipSlot(n);
    },
    applySettings(p) {
      settings = { ...settings, ...p };
      writeSettings(settings);
      audio.setMuted(!settings.audio);
      if (p.perf) {
        autoScale = p.perf === "performance" ? 0.72 : 1;
        applyQuality(tierFor(settings.perf, touchClient, autoScale));
      }
    },
    settings: () => ({ ...settings }),
  };

  const qa = import.meta.env.DEV || new URLSearchParams(location.search).has("qa");
  function bindQa() {
    if (!qa) return;
    window.__controlsTest = {

      getYaw: () => (gameplay.player.vehicle ? gameplay.player.vehicle.yaw : gameplay.player.yaw),
      getSpeed: () =>
        gameplay.player.vehicle
          ? Math.hypot(gameplay.player.vehicle.vx, gameplay.player.vehicle.vz)
          : 0,
      setSteer: (v) => input.setSteer(v),
      setKeys: (codes) => input.setKeys(codes),
      enterNearestVehicle: () => gameplay.enterNearest(),
      isInVehicle: () => !!gameplay.player.vehicle,
      start: () => handle.start(),
      getPos: () => {
        const v = gameplay.player.vehicle;
        return { x: v ? v.x : gameplay.player.x, z: v ? v.z : gameplay.player.z };
      },
      getMoney: () => gameplay.money,
      getPrompt: () => gameplay.snapshot().prompt,
      isDrone: () => gameplay.isDrone(),
      warp: (x, z) => {
        const v = gameplay.player.vehicle;
        if (v) {
          v.x = x;
          v.z = z;
          v.vx = 0;
          v.vz = 0;
        } else {
          gameplay.player.x = x;
          gameplay.player.z = z;
        }
        for (const c of gameplay.vehicles) {
          if (c.type !== "police" || c.mode !== "police") continue;
          c.x = x >= 0 ? -168 : 168;
          c.z = z >= 0 ? -168 : 168;
          c.vx = 0;
          c.vz = 0;
          c.stuckT = 0;
        }
      },
      interact: () => input.pulseInteract(),
      resetVehicle: () => gameplay.resetStuckVehicle(),
      getHeat: () => ({ wanted: gameplay.wanted, status: gameplay.heatStatus() }),
      getMission: () => gameplay.snapshot().missionTitle,
      getObjective: () => gameplay.snapshot().objective,
      getRep: () => gameplay.snapshot().streetRep,
      getInv: () => {
        const lines = gameplay.snapshot().invLines;
        const o: Record<string, number> = {};
        for (const l of lines) o[l.name] = l.qty;
        return o;
      },
      getDeal: () => gameplay.snapshot().deal,
      deal: (id) => gameplay.dealAction(id),
      giveItem: (id, n, hot) => gameplay.giveItem(id, n, hot),
      setMoney: (n) => {
        gameplay.money = n;
      },
      robNearest: () => gameplay.robNearest(),
      startHoldup: () => gameplay.startHoldup(),
      spawnJob: (kind) => gameplay.spawnJob(kind),
      startSport: (id) => gameplay.startSport(id),
      getSport: () => gameplay.snapshot().sport?.title ?? null,
      getAthlete: () => {
        const a = gameplay.sports().athlete;
        return {
          speed: a.speed,
          power: a.power,
          agility: a.agility,
          endurance: a.endurance,
          rep: a.athleteRep,
        };
      },
      leaveSport: () => gameplay.leaveSport(),
      endSport: (win) => gameplay.endSport(win),
      getHealth: () => gameplay.player.health,
      setHealth: (n) => {
        gameplay.player.health = n;
      },
      getEquip: () => gameplay.snapshot().combat?.equipped ?? "Unarmed",
      giveEquip: (id) => gameplay.giveEquip(id),
      equipSlot: (slot) => gameplay.equipSlot(slot),
      fire: () => gameplay.fireNow(),
      setAim: (v) => gameplay.setAim(v),
      getAmmo: () => {
        const c = gameplay.snapshot().combat;
        return { mag: c?.mag ?? 0, reserve: c?.reserve ?? 0 };
      },
      openSupply: () => gameplay.openSupply(),
      buyEquip: (id) => gameplay.buyNamed(id),
      startRange: () => gameplay.startRange(),
      getHostiles: () => gameplay.hostilesAlive(),
      getBolts: () => gameplay.boltCount(),
      spawnEvent: (id) => gameplay.spawnEvent(id),
      resupply: () => gameplay.resupply(),
      setTouch: (t) => handle.setTouch(t),
      getInteract: () => gameplay.snapshot().interactLabel,
      getQuality: () => ({ scale: quality.scale, copCap: quality.copCap }),
      getLoot: () => gameplay.lootCount(),
      getPedFight: () => gameplay.fightCount(),
      forceResist: () => gameplay.forceNextResist(),
      getCopDist: () => gameplay.copDist(),
      getRegion: () => gameplay.getRegion(),
      travelTo: (id) => travelTo(id),
      setWanted: (n) => {
        gameplay.wanted = Math.max(0, Math.min(5, n));
      },
      getSceneCount: () => scene.children.length,
      getSlip: () => gameplay.player.vehicle?.slip ?? 0,
      getClimate: () => world.climate.id,
      getSave: () => {
        const s = loadSave();
        return {
          version: s.version,
          money: s.money,
          region: s.region,
          athleteRep: s.athlete.athleteRep,
        };
      },
      getVehicleName: () => gameplay.snapshot().vehicleName,
      flushSave: () => gameplay.flushSave(),
    };
  }
  bindQa();

  return handle;
}

