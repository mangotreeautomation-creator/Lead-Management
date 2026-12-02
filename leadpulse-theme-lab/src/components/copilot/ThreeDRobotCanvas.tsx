'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface ThreeDRobotCanvasProps {
  /** Size of the square WebGL canvas container in CSS pixels */
  size?: number;
  /** True while the Groq chat panel is open */
  isChatOpen?: boolean;
  /** True while waiting for Groq AI inference */
  isThinking?: boolean;
}

/**
 * Interactive WebGL 3D floating LeadPulse Copilot Robot.
 * Features PBR studio lighting, autonomous + cursor-reactive blinking/scanning eyes,
 * balloon-like vertical levitation, articulated claw arms, and sculpted detailing.
 * Pointer drag & click are intentionally delegated to the parent draggable dock.
 */
export const ThreeDRobotCanvas: React.FC<ThreeDRobotCanvasProps> = ({
  size = 104,
  isChatOpen = false,
  isThinking = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    isChatOpen,
    isThinking,
  });

  useEffect(() => {
    stateRef.current = { isChatOpen, isThinking };
  }, [isChatOpen, isThinking]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Renderer with transparent backdrop & studio filmic tone mapping
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = `${size}px`;
    renderer.domElement.style.height = `${size}px`;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Subtle studio reflection environment for ceramic shell & titanium claws
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera framed comfortably so levitation & arms never clip canvas edges
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.1, 5.95);

    // Three-point + rim studio lighting matched to LeadPulse Midnight & Violet palette
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x312e81, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(3.2, 4.4, 4.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc4b5fd, 0.78);
    fillLight.position.set(-4.0, 1.2, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x7c3aed, 1.15);
    rimLight.position.set(0.2, 2.8, -4.5);
    scene.add(rimLight);

    // Track geometries & materials for clean disposal
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // PBR Materials matching the white-gloss + azure-blue + titanium + dark visor reference
    const ceramicWhiteMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
      })
    );
    const softSlateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.35,
        metalness: 0.12,
      })
    );
    const visorGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x090f1d,
        roughness: 0.1,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    const titaniumMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.26,
        metalness: 0.82,
      })
    );
    const darkMetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.38,
        metalness: 0.72,
      })
    );
    const azureAccentMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6d28d9,
        roughness: 0.22,
        metalness: 0.18,
        clearcoat: 0.7,
      })
    );
    const eyeGlowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf5f3ff,
      })
    );
    const eyeHaloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa78bfa,
        transparent: true,
        opacity: 0.44,
      })
    );
    const smileGlowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
      })
    );
    const thrusterGlowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x8b5cf6,
        transparent: true,
        opacity: 0.9,
      })
    );
    const coreVioletMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7c3aed,
      })
    );

    // Radial soft levitation shadow / plasma ring under the floating robot
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0, 'rgba(109, 40, 217, 0.36)');
      grad.addColorStop(0.45, 'rgba(99, 102, 241, 0.16)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadowPlaneMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
      })
    );
    const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.1, 2.1)), shadowPlaneMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, -1.55, 0);
    scene.add(shadowDisc);

    // Master Robot Root (rotated 360° by mouse drag, levitates smoothly vertically)
    const spinPivot = new THREE.Group();
    scene.add(spinPivot);

    const floatRoot = new THREE.Group();
    spinPivot.add(floatRoot);

    // -------------------------------------------------------------------------
    // 1. HEAD ASSEMBLY (Rounded White TV Shell + Recessed Dark Visor + Face + Rear Vents)
    // -------------------------------------------------------------------------
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0.04);
    floatRoot.add(headGroup);

    // Outer white ceramic helmet
    const headShell = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(1.56, 1.24, 1.12, 8, 0.36)),
      ceramicWhiteMat
    );
    headGroup.add(headShell);

    // Recessed glossy dark visor face screen
    const visorScreen = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(1.18, 0.86, 0.22, 6, 0.22)),
      visorGlassMat
    );
    visorScreen.position.set(0, 0, 0.47);
    headGroup.add(visorScreen);

    // Facial Rig (Moves left/right/up/down gently inside the visor)
    const faceRig = new THREE.Group();
    faceRig.position.set(0, 0.01, 0.585);
    headGroup.add(faceRig);

    const makeEye = (x: number) => {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(x, 0.1, 0);

      const core = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.105, 0.055, 10, 16)),
        eyeGlowMat
      );
      core.scale.set(1.02, 1.0, 0.45);
      eyeHolder.add(core);

      const halo = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.165, 16, 16)),
        eyeHaloMat
      );
      halo.scale.set(1.05, 1.12, 0.2);
      halo.position.z = -0.01;
      eyeHolder.add(halo);

      return eyeHolder;
    };

    const leftEye = makeEye(-0.27);
    const rightEye = makeEye(0.27);
    faceRig.add(leftEye, rightEye);

    // Curved glowing happy smile
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, -0.14, 0),
      new THREE.Vector3(-0.11, -0.225, 0.015),
      new THREE.Vector3(0, -0.245, 0.02),
      new THREE.Vector3(0.11, -0.225, 0.015),
      new THREE.Vector3(0.24, -0.14, 0),
    ]);
    const smileMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(smileCurve, 24, 0.032, 10, false)),
      smileGlowMat
    );
    faceRig.add(smileMesh);

    // Side Ear Pods (Blue accents matching photo)
    [-1, 1].forEach((side) => {
      const earPod = new THREE.Group();
      earPod.position.set(side * 0.81, 0.0, -0.02);

      const collar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 24)),
        softSlateMat
      );
      collar.rotation.z = Math.PI / 2;
      earPod.add(collar);

      const cap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.2, 24, 24)),
        azureAccentMat
      );
      cap.scale.set(0.58, 1.05, 1.05);
      cap.position.x = side * 0.045;
      earPod.add(cap);

      headGroup.add(earPod);
    });

    // Top Bobbing Antenna
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(0, 0.62, -0.02);
    headGroup.add(antennaGroup);

    const antennaBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.07, 20)),
      softSlateMat
    );
    antennaGroup.add(antennaBase);

    const antennaStem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.042, 0.28, 16)),
      azureAccentMat
    );
    antennaStem.position.y = 0.16;
    antennaGroup.add(antennaStem);

    const antennaOrb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.145, 24, 24)),
      azureAccentMat
    );
    antennaOrb.position.y = 0.36;
    antennaGroup.add(antennaOrb);

    const antennaBeacon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.065, 16, 16)),
      thrusterGlowMat
    );
    antennaBeacon.position.set(0, 0.44, 0.06);
    antennaGroup.add(antennaBeacon);

    // Back of Head Industrial Panel (Visible when user spins robot 360°)
    const rearHeadPlate = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.92, 0.66, 0.1, 4, 0.12)),
      softSlateMat
    );
    rearHeadPlate.position.set(0, 0, -0.53);
    headGroup.add(rearHeadPlate);

    [-0.14, 0, 0.14].forEach((yOff) => {
      const ventSlat = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(0.56, 0.055, 0.05, 2, 0.02)),
        darkMetalMat
      );
      ventSlat.position.set(0, yOff, -0.57);
      headGroup.add(ventSlat);
    });

    const rearHeadLed = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.24, 0.04, 0.04, 2, 0.015)),
      coreVioletMat
    );
    rearHeadLed.position.set(0, -0.26, -0.57);
    headGroup.add(rearHeadLed);

    // -------------------------------------------------------------------------
    // 2. NECK & FLOATING TORSO + REAR JETPACK (360° Backside Detail!)
    // -------------------------------------------------------------------------
    const neckJoint = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.22, 24)),
      titaniumMat
    );
    neckJoint.position.set(0, -0.02, 0);
    floatRoot.add(neckJoint);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, -0.58, 0);
    floatRoot.add(torsoGroup);

    // Tapered cute balloon-like floating white body (no legs)
    const torsoShell = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(1.04, 1.0, 0.84, 8, 0.4)),
      ceramicWhiteMat
    );
    torsoGroup.add(torsoShell);

    // Subtle chest core emblem (LeadPulse violet-cyan glow)
    const chestPlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 24)),
      softSlateMat
    );
    chestPlate.rotation.x = Math.PI / 2;
    chestPlate.position.set(0, 0.08, 0.405);
    torsoGroup.add(chestPlate);

    const chestCore = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.085, 18, 18)),
      thrusterGlowMat
    );
    chestCore.scale.set(1, 1, 0.45);
    chestCore.position.set(0, 0.08, 0.43);
    torsoGroup.add(chestCore);

    // Bottom Anti-Gravity Levitation Nozzle & Glowing Halo
    const hoverNozzle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.26, 0.19, 0.12, 24)),
      darkMetalMat
    );
    hoverNozzle.position.set(0, -0.5, 0);
    torsoGroup.add(hoverNozzle);

    const hoverThrusterRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.16, 0.032, 12, 28)),
      thrusterGlowMat
    );
    hoverThrusterRing.rotation.x = Math.PI / 2;
    hoverThrusterRing.position.set(0, -0.565, 0);
    torsoGroup.add(hoverThrusterRing);

    // Rear Jetpack / Power Pack (Visible during 360° back-side spin!)
    const backpackShell = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.68, 0.68, 0.24, 5, 0.12)),
      softSlateMat
    );
    backpackShell.position.set(0, 0.03, -0.43);
    torsoGroup.add(backpackShell);

    const backpackSpine = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.32, 0.52, 0.1, 4, 0.05)),
      darkMetalMat
    );
    backpackSpine.position.set(0, 0.03, -0.54);
    torsoGroup.add(backpackSpine);

    const backpackCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 20)),
      coreVioletMat
    );
    backpackCore.rotation.x = Math.PI / 2;
    backpackCore.position.set(0, 0.08, -0.58);
    torsoGroup.add(backpackCore);

    [-0.2, 0.2].forEach((xJet) => {
      const miniPod = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 0.36, 16)),
        azureAccentMat
      );
      miniPod.position.set(xJet, -0.02, -0.5);
      torsoGroup.add(miniPod);

      const jetGlow = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.06, 12, 12)),
        thrusterGlowMat
      );
      jetGlow.position.set(xJet, -0.22, -0.5);
      torsoGroup.add(jetGlow);
    });

    // -------------------------------------------------------------------------
    // 3. SEGMENTED METALLIC ARMS + BLUE CUFFS + SILVER CLAW GRIPPERS
    // -------------------------------------------------------------------------
    const createClawArm = (side: -1 | 1) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.56, 0.24, 0);

      // Shoulder socket
      const shoulderBall = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.135, 18, 18)),
        darkMetalMat
      );
      shoulderPivot.add(shoulderBall);

      // Curved silver segmented arm tube
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.24, -0.12, 0.04),
        new THREE.Vector3(side * 0.31, -0.34, 0.12),
      ]);
      const armTube = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(armCurve, 18, 0.082, 14, false)),
        titaniumMat
      );
      shoulderPivot.add(armTube);

      // Segment rib rings along the metallic arm
      const elbowRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.095, 0.02, 10, 20)),
        darkMetalMat
      );
      elbowRing.position.set(side * 0.24, -0.12, 0.04);
      elbowRing.rotation.set(0.3, 0, side * 0.6);
      shoulderPivot.add(elbowRing);

      // Blue forearm cuff
      const cuffGroup = new THREE.Group();
      cuffGroup.position.set(side * 0.31, -0.44, 0.14);
      cuffGroup.rotation.z = side * 0.18;
      shoulderPivot.add(cuffGroup);

      const cuff = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.135, 0.155, 0.22, 22)),
        azureAccentMat
      );
      cuffGroup.add(cuff);

      const wristCollar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20)),
        ceramicWhiteMat
      );
      wristCollar.position.y = -0.12;
      cuffGroup.add(wristCollar);

      // Sculpted C-shaped titanium claw gripper
      const claw = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.135, 0.04, 12, 24, Math.PI * 1.48)),
        titaniumMat
      );
      claw.position.set(0, -0.25, 0.01);
      claw.rotation.z = side === 1 ? Math.PI * 0.72 : -Math.PI * 0.22;
      claw.rotation.y = side * 0.25;
      cuffGroup.add(claw);

      torsoGroup.add(shoulderPivot);
      return shoulderPivot;
    };

    const leftArm = createClawArm(-1);
    const rightArm = createClawArm(1);

    // Slight charismatic default 3/4 stance
    const DEFAULT_YAW = -0.14;
    const DEFAULT_PITCH = 0.04;

    let currentYaw = DEFAULT_YAW;
    let currentPitch = DEFAULT_PITCH;
    let isHovered = false;

    // Pointer cursor eye-tracking normalized (-1..1 across viewport)
    let cursorNormX = 0;
    let cursorNormY = 0;

    const onWindowPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      cursorNormX = Math.max(-1, Math.min(1, nx));
      cursorNormY = Math.max(-1, Math.min(1, ny));
    };

    const onCanvasEnter = () => {
      isHovered = true;
    };

    const onCanvasLeave = () => {
      isHovered = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerenter', onCanvasEnter);
    dom.addEventListener('pointerleave', onCanvasLeave);
    window.addEventListener('pointermove', onWindowPointerMove);

    // Autonomous Blink & Glance scheduler
    let nextBlinkAt = performance.now() + 2200;
    let blinkProgress = 0;
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const now = performance.now();
      const { isChatOpen: chatOpen, isThinking: thinking } = stateRef.current;

      // Gentle cursor-reactive posture shift (never spins away when dragged)
      const desiredYaw = DEFAULT_YAW + cursorNormX * 0.16;
      const desiredPitch = DEFAULT_PITCH + cursorNormY * 0.08;
      currentYaw += (desiredYaw - currentYaw) * 0.08;
      currentPitch += (desiredPitch - currentPitch) * 0.08;
      spinPivot.rotation.y = currentYaw;
      spinPivot.rotation.x = currentPitch;

      // 1. Balloon-like buoyant floating animation (up & down + gentle tilt)
      const hoverBoost = isHovered || chatOpen ? 0.04 : 0;
      const floatY = Math.sin(t * 2.25) * 0.13 + hoverBoost;
      floatRoot.position.y = floatY;
      floatRoot.rotation.z = Math.sin(t * 1.45) * 0.045;
      floatRoot.rotation.x = Math.cos(t * 1.65) * 0.035;

      // Ground anti-gravity shadow reacts dynamically to balloon altitude
      const shadowScale = 1.0 - floatY * 1.1;
      shadowDisc.scale.set(shadowScale, shadowScale, 1);
      shadowPlaneMat.opacity = Math.max(0.28, 0.85 - floatY * 1.5);

      // 2. Curious Head Tilt & Autonomous Left/Right Eye Scanning
      const idleScanX = Math.sin(t * 0.95) * 0.075 + Math.sin(t * 2.1) * 0.025;
      const targetEyeX = Math.max(-0.11, Math.min(0.11, idleScanX + cursorNormX * 0.065));
      const targetEyeY = Math.max(-0.055, Math.min(0.055, -cursorNormY * 0.04));

      faceRig.position.x += (targetEyeX - faceRig.position.x) * 0.12;
      faceRig.position.y += (targetEyeY + 0.01 - faceRig.position.y) * 0.12;

      headGroup.rotation.y = Math.sin(t * 0.95) * 0.11;
      headGroup.rotation.z = thinking ? Math.sin(t * 5.0) * 0.07 : Math.sin(t * 1.3) * 0.035;

      // 3. Natural Blink Cycle (Squashes both glowing eyes quickly)
      if (now >= nextBlinkAt && blinkProgress === 0) {
        blinkProgress = 0.001;
      }
      let eyeScaleY = 1;
      if (blinkProgress > 0) {
        blinkProgress += 0.14;
        eyeScaleY = Math.max(0.08, Math.abs(Math.cos(blinkProgress * Math.PI)));
        if (blinkProgress >= 1) {
          blinkProgress = 0;
          const doubleBlink = Math.random() < 0.22;
          nextBlinkAt = now + (doubleBlink ? 260 : 2400 + Math.random() * 2400);
        }
      }
      leftEye.scale.y = eyeScaleY;
      rightEye.scale.y = eyeScaleY;

      // Smile & glow energy when hovering, chatting, or thinking
      const energyPulse = thinking ? 0.5 + 0.5 * Math.sin(t * 9) : 0.5 + 0.5 * Math.sin(t * 3.2);
      eyeHaloMat.opacity = thinking ? 0.5 + energyPulse * 0.35 : 0.38 + energyPulse * 0.12;
      thrusterGlowMat.color.setHex(thinking ? 0x38bdf8 : 0x8b5cf6);
      smileMesh.scale.x = isHovered || chatOpen ? 1.07 : 1.0;

      // 4. Antenna spring wobble & articulated claw arm sway / friendly wave
      antennaGroup.rotation.z = -Math.sin(t * 2.25) * 0.09 - headGroup.rotation.z * 0.8;
      antennaGroup.rotation.x = Math.cos(t * 1.9) * 0.06;

      leftArm.rotation.z = 0.08 + Math.sin(t * 2.25 + 0.5) * 0.09;
      leftArm.rotation.x = Math.sin(t * 1.6) * 0.06;

      if (isHovered || chatOpen) {
        // Right arm lifts slightly in a warm interactive greeting stance
        rightArm.rotation.z = -0.34 + Math.sin(t * 5.5) * 0.12;
        rightArm.rotation.x = -0.18;
      } else {
        rightArm.rotation.z = -0.08 - Math.sin(t * 2.25 + 0.5) * 0.09;
        rightArm.rotation.x = -Math.sin(t * 1.6) * 0.06;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerenter', onCanvasEnter);
      dom.removeEventListener('pointerleave', onCanvasLeave);
      window.removeEventListener('pointermove', onWindowPointerMove);
      shadowTexture.dispose();
      envTarget.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, [size]);

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className="relative select-none pointer-events-none drop-shadow-[0_12px_22px_rgba(109,40,217,0.28)] transition-transform duration-300 group-hover:scale-[1.04]"
    />
  );
};
