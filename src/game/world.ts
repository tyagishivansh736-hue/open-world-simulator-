import * as THREE from 'three';
import { PROPERTY_CATALOG } from '../types/game';
import { createAirlinerModel, createPassengerTrainModel } from './models';
import { WorldTextureSet } from './textures';

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractiveZone {
  id: string;
  type: 'property' | 'dealership' | 'equipment' | 'airport' | 'railway' | 'mission' | 'door' | 'crate';
  x: number;
  z: number;
  radius: number;
  label: string;
  sublabel: string;
  ringMesh?: THREE.Mesh;
  collected?: boolean;
}

export interface WorldRefs {
  colliders: BuildingCollider[];
  zones: InteractiveZone[];
  waterMesh: THREE.Mesh;
  skylineMat: THREE.MeshStandardMaterial;
  streetLampBulbMat: THREE.MeshStandardMaterial;
  trainGroup: THREE.Group;
  suryapurAirliner: THREE.Group;
  devgarhAirliner: THREE.Group;
  beaconGroup: THREE.Group;
  interactiveDoors: Array<{ pivot: THREE.Group; x: number; z: number; open: boolean }>;
}

/**
 * Returns terrain / bridge surface height at any world (x, z).
 * Ensures every actor, vehicle, and prop sits flush on the ground or bridge deck.
 */
export function groundHeightAt(x: number, z: number): number {
  // Highway Bridge deck along z in [-11, 11], x in [-66, 66]
  if (Math.abs(z) <= 11 && Math.abs(x) <= 66) {
    const t = 1 - Math.abs(x) / 66;
    return Math.sin(t * Math.PI * 0.5) * 4.4;
  }
  // Railway bridge deck along z in [-107, -97], x in [-66, 66]
  if (z >= -107 && z <= -97 && Math.abs(x) <= 66) {
    return 3.2;
  }
  // River channel depression (outside bridges)
  if (Math.abs(x) < 48) {
    const bank = Math.max(0, (Math.abs(x) - 36) / 12);
    return -1.8 + bank * 1.8;
  }
  return 0;
}

export function isPointInWater(x: number, z: number): boolean {
  if (Math.abs(z) <= 11.2 && Math.abs(x) <= 66) return false; // On highway bridge
  if (z >= -107 && z <= -97 && Math.abs(x) <= 66) return false; // On rail bridge
  return Math.abs(x) < 44;
}

export function buildOpenWorld(scene: THREE.Scene, textures: WorldTextureSet, enableShadows: boolean): WorldRefs {
  const colliders: BuildingCollider[] = [];
  const zones: InteractiveZone[] = [];
  const interactiveDoors: Array<{ pivot: THREE.Group; x: number; z: number; open: boolean }> = [];

  // 1. Base Countryside Terrain + Riverbanks (with sunken riverbed)
  const westGround = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 720),
    new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92, metalness: 0.02 })
  );
  westGround.rotation.x = -Math.PI / 2;
  westGround.position.set(-275, 0, 0);
  westGround.receiveShadow = enableShadows;
  scene.add(westGround);

  const eastGround = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 720),
    new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92, metalness: 0.02 })
  );
  eastGround.rotation.x = -Math.PI / 2;
  eastGround.position.set(275, 0, 0);
  eastGround.receiveShadow = enableShadows;
  scene.add(eastGround);

  // Riverbed & Animated Water
  const riverBed = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 720),
    new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.95 })
  );
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.set(0, -2.1, 0);
  scene.add(riverBed);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#0369a1',
    roughness: 0.14,
    metalness: 0.35,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(94, 720), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.75, 0);
  scene.add(waterMesh);

  // River embankments
  const bankMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 });
  [-47, 47].forEach((bx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 720), bankMat);
    wall.position.set(bx, -0.8, 0);
    wall.receiveShadow = enableShadows;
    scene.add(wall);
  });

  // 2. Natural Perimeter Mountains (No artificial box walls)
  const mountainMat = new THREE.MeshStandardMaterial({ color: '#3f4a3c', roughness: 0.92, flatShading: true });
  const peakMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.88, flatShading: true });
  const mountainSpots: Array<[number, number, number, number]> = [
    [-350, -230, 58, 72],
    [-260, -260, 64, 88],
    [-160, -255, 52, 65],
    [160, -250, 55, 70],
    [265, -245, 70, 96],
    [355, -180, 62, 82],
    [-365, -40, 65, 92],
    [-360, 120, 58, 76],
    [365, 20, 68, 95],
    [350, 190, 56, 74],
    [-280, 260, 60, 78],
    [-140, 275, 54, 68],
    [150, 275, 58, 72],
    [285, 260, 62, 84],
  ];
  mountainSpots.forEach(([mx, mz, r, h]) => {
    const mGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
    base.position.y = h / 2 - 1;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, h * 0.36, 7), peakMat);
    cap.position.y = h * 0.82 - 1;
    mGroup.add(base, cap);
    mGroup.position.set(mx, 0, mz);
    scene.add(mGroup);
  });

  // 3. Road Network for Both Cities (Offset at y = 0.04 to prevent Z-fighting)
  const makeRoad = (x: number, z: number, len: number, width: number, horizontal: boolean) => {
    const mat = new THREE.MeshStandardMaterial({
      map: horizontal ? textures.roadHorizontal : textures.roadVertical,
      roughness: 0.78,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(horizontal ? len : width, horizontal ? width : len),
      mat
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.05, z);
    mesh.receiveShadow = enableShadows;
    scene.add(mesh);
  };

  // Suryapur Metro Roads (West)
  makeRoad(-168, 0, 224, 18, true);   // Main East-West Avenue
  makeRoad(-168, -68, 200, 14, true); // North Boulevard
  makeRoad(-168, 68, 200, 14, true);  // South Airport Avenue
  makeRoad(-95, 0, 152, 14, false);   // Riverfront Drive West
  makeRoad(-155, 0, 152, 14, false);  // Central Plaza Street
  makeRoad(-225, 0, 152, 14, false);  // West Industrial Road

  // Devgarh Harbour Roads (East)
  makeRoad(168, 0, 224, 18, true);    // Main East-West Avenue
  makeRoad(168, -68, 200, 14, true);  // Heritage Hill Road
  makeRoad(168, 68, 200, 14, true);   // Harbour Terminal Avenue
  makeRoad(95, 0, 152, 14, false);    // Riverfront Drive East
  makeRoad(155, 0, 152, 14, false);   // Devgarh Commercial Street
  makeRoad(225, 0, 152, 14, false);   // East Estate Road

  // 4. Grand Cable-Stayed Highway Bridge (x: -66 to +66, z: 0)
  const bridgeGroup = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.roadHorizontal,
    roughness: 0.72,
    metalness: 0.1,
  });
  const segments = 24;
  const span = 132;
  const segLen = span / segments;
  for (let i = 0; i < segments; i++) {
    const xCenter = -66 + segLen * (i + 0.5);
    const yCenter = groundHeightAt(xCenter, 0);
    const xNext = xCenter + segLen * 0.5;
    const xPrev = xCenter - segLen * 0.5;
    const slope = Math.atan2(groundHeightAt(xNext, 0) - groundHeightAt(xPrev, 0), segLen);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.25, 0.7, 18.6), deckMat);
    slab.position.set(xCenter, yCenter - 0.34, 0);
    slab.rotation.z = slope;
    slab.receiveShadow = enableShadows;
    bridgeGroup.add(slab);

    // Side safety barriers
    const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.4 });
    [-9.1, 9.1].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.2, 0.9, 0.45), railMat);
      rail.position.set(xCenter, yCenter + 0.45, rz);
      rail.rotation.z = slope;
      bridgeGroup.add(rail);
    });
  }

  // Bridge Suspension Towers & Cables
  const towerMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.3, roughness: 0.45 });
  const cableMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.25 });
  [-28, 28].forEach((tx) => {
    [-9.4, 9.4].forEach((tz) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.2, 24, 2.2), towerMat);
      pylon.position.set(tx, 10.5, tz);
      pylon.castShadow = enableShadows;
      bridgeGroup.add(pylon);
    });
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 21), towerMat);
    crossBeam.position.set(tx, 20.5, 0);
    bridgeGroup.add(crossBeam);

    // Support piers into river
    [-6, 6].forEach((pz) => {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.1, 8, 12), towerMat);
      pier.position.set(tx, -1, pz);
      bridgeGroup.add(pier);
    });

    // Diagonal stay cables
    [-18, -10, 10, 18].forEach((dx) => {
      [-9.2, 9.2].forEach((cz) => {
        const start = new THREE.Vector3(tx, 21, cz);
        const end = new THREE.Vector3(tx + dx, groundHeightAt(tx + dx, 0) + 0.5, cz);
        const dist = start.distanceTo(end);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, dist, 6), cableMat);
        cable.position.copy(start).add(end).multiplyScalar(0.5);
        cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
        bridgeGroup.add(cable);
      });
    });
  });
  scene.add(bridgeGroup);

  // 5. Railway System & Viaduct Bridge (z = -102)
  const railBed = new THREE.Mesh(
    new THREE.BoxGeometry(560, 0.35, 8.5),
    new THREE.MeshStandardMaterial({ map: textures.railTrack, roughness: 0.9 })
  );
  railBed.position.set(0, 0.16, -102);
  scene.add(railBed);

  // Elevated Rail Viaduct over River
  const railBridge = new THREE.Mesh(
    new THREE.BoxGeometry(132, 1.1, 9.5),
    new THREE.MeshStandardMaterial({ map: textures.railTrack, roughness: 0.85 })
  );
  railBridge.position.set(0, 2.7, -102);
  scene.add(railBridge);

  [-40, -15, 15, 40].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6, 6.5), towerMat);
    pier.position.set(px, -0.5, -102);
    scene.add(pier);
  });

  // Passenger Train
  const trainGroup = createPassengerTrainModel();
  trainGroup.position.set(-140, 0.35, -102);
  scene.add(trainGroup);

  // Railway Stations (Suryapur & Devgarh)
  const buildStation = (x: number, z: number, name: string, id: string) => {
    const st = new THREE.Group();
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.9, 9),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.75 })
    );
    platform.position.set(0, 0.45, 7);
    const hall = new THREE.Mesh(
      new THREE.BoxGeometry(24, 7.5, 8),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 })
    );
    hall.position.set(0, 3.75, 13.5);
    hall.castShadow = enableShadows;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.5, 12),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a', metalness: 0.4, roughness: 0.4 })
    );
    canopy.position.set(0, 6.8, 8);
    st.add(platform, hall, canopy);
    st.position.set(x, 0, z);
    scene.add(st);

    colliders.push({ minX: x - 12, maxX: x + 12, minZ: z + 9.5, maxZ: z + 17.5 });
    zones.push({
      id,
      type: 'railway',
      x,
      z: z + 5,
      radius: 7,
      label: name,
      sublabel: 'Buy Train Ticket & Travel Between Cities',
    });
  };
  buildStation(-155, -102, 'Suryapur Central Railway Station', 'rail-suryapur');
  buildStation(155, -102, 'Devgarh Junction Railway Station', 'rail-devgarh');

  // 6. Airports in Both Cities (Suryapur West & Devgarh East)
  const buildAirport = (x: number, z: number, cityLabel: string, id: string, planeFacingRight: boolean) => {
    const ap = new THREE.Group();
    // Runway tarmac
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 22),
      new THREE.MeshStandardMaterial({ map: textures.runway, roughness: 0.85 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(0, 0.06, 26);
    ap.add(runway);

    // Terminal Building
    const terminal = new THREE.Mesh(
      new THREE.BoxGeometry(38, 9, 14),
      new THREE.MeshStandardMaterial({ map: textures.skylineFacade, metalness: 0.35, roughness: 0.35 })
    );
    terminal.position.set(-14, 4.5, -12);
    terminal.castShadow = enableShadows;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(42, 0.8, 17),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.4, roughness: 0.3 })
    );
    roof.position.set(-14, 9.2, -12);
    ap.add(terminal, roof);

    // Control Tower
    const towerShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.8, 22, 12),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 })
    );
    towerShaft.position.set(16, 11, -12);
    const towerPod = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 3.2, 4.2, 12),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.7, roughness: 0.15 })
    );
    towerPod.position.set(16, 23, -12);
    ap.add(towerShaft, towerPod);

    // Luggage carts on apron
    [-6, -2].forEach((lx) => {
      const cart = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.3, 1.5),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 })
      );
      cart.position.set(lx, 0.65, 2);
      ap.add(cart);
    });

    ap.position.set(x, 0, z);
    scene.add(ap);

    const airliner = createAirlinerModel();
    airliner.position.set(x, 0, z + 26);
    airliner.rotation.y = planeFacingRight ? Math.PI / 2 : -Math.PI / 2;
    scene.add(airliner);

    colliders.push({ minX: x - 33, maxX: x + 5, minZ: z - 19, maxZ: z - 5 });
    zones.push({
      id,
      type: 'airport',
      x: x - 6,
      z: z - 1,
      radius: 7.5,
      label: cityLabel,
      sublabel: 'Book Virtual Flight Ticket & Board Airliner',
    });

    return airliner;
  };

  const suryapurAirliner = buildAirport(-205, 112, 'Suryapur International Airport', 'air-suryapur', true);
  const devgarhAirliner = buildAirport(205, 112, 'Devgarh Regional Airport', 'air-devgarh', false);

  // 7. City Buildings, Skyscrapers, Interactive Doors & Properties
  const skylineMat = new THREE.MeshStandardMaterial({
    map: textures.skylineFacade,
    emissiveMap: textures.skylineEmissive,
    emissive: new THREE.Color('#fef3c7'),
    emissiveIntensity: 0.0,
    roughness: 0.32,
    metalness: 0.45,
  });

  const warmMat = new THREE.MeshStandardMaterial({
    map: textures.warmFacade,
    roughness: 0.78,
    metalness: 0.05,
  });

  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    glass: boolean,
    withDoor = false,
    accentHex?: string
  ) => {
    const group = new THREE.Group();
    const mat = glass
      ? skylineMat
      : accentHex
        ? new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.65, metalness: 0.15 })
        : warmMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    group.add(body);

    // Rooftop parapet / AC unit detail
    const roofTrim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.4 })
    );
    roofTrim.position.y = h + 0.35;
    group.add(roofTrim);

    // Interactive front door on +Z face
    if (withDoor) {
      const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3.4, 0.3),
        new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.6, roughness: 0.3 })
      );
      doorFrame.position.set(0, 1.7, d / 2 + 0.1);
      group.add(doorFrame);

      const doorPivot = new THREE.Group();
      doorPivot.position.set(-1.1, 1.6, d / 2 + 0.16);
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 3.1, 0.14),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.45, metalness: 0.3 })
      );
      leaf.position.x = 1.1;
      doorPivot.add(leaf);
      group.add(doorPivot);
      interactiveDoors.push({ pivot: doorPivot, x, z: z + d / 2 + 1.5, open: false });
    }

    group.position.set(x, 0, z);
    scene.add(group);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  };

  // Suryapur Metro Skyline & City Blocks
  const suryapurTowers: Array<[number, number, number, number, number, boolean, boolean]> = [
    [-125, -34, 18, 42, 18, true, true],
    [-125, 34, 18, 36, 18, true, true],
    [-188, -32, 20, 32, 18, true, false],
    [-190, 42, 24, 14, 20, true, true], // Apex Luxury Auto Showroom
    [-135, 38, 22, 48, 20, true, true], // Tyagi Corporate Tower
    [-170, -48, 18, 28, 16, false, true], // Skyline Residency Apartment
    [-220, -10, 18, 10, 16, false, true], // Metro Garage
    [-245, -42, 16, 22, 16, false, false],
    [-245, 36, 16, 26, 16, true, false],
    [-108, -82, 16, 18, 14, false, false],
    [-205, -85, 24, 13, 18, false, true], // Suryapur Heritage Mansion (Sooryavansham Ch.1)
  ];
  suryapurTowers.forEach(([x, z, w, h, d, glass, door]) => addBuilding(x, z, w, h, d, glass, door));

  // Suryapur Central Park (x: -145, z: -12) — fountain & benches
  const parkPad = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 16, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
  );
  parkPad.position.set(-145, 0.12, -20);
  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(6, 6, 0.6, 20),
    new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.15, metalness: 0.3 })
  );
  fountainWater.position.set(-145, 0.45, -20);
  scene.add(parkPad, fountainWater);

  // Devgarh Harbour & Hills Buildings
  const devgarhBuildings: Array<[number, number, number, number, number, boolean, boolean, string?]> = [
    [118, -52, 18, 11, 16, false, true, '#e7e5e4'], // Riverside Terrace House
    [165, 35, 22, 18, 18, true, true],               // Harbour Trade & Café Plaza
    [135, 42, 18, 12, 16, false, true, '#b45309'],   // Adventure Equipment Shop
    [215, -62, 28, 13, 22, false, true, '#fef3c7'],  // Sooryavansham Hilltop Villa
    [122, 34, 18, 30, 18, true, false],
    [192, -32, 20, 26, 18, true, false],
    [245, 36, 18, 22, 16, false, false],
    [245, -36, 18, 16, 16, false, false],
    [110, -86, 16, 14, 14, false, false],
  ];
  devgarhBuildings.forEach(([x, z, w, h, d, glass, door, col]) =>
    addBuilding(x, z, w, h, d, glass, door, col)
  );

  // 8. Interactive Zones for Properties, Shops, and Missions
  PROPERTY_CATALOG.forEach((prop) => {
    zones.push({
      id: prop.id,
      type: 'property',
      x: prop.x,
      z: prop.z + 13,
      radius: 5.5,
      label: prop.name,
      sublabel: `$${prop.price.toLocaleString()} · Manage / Buy Property`,
    });
  });

  // Luxury Car Dealership entrance
  zones.push({
    id: 'dealership-apex',
    type: 'dealership',
    x: -190,
    z: 56,
    radius: 6,
    label: 'Apex Luxury Auto Dealership',
    sublabel: 'BMW M5 · Mercedes-Benz · Audi · Superbikes',
  });

  // Adventure Equipment Shop entrance
  zones.push({
    id: 'shop-equipment',
    type: 'equipment',
    x: 135,
    z: 55,
    radius: 6,
    label: 'Adventure Equipment Outfitter',
    sublabel: 'Backpacks · Pro Cameras · Night Torches · Apparel',
  });

  // Collectible Cash Crates scattered across both cities & countryside
  const cratePositions: Array<[number, number, string]> = [
    [-145, -20, 'Park Grant Crate (+$5,000)'],
    [-75, 22, 'Riverfront Supply Crate (+$5,000)'],
    [0, 3, 'Bridge Summit Bonus (+$8,000)'],
    [82, -22, 'Harbour Explorer Crate (+$5,000)'],
    [195, 22, 'Devgarh Trade Crate (+$5,000)'],
  ];
  const crateMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#d97706',
    emissiveIntensity: 0.4,
    metalness: 0.5,
    roughness: 0.3,
  });
  cratePositions.forEach(([cx, cz, label], idx) => {
    const cy = groundHeightAt(cx, cz);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), crateMat);
    crate.position.set(cx, cy + 0.6, cz);
    crate.name = `crate-${idx}`;
    scene.add(crate);
    zones.push({
      id: `crate-${idx}`,
      type: 'crate',
      x: cx,
      z: cz,
      radius: 3.2,
      label,
      sublabel: 'Collect Bonus Cash',
      ringMesh: crate,
      collected: false,
    });
  });

  // Glowing ground ring markers for interactive zones
  const beaconGroup = new THREE.Group();
  zones.forEach((zItem) => {
    if (zItem.type === 'crate') return;
    const color =
      zItem.type === 'dealership'
        ? '#3b82f6'
        : zItem.type === 'equipment'
          ? '#10b981'
          : zItem.type === 'airport'
            ? '#06b6d4'
            : zItem.type === 'railway'
              ? '#f43f5e'
              : '#f59e0b';
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.3, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(zItem.x, groundHeightAt(zItem.x, zItem.z) + 0.08, zItem.z);
    beaconGroup.add(ring);
    zItem.ringMesh = ring;
  });
  scene.add(beaconGroup);

  // 9. Instanced Trees & Foliage (High performance for low-end mobile devices)
  const treeSpots: Array<[number, number]> = [];
  for (let i = 0; i < 65; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (62 + ((i * 37) % 210));
    const tz = -180 + ((i * 53) % 360);
    if (Math.abs(tz) < 16 || Math.abs(tz + 102) < 12 || tz > 85) continue;
    // Avoid overlapping buildings
    const blocked = colliders.some(
      (c) => tx > c.minX - 4 && tx < c.maxX + 4 && tz > c.minZ - 4 && tz < c.maxZ + 4
    );
    if (!blocked) treeSpots.push([tx, tz]);
  }
  // Park trees
  [
    [-156, -18],
    [-134, -18],
    [-156, -28],
    [-134, -28],
    [182, -55],
    [235, -55],
  ].forEach(([x, z]) => treeSpots.push([x, z]));

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.45, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 }),
    treeSpots.length
  );
  const crownInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.3, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 }),
    treeSpots.length
  );
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treeSpots.forEach(([tx, tz], i) => {
    const s = 0.85 + ((i * 19) % 30) / 100;
    dummy.position.set(tx, 1.6 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.6 * s, tz);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.34 + ((i % 5) - 2) * 0.015, 0.55, 0.25 + (i % 4) * 0.03);
    crownInst.setColorAt(i, tint);
  });
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  scene.add(trunkInst, crownInst);

  // 10. Instanced Streetlights along Both Cities & Highway Bridge
  const lampPositions: Array<[number, number]> = [];
  for (let x = -240; x <= 240; x += 28) {
    if (Math.abs(x) < 60 && Math.abs(x) % 28 !== 0) continue;
    lampPositions.push([x, -9.8]);
    lampPositions.push([x, 9.8]);
  }
  const poleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.16, 6.2, 6),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.35 }),
    lampPositions.length
  );
  const streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fde047',
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });
  const bulbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.65, 0.22, 0.45),
    streetLampBulbMat,
    lampPositions.length
  );
  lampPositions.forEach(([lx, lz], i) => {
    const baseY = groundHeightAt(lx, lz);
    dummy.position.set(lx, baseY + 3.1, lz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, baseY + 6.1, lz + (lz > 0 ? -0.4 : 0.4));
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  scene.add(poleInst, bulbInst);

  return {
    colliders,
    zones,
    waterMesh,
    skylineMat,
    streetLampBulbMat,
    trainGroup,
    suryapurAirliner,
    devgarhAirliner,
    beaconGroup,
    interactiveDoors,
  };
}
