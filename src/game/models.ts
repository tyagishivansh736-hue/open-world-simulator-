import * as THREE from 'three';
import { CharacterCustomization, VehicleSpec } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torsoMesh: THREE.Mesh;
  pantsLeft: THREE.Mesh;
  pantsRight: THREE.Mesh;
  headMesh: THREE.Mesh;
  hairMesh: THREE.Mesh;
  capGroup: THREE.Group;
  explorerHatGroup: THREE.Group;
  backpackGroup: THREE.Group;
  cameraGroup: THREE.Group;
  torchGroup: THREE.Group;
  torchLight: THREE.SpotLight;
  walkPhase: number;
}

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  paintMeshes: THREE.Mesh[];
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  doorPivot: THREE.Group;
  headlightMeshes: THREE.Mesh[];
  headlightSpotLeft: THREE.SpotLight;
  headlightSpotRight: THREE.SpotLight;
  tailLightMeshes: THREE.Mesh[];
  leftIndicators: THREE.Mesh[];
  rightIndicators: THREE.Mesh[];
  isBike: boolean;
}

export function createCharacterRig(
  customization: CharacterCustomization,
  equipped: { backpack: boolean; camera: boolean; torch: boolean; jacket: boolean },
  contactShadowTex: THREE.Texture
): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: customization.skinTone, roughness: 0.65, metalness: 0.05 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: customization.jacketColor, roughness: 0.72, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: customization.pantsColor, roughness: 0.85, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({ color: customization.hairColor, roughness: 0.8, metalness: 0.05 });

  // Torso (centered at y = 1.12)
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), jacketMat);
  torsoMesh.position.y = 1.12;
  torsoMesh.castShadow = true;
  bodyGroup.add(torsoMesh);

  // Jacket lapel / collar accent
  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.1, 0.3),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5, metalness: 0.2 })
  );
  collar.position.set(0, 1.4, 0);
  bodyGroup.add(collar);

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.58, 0);
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Eyes (facing +Z local forward)
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeMat);
  leftEye.position.set(-0.07, 0.03, 0.165);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.07;
  headGroup.add(leftEye, rightEye);

  // Hair
  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), hairMat);
  hairMesh.position.set(0, 0.14, -0.01);
  headGroup.add(hairMesh);

  // Cap
  const capGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.13, 0.35),
    new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.6 })
  );
  capCrown.position.set(0, 0.15, 0);
  const capBrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.03, 0.18),
    new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 })
  );
  capBrim.position.set(0, 0.1, 0.2);
  capGroup.add(capCrown, capBrim);
  headGroup.add(capGroup);

  // Explorer hat
  const explorerHatGroup = new THREE.Group();
  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.32, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.75 })
  );
  hatBrim.position.set(0, 0.13, 0);
  const hatTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.19, 0.15, 16),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
  );
  hatTop.position.set(0, 0.21, 0);
  explorerHatGroup.add(hatBrim, hatTop);
  headGroup.add(explorerHatGroup);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.38, 0);
  const lArmSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.16), jacketMat);
  lArmSleeve.position.y = -0.18;
  lArmSleeve.castShadow = true;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.13), skinMat);
  lHand.position.y = -0.45;
  leftArm.add(lArmSleeve, lHand);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.38, 0);
  const rArmSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.16), jacketMat);
  rArmSleeve.position.y = -0.18;
  rArmSleeve.castShadow = true;
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.13), skinMat);
  rHand.position.y = -0.45;
  rightArm.add(rArmSleeve, rHand);
  bodyGroup.add(rightArm);

  // Tactical Torch attached to right hand
  const torchGroup = new THREE.Group();
  torchGroup.position.set(0, -0.5, 0.1);
  const torchBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.03, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.25 })
  );
  torchBody.rotation.x = Math.PI / 2;
  const torchLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10),
    new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fef08a', emissiveIntensity: 2.0 })
  );
  torchLens.rotation.x = Math.PI / 2;
  torchLens.position.z = 0.11;
  torchGroup.add(torchBody, torchLens);

  const torchLight = new THREE.SpotLight(0xfffbeb, 6.0, 42, Math.PI / 5.5, 0.45, 1.3);
  torchLight.position.set(0, 0, 0.12);
  const torchTarget = new THREE.Object3D();
  torchTarget.position.set(0, -0.4, 12);
  torchGroup.add(torchTarget);
  torchLight.target = torchTarget;
  torchGroup.add(torchLight);
  rightArm.add(torchGroup);

  // Explorer Backpack
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 1.15, -0.22);
  const packMain = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.48, 0.18),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.78 })
  );
  const packPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.22, 0.08),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
  );
  packPocket.position.set(0, -0.08, -0.1);
  backpackGroup.add(packMain, packPocket);
  bodyGroup.add(backpackGroup);

  // Pro Camera slung on chest
  const cameraGroup = new THREE.Group();
  cameraGroup.position.set(0.06, 1.08, 0.18);
  const camBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.1, 0.08),
    new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.6, roughness: 0.3 })
  );
  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.04, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.85, roughness: 0.2 })
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.z = 0.06;
  cameraGroup.add(camBody, camLens);
  bodyGroup.add(cameraGroup);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.82, 0);
  const pantsLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.2), pantsMat);
  pantsLeft.position.y = -0.34;
  pantsLeft.castShadow = true;
  const shoeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.28), shoeMat);
  shoeLeft.position.set(0, -0.74, 0.04);
  leftLeg.add(pantsLeft, shoeLeft);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.82, 0);
  const pantsRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.2), pantsMat);
  pantsRight.position.y = -0.34;
  pantsRight.castShadow = true;
  const shoeRight = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.28), shoeMat);
  shoeRight.position.set(0, -0.74, 0.04);
  rightLeg.add(pantsRight, shoeRight);
  bodyGroup.add(rightLeg);

  const rig: CharacterRig = {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    torsoMesh,
    pantsLeft,
    pantsRight,
    headMesh,
    hairMesh,
    capGroup,
    explorerHatGroup,
    backpackGroup,
    cameraGroup,
    torchGroup,
    torchLight,
    walkPhase: 0,
  };

  applyCharacterAppearance(rig, customization, equipped);
  return rig;
}

export function applyCharacterAppearance(
  rig: CharacterRig,
  customization: CharacterCustomization,
  equipped: { backpack: boolean; camera: boolean; torch: boolean; jacket: boolean }
): void {
  (rig.headMesh.material as THREE.MeshStandardMaterial).color.set(customization.skinTone);
  (rig.torsoMesh.material as THREE.MeshStandardMaterial).color.set(
    equipped.jacket ? customization.jacketColor : '#e2e8f0'
  );
  (rig.pantsLeft.material as THREE.MeshStandardMaterial).color.set(customization.pantsColor);
  (rig.hairMesh.material as THREE.MeshStandardMaterial).color.set(customization.hairColor);

  rig.capGroup.visible = customization.hatStyle === 'cap';
  rig.explorerHatGroup.visible = customization.hatStyle === 'explorer';
  rig.backpackGroup.visible = equipped.backpack;
  rig.cameraGroup.visible = equipped.camera;
  rig.torchGroup.visible = equipped.torch;
  rig.torchLight.visible = equipped.torch;
}

export function updateCharacterAnimation(
  rig: CharacterRig,
  horizontalSpeed: number,
  isRunning: boolean,
  isGrounded: boolean,
  dt: number
): void {
  if (!isGrounded) {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.45, 10, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.35, 10, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.7, 10, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.7, 10, dt);
    return;
  }

  if (horizontalSpeed > 0.35) {
    const cadence = isRunning ? 13 : 8.5;
    rig.walkPhase += dt * cadence;
    const amp = isRunning ? 0.78 : 0.48;
    const swing = Math.sin(rig.walkPhase) * amp;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.85;
    rig.rightArm.rotation.x = rig.torchGroup.visible ? -0.85 + swing * 0.2 : swing * 0.85;
    rig.bodyGroup.position.y = Math.abs(Math.sin(rig.walkPhase)) * 0.05;
  } else {
    rig.walkPhase += dt * 2;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 12, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 12, dt);
    const targetRightArm = rig.torchGroup.visible ? -0.95 : 0;
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRightArm, 12, dt);
    rig.bodyGroup.position.y = Math.sin(rig.walkPhase) * 0.015;
  }
}

export function createVehicleRig(
  spec: VehicleSpec,
  colorHex: string,
  contactShadowTex: THREE.Texture,
  enableSpotLights: boolean
): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMeshes: THREE.Mesh[] = [];
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const headlightMeshes: THREE.Mesh[] = [];
  const tailLightMeshes: THREE.Mesh[] = [];
  const leftIndicators: THREE.Mesh[] = [];
  const rightIndicators: THREE.Mesh[] = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.35, roughness: 0.6 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.16 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.85,
    roughness: 0.1,
    transparent: true,
    opacity: 0.82,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#e0f2fe',
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.3,
    roughness: 0.25,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.type === 'bike' ? 1.4 : 2.9, spec.type === 'bike' ? 2.6 : 5.4),
    shadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const makeWheel = (radius: number, width: number) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 10), trimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    wheels.push(wg);
    return wg;
  };

  const doorPivot = new THREE.Group();

  if (spec.type === 'bike') {
    // Composite Sport Superbike
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 1.55), trimMat);
    frame.position.set(0, 0.58, 0);
    frame.castShadow = true;
    bodyGroup.add(frame);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.9), paintMat);
    fairing.position.set(0, 0.72, 0.35);
    fairing.rotation.x = 0.2;
    fairing.castShadow = true;
    paintMeshes.push(fairing);
    bodyGroup.add(fairing);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.55), paintMat);
    tank.position.set(0, 0.86, 0.05);
    paintMeshes.push(tank);
    bodyGroup.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.55), trimMat);
    seat.position.set(0, 0.78, -0.42);
    bodyGroup.add(seat);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.04), glassMat);
    windshield.position.set(0, 0.98, 0.72);
    windshield.rotation.x = -0.55;
    bodyGroup.add(windshield);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.96, 0.55);
    bodyGroup.add(handlebar);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.65, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.42, -0.55);
    bodyGroup.add(exhaust);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.36, 0.78);
    const fWheel = makeWheel(0.35, 0.16);
    frontPivot.add(fWheel);
    frontSteerPivots.push(frontPivot);
    bodyGroup.add(frontPivot);

    const rWheel = makeWheel(0.36, 0.2);
    rWheel.position.set(0, 0.36, -0.76);
    bodyGroup.add(rWheel);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), headlightMat.clone());
    hl.position.set(0, 0.76, 0.82);
    headlightMeshes.push(hl);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.05), tailLightMat.clone());
    tl.position.set(0, 0.76, -0.82);
    tailLightMeshes.push(tl);
    bodyGroup.add(tl);

    const indL = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0 })
    );
    indL.position.set(-0.22, 0.76, 0.72);
    const indR = indL.clone();
    indR.material = indL.material.clone();
    indR.position.x = 0.22;
    leftIndicators.push(indL);
    rightIndicators.push(indR);
    bodyGroup.add(indL, indR);
  } else {
    // Luxury Cars (BMW M5, Mercedes S580/G63, Audi RS7/R8, Sooryavansham Sovereign)
    const isSuv = spec.type === 'suv';
    const isCoupe = spec.type === 'coupe';
    const chassisW = isCoupe ? 2.02 : 1.96;
    const chassisL = isCoupe ? 4.45 : isSuv ? 4.65 : 4.82;
    const lowerH = isSuv ? 0.68 : 0.54;
    const lowerY = isSuv ? 0.72 : 0.56;

    // Lower body hull
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(chassisW, lowerH, chassisL), paintMat);
    lowerHull.position.set(0, lowerY, 0);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    paintMeshes.push(lowerHull);
    bodyGroup.add(lowerHull);

    // Front & rear sculpted bumpers
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(chassisW * 0.98, 0.28, 0.28), trimMat);
    frontBumper.position.set(0, lowerY - 0.14, chassisL / 2 + 0.05);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(chassisW * 0.98, 0.26, 0.24), trimMat);
    rearBumper.position.set(0, lowerY - 0.15, -chassisL / 2 - 0.04);
    bodyGroup.add(frontBumper, rearBumper);

    // Cabin / Greenhouse
    const cabinH = isSuv ? 0.68 : isCoupe ? 0.44 : 0.5;
    const cabinL = isSuv ? 2.9 : isCoupe ? 2.05 : 2.45;
    const cabinZ = isSuv ? -0.35 : -0.22;
    const cabinY = lowerY + lowerH / 2 + cabinH / 2 - 0.02;

    const cabinFrame = new THREE.Mesh(new THREE.BoxGeometry(chassisW * 0.84, cabinH, cabinL), paintMat);
    cabinFrame.position.set(0, cabinY, cabinZ);
    cabinFrame.castShadow = true;
    paintMeshes.push(cabinFrame);
    bodyGroup.add(cabinFrame);

    // Glass wrap-around windows
    const glassWrap = new THREE.Mesh(
      new THREE.BoxGeometry(chassisW * 0.86, cabinH * 0.74, cabinL * 0.94),
      glassMat
    );
    glassWrap.position.set(0, cabinY - 0.02, cabinZ);
    bodyGroup.add(glassWrap);

    // Brand-signature grille at front (+Z)
    if (spec.brand === 'BMW') {
      const kidneyL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.08), chromeMat);
      kidneyL.position.set(-0.24, lowerY + 0.02, chassisL / 2 + 0.04);
      const kidneyR = kidneyL.clone();
      kidneyR.position.x = 0.24;
      const kidneyInnerL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.09), trimMat);
      kidneyInnerL.position.copy(kidneyL.position);
      const kidneyInnerR = kidneyInnerL.clone();
      kidneyInnerR.position.copy(kidneyR.position);
      bodyGroup.add(kidneyL, kidneyR, kidneyInnerL, kidneyInnerR);
    } else if (spec.brand === 'Mercedes-Benz') {
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 0.08), chromeMat);
      grille.position.set(0, lowerY + 0.04, chassisL / 2 + 0.04);
      const starRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 20), chromeMat);
      starRing.position.set(0, lowerY + 0.04, chassisL / 2 + 0.09);
      bodyGroup.add(grille, starRing);
    } else {
      const hexGrille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.08), trimMat);
      hexGrille.position.set(0, lowerY - 0.02, chassisL / 2 + 0.04);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.28, 0.06),
        spec.brand === 'Heritage' ? new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.9, roughness: 0.15 }) : chromeMat
      );
      rim.position.set(0, lowerY - 0.02, chassisL / 2 + 0.03);
      bodyGroup.add(rim, hexGrille);
    }

    // Rear sport spoiler & quad exhausts
    if (!isSuv) {
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(chassisW * 0.86, 0.06, 0.22), trimMat);
      spoiler.position.set(0, lowerY + lowerH / 2 + 0.08, -chassisL / 2 + 0.16);
      bodyGroup.add(spoiler);
    }
    [-0.62, -0.48, 0.48, 0.62].forEach((exX) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 10), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(exX, lowerY - 0.2, -chassisL / 2 - 0.08);
      bodyGroup.add(pipe);
    });

    // Animated driver door (Left side -X, hinged at front A-pillar)
    doorPivot.position.set(-chassisW / 2 - 0.01, lowerY, 0.55);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, lowerH * 0.82, 1.05), paintMat);
    doorPanel.position.set(0, 0, -0.52);
    paintMeshes.push(doorPanel);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.16), chromeMat);
    doorHandle.position.set(-0.04, 0.12, -0.82);
    doorPivot.add(doorPanel, doorHandle);
    bodyGroup.add(doorPivot);

    // Wheels
    const wheelR = isSuv ? 0.42 : 0.36;
    const wheelW = 0.26;
    const axleFrontZ = chassisL / 2 - 0.82;
    const axleRearZ = -chassisL / 2 + 0.84;
    const trackX = chassisW / 2 - 0.05;

    const flPivot = new THREE.Group();
    flPivot.position.set(-trackX, wheelR, axleFrontZ);
    flPivot.add(makeWheel(wheelR, wheelW));
    const frPivot = new THREE.Group();
    frPivot.position.set(trackX, wheelR, axleFrontZ);
    frPivot.add(makeWheel(wheelR, wheelW));
    frontSteerPivots.push(flPivot, frPivot);
    bodyGroup.add(flPivot, frPivot);

    const rlWheel = makeWheel(wheelR, wheelW);
    rlWheel.position.set(-trackX, wheelR, axleRearZ);
    const rrWheel = makeWheel(wheelR, wheelW);
    rrWheel.position.set(trackX, wheelR, axleRearZ);
    bodyGroup.add(rlWheel, rrWheel);

    // Headlights & Tail Lights
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.08), headlightMat.clone());
    hlL.position.set(-chassisW * 0.34, lowerY + 0.06, chassisL / 2 + 0.03);
    const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.08), headlightMat.clone());
    hlR.position.set(chassisW * 0.34, lowerY + 0.06, chassisL / 2 + 0.03);
    headlightMeshes.push(hlL, hlR);
    bodyGroup.add(hlL, hlR);

    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.07), tailLightMat.clone());
    tlL.position.set(-chassisW * 0.33, lowerY + 0.08, -chassisL / 2 - 0.02);
    const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.07), tailLightMat.clone());
    tlR.position.set(chassisW * 0.33, lowerY + 0.08, -chassisL / 2 - 0.02);
    tailLightMeshes.push(tlL, tlR);
    bodyGroup.add(tlL, tlR);

    // Indicators (front & rear amber corners)
    const indMatL = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0 });
    const indMatR = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0 });
    const fIndL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.1), indMatL);
    fIndL.position.set(-chassisW * 0.45, lowerY + 0.06, chassisL / 2 + 0.03);
    const rIndL = fIndL.clone();
    rIndL.position.set(-chassisW * 0.45, lowerY + 0.08, -chassisL / 2 - 0.02);

    const fIndR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.1), indMatR);
    fIndR.position.set(chassisW * 0.45, lowerY + 0.06, chassisL / 2 + 0.03);
    const rIndR = fIndR.clone();
    rIndR.position.set(chassisW * 0.45, lowerY + 0.08, -chassisL / 2 - 0.02);

    leftIndicators.push(fIndL, rIndL);
    rightIndicators.push(fIndR, rIndR);
    bodyGroup.add(fIndL, rIndL, fIndR, rIndR);
  }

  // Real 3D Headlight SpotLights
  const headlightSpotLeft = new THREE.SpotLight(0xf8fafc, 0, 58, Math.PI / 4.5, 0.45, 1.15);
  const headlightSpotRight = new THREE.SpotLight(0xf8fafc, 0, 58, Math.PI / 4.5, 0.45, 1.15);
  headlightSpotLeft.position.set(-0.65, 0.85, 2.1);
  headlightSpotRight.position.set(0.65, 0.85, 2.1);
  const targetL = new THREE.Object3D();
  targetL.position.set(-1.5, 0, 26);
  const targetR = new THREE.Object3D();
  targetR.position.set(1.5, 0, 26);
  bodyGroup.add(targetL, targetR, headlightSpotLeft, headlightSpotRight);
  headlightSpotLeft.target = targetL;
  headlightSpotRight.target = targetR;
  if (!enableSpotLights) {
    headlightSpotLeft.visible = false;
    headlightSpotRight.visible = false;
  }

  return {
    root,
    bodyGroup,
    paintMeshes,
    wheels,
    frontSteerPivots,
    doorPivot,
    headlightMeshes,
    headlightSpotLeft,
    headlightSpotRight,
    tailLightMeshes,
    leftIndicators,
    rightIndicators,
    isBike: spec.type === 'bike',
  };
}

export function setVehiclePaintColor(rig: VehicleRig, hex: string): void {
  rig.paintMeshes.forEach((m) => {
    (m.material as THREE.MeshPhysicalMaterial).color.set(hex);
  });
}

export function createAirlinerModel(): THREE.Group {
  const plane = new THREE.Group();
  const fuselageMat = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    metalness: 0.35,
    roughness: 0.25,
    clearcoat: 0.9,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.6, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.3 });

  // Fuselage
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 19, 20), fuselageMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 3.2;
  body.castShadow = true;
  plane.add(body);

  // Nose cone
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.65, 4.2, 20), fuselageMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 3.2, 11.6);
  plane.add(nose);

  // Cockpit glass
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.2), darkMat);
  cockpit.position.set(0, 4.05, 9.8);
  plane.add(cockpit);

  // Main Swept Wings
  const wingGeo = new THREE.BoxGeometry(22, 0.28, 3.6);
  const wings = new THREE.Mesh(wingGeo, fuselageMat);
  wings.position.set(0, 2.7, 1.2);
  wings.castShadow = true;
  plane.add(wings);

  // Wingtip winglets
  [-11, 11].forEach((x) => {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 1.2), accentMat);
    tip.position.set(x, 3.25, 0.8);
    plane.add(tip);
  });

  // Twin Jet Turbines
  [-5.2, 5.2].forEach((x) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 3.1, 16), darkMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(x, 1.9, 1.8);
    plane.add(pod);
  });

  // Tail Fin & Stabilizer
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 2.8), accentMat);
  tailFin.position.set(0, 5.6, -8.5);
  const horizStab = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 1.9), fuselageMat);
  horizStab.position.set(0, 3.6, -8.8);
  plane.add(tailFin, horizStab);

  // Landing gear
  [
    [0, 1.1, 7.5],
    [-2.5, 1.1, -0.5],
    [2.5, 1.1, -0.5],
  ].forEach(([gx, gy, gz]) => {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.8, 8), darkMat);
    strut.position.set(gx, gy, gz);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(gx, 0.45, gz);
    plane.add(strut, wheel);
  });

  return plane;
}

export function createPassengerTrainModel(): THREE.Group {
  const train = new THREE.Group();
  const locoMat = new THREE.MeshPhysicalMaterial({
    color: '#dc2626',
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.8,
  });
  const coachMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.4, roughness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.4, roughness: 0.3 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#fde047',
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const bogieMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });

  // Locomotive (front at +X local)
  const loco = new THREE.Mesh(new THREE.BoxGeometry(14, 3.4, 3.1), locoMat);
  loco.position.set(0, 2.2, 0);
  loco.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.95), locoMat);
  nose.position.set(7.6, 1.75, 0);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 2.5), windowMat);
  cabGlass.position.set(6.95, 2.9, 0);
  const bogie1 = new THREE.Mesh(new THREE.BoxGeometry(13, 0.65, 2.4), bogieMat);
  bogie1.position.set(0, 0.5, 0);
  train.add(loco, nose, cabGlass, bogie1);

  // Two Passenger Coaches trailing behind (-X)
  [-16.5, -32.5].forEach((cx) => {
    const coach = new THREE.Mesh(new THREE.BoxGeometry(14.5, 3.3, 3.05), coachMat);
    coach.position.set(cx, 2.15, 0);
    coach.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.5, 3.08), stripeMat);
    stripe.position.set(cx, 1.4, 0);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.9, 3.1), windowMat);
    winBand.position.set(cx, 2.45, 0);
    const cBogie = new THREE.Mesh(new THREE.BoxGeometry(13, 0.65, 2.4), bogieMat);
    cBogie.position.set(cx, 0.5, 0);
    train.add(coach, stripe, winBand, cBogie);
  });

  return train;
}
