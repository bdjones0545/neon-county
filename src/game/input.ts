import type { TouchState } from "./types";

const GAME_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyQ",
  "KeyC",
  "KeyE",
  "KeyP",
  "KeyF",
  "KeyR",
  "KeyI",
  "KeyB",
  "KeyT",
  "KeyG",
  "KeyX",
  "KeyV",
  "Tab",
  "Digit1",
  "Digit2",
  "Digit3",
  "Digit4",
  "Digit5",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
]);

export type InputState = {
  throttle: number;
  steer: number;
  sprint: boolean;
  jump: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
  escapePressed: boolean;
  deployPressed: boolean;
  resetPressed: boolean;
  bagPressed: boolean;
  altPressed: boolean;
  switchPressed: boolean;
  slot: number;
  handbrake: boolean;
  lookX: number;
  lookY: number;
  attack: boolean;
  attackPressed: boolean;
  aim: boolean;
  wheel: boolean;
  dodgePressed: boolean;
  reloadPressed: boolean;
  camRel: boolean;
  gas: number;
};

function emptyTouch(): TouchState {
  return {
    x: 0,
    y: 0,
    jump: false,
    interact: false,
    sprint: false,
    brake: false,
    deploy: false,
    droneDown: false,
    reset: false,
    bag: false,
    action: false,
    aim: false,
    attack: false,
    wheel: false,
    dodge: false,
    lookX: 0,
    lookY: 0,
    gas: 0,
    handbrake: false,
    slotPick: 0,
  };
}

export function createInput() {
  const keys = new Set<string>();
  const touch: TouchState = emptyTouch();
  let qaSteer: number | null = null;
  let prevJump = false;
  let prevInteract = false;
  let prevPause = false;
  let prevEscape = false;
  let prevDeploy = false;
  let prevReset = false;
  let prevBag = false;
  let prevAlt = false;
  let prevSwitch = false;
  let prevAttack = false;
  let prevDodge = false;
  let prevReload = false;
  let interactPulse = false;
  let jumpPulse = false;
  let deployPulse = false;
  let resetPulse = false;
  let bagPulse = false;
  let attackPulse = false;
  const mouse = new Set<number>();

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      return;
    }
    keys.add(e.code);
    if (GAME_CODES.has(e.code)) e.preventDefault();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  const clear = () => {
    keys.clear();
    mouse.clear();
    Object.assign(touch, emptyTouch());
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear();
  });
  window.addEventListener("pagehide", clear);

  function pollGamepad(actions: InputState) {
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (!pad || pad.mapping !== "standard") continue;
      const lx = pad.axes[0] ?? 0;
      const ly = pad.axes[1] ?? 0;
      const mag = Math.hypot(lx, ly);
      const dz = 0.18;
      let x = 0;
      let y = 0;
      if (mag > dz) {
        const scale = ((mag - dz) / (1 - dz)) / mag;
        x = lx * scale;
        y = -ly * scale;
      }
      if (Math.abs(y) > 0.05) actions.throttle = y;
      if (Math.abs(x) > 0.05) actions.steer = -x;
      const rx = pad.axes[2] ?? 0;
      const ry = pad.axes[3] ?? 0;
      if (Math.abs(rx) > 0.12) actions.lookX += rx * 0.045;
      if (Math.abs(ry) > 0.12) actions.lookY += ry * 0.03;
      if (pad.buttons[0]?.pressed) actions.jump = true;
      if (pad.buttons[1]?.pressed) actions.sprint = true;
      if (pad.buttons[2]?.pressed) actions.interactPressed = true;
      if (pad.buttons[5]?.pressed) actions.handbrake = true;
      if (pad.buttons[7]?.value && pad.buttons[7].value > 0.4) {
        actions.throttle = -pad.buttons[7].value;
      }
      if (pad.buttons[6]?.value && pad.buttons[6].value > 0.4) {
        actions.gas = pad.buttons[6].value;
        actions.throttle = pad.buttons[6].value;
      }
      if (pad.buttons[9]?.pressed) actions.pausePressed = true;
      if (pad.buttons[12]?.pressed) actions.throttle = 1;
      if (pad.buttons[13]?.pressed) actions.throttle = -1;
      if (pad.buttons[14]?.pressed) actions.steer = 1;
      if (pad.buttons[15]?.pressed) actions.steer = -1;
      if (pad.buttons[4]?.pressed) actions.resetPressed = true;
    }
  }

  const actions: InputState = {
    throttle: 0,
    steer: 0,
    sprint: false,
    jump: false,
    jumpPressed: false,
    interactPressed: false,
    pausePressed: false,
    escapePressed: false,
    deployPressed: false,
    resetPressed: false,
    bagPressed: false,
    altPressed: false,
    switchPressed: false,
    slot: 0,
    handbrake: false,
    lookX: 0,
    lookY: 0,
    attack: false,
    attackPressed: false,
    aim: false,
    wheel: false,
    dodgePressed: false,
    reloadPressed: false,
    camRel: false,
    gas: 0,
  };

  return {
    touch,
    update(): InputState {
      let throttle = 0;
      let steer = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) throttle += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) throttle -= 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) steer += 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) steer -= 1;

      const stickMag = Math.hypot(touch.x, touch.y);
      if (Math.abs(touch.y) > 0.08) throttle = touch.y;
      if (Math.abs(touch.x) > 0.08) steer = -touch.x;
      if (touch.gas > 0.05) throttle = touch.gas;
      if (touch.brake) throttle = Math.min(throttle, -0.9);

      if (qaSteer != null) steer = qaSteer;

      const jumpHeld = keys.has("Space") || touch.jump || jumpPulse;
      const interactHeld = keys.has("KeyE") || touch.interact || interactPulse;
      const pauseHeld = keys.has("KeyP");
      const escapeHeld = keys.has("Escape");
      const deployHeld = keys.has("KeyF") || touch.deploy || deployPulse;
      const resetHeld = keys.has("KeyR") || touch.reset || resetPulse;
      const bagHeld = keys.has("KeyI") || keys.has("KeyB") || touch.bag || bagPulse;
      const altHeld = keys.has("KeyQ") || touch.action;
      const switchHeld = keys.has("KeyC");
      const attackHeld = mouse.has(0) || keys.has("KeyT") || touch.attack || attackPulse;
      const aimHeld = mouse.has(2) || keys.has("KeyV") || touch.aim;
      const wheelHeld = keys.has("Tab") || keys.has("KeyG") || touch.wheel;
      const dodgeHeld = keys.has("KeyX") || touch.dodge;
      const reloadHeld = keys.has("KeyR") && !touch.reset;

      let slot = 0;
      if (keys.has("Digit1")) slot = 1;
      else if (keys.has("Digit2")) slot = 2;
      else if (keys.has("Digit3")) slot = 3;
      else if (keys.has("Digit4")) slot = 4;
      else if (keys.has("Digit5")) slot = 5;
      if (touch.slotPick > 0) slot = touch.slotPick;

      actions.throttle = Math.max(-1, Math.min(1, throttle));
      actions.steer = Math.max(-1, Math.min(1, steer));
      actions.sprint =
        keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.sprint || (stickMag > 0.82 && !touch.brake);
      actions.jump = jumpHeld;
      actions.handbrake = jumpHeld || touch.brake || touch.handbrake;
      actions.jumpPressed = (jumpHeld && !prevJump) || jumpPulse;
      actions.interactPressed = (interactHeld && !prevInteract) || interactPulse;
      actions.pausePressed = pauseHeld && !prevPause;
      actions.escapePressed = escapeHeld && !prevEscape;
      actions.deployPressed = (deployHeld && !prevDeploy) || deployPulse;
      actions.resetPressed = (resetHeld && !prevReset) || resetPulse;
      actions.bagPressed = (bagHeld && !prevBag) || bagPulse;
      actions.altPressed = altHeld && !prevAlt;
      actions.switchPressed = switchHeld && !prevSwitch;
      actions.slot = slot;
      actions.attack = attackHeld;
      actions.attackPressed = (attackHeld && !prevAttack) || attackPulse;
      actions.aim = aimHeld;
      actions.wheel = wheelHeld;
      actions.dodgePressed = dodgeHeld && !prevDodge;
      actions.reloadPressed = reloadHeld && !prevReload;
      actions.lookX = touch.lookX;
      actions.lookY = touch.lookY;
      actions.camRel = stickMag > 0.08;
      actions.gas = touch.gas;

      touch.lookX = 0;
      touch.lookY = 0;

      prevJump = jumpHeld;
      prevInteract = interactHeld;
      prevPause = pauseHeld;
      prevEscape = escapeHeld;
      prevDeploy = deployHeld;
      prevReset = resetHeld;
      prevBag = bagHeld;
      prevAlt = altHeld;
      prevSwitch = switchHeld;
      prevAttack = attackHeld;
      prevDodge = dodgeHeld;
      prevReload = reloadHeld;
      interactPulse = false;
      jumpPulse = false;
      deployPulse = false;
      resetPulse = false;
      bagPulse = false;
      attackPulse = false;

      pollGamepad(actions);
      return actions;
    },
    setKeys(codes: string[]) {
      keys.clear();
      for (const c of codes) keys.add(c);
    },
    setSteer(v: number | null) {
      qaSteer = v;
    },
    pulseInteract() {
      interactPulse = true;
    },
    pulseJump() {
      jumpPulse = true;
    },
    pulseDeploy() {
      deployPulse = true;
    },
    pulseReset() {
      resetPulse = true;
    },
    pulseBag() {
      bagPulse = true;
    },
    pulseAttack() {
      attackPulse = true;
    },
    setMouse(button: number, down: boolean) {
      if (down) mouse.add(button);
      else mouse.delete(button);
    },
    clearMouse() {
      mouse.clear();
    },
    clearHeld() {
      clear();
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clear);
    },
  };
}
