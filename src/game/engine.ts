import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  CharacterCustomization,
  GameSettings,
  MISSION_CATALOG,
  OwnedVehicle,
  VEHICLE_CATALOG,
  VehicleSpec,
  WorldHudTelemetry,
} from '../types/game';
import { gameAudio } from './audio';
import {
  applyCharacterAppearance,
  CharacterRig,
  createCharacterRig,
  createVehicleRig,
  setVehiclePaintColor,
  updateCharacterAnimation,
  VehicleRig,
} from './models';
import { createWorldTextures, WorldTextureSet } from './textures';
import { buildOpenWorld, groundHeightAt, InteractiveZone, isPointInWater, WorldRefs } from './world';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();

interface SpawnedVehicle {
  id: string;
  spec: VehicleSpec;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  headlightsOn: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  doorOpenTimer: number;
}

interface TrafficCar {
  rig: VehicleRig;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  minX: number;
  maxX: number;
}

interface NpcWalker {
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  axis: 'x' | 'z';
  min: number;
  max: number;
  dir: 1 | -1;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: WorldHudTelemetry) => void;
  onZoneInteract: (zoneId: string, zoneType: string) => void;
  onCollectCrate: (crateId: string, amount: number) => void;
  onMissionStageReached: (missionId: string, stageIndex: number) => void;
  onDistanceTravelled: (kmDelta: number) => void;
  onTogglePause: () => void;
}

export class OpenWorldEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;

  private textures!: WorldTextureSet;
  private world!: WorldRefs;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private ambientLight!: THREE.AmbientLight;
  private fog!: THREE.FogExp2;

  private playerRig!: CharacterRig;
  private playerX = -158;
  private playerY = 0;
  private playerZ = 18;
  private playerYaw = Math.PI * 0.5;
  private playerVelY = 0;
  private isGrounded = true;

  private vehicles: SpawnedVehicle[] = [];
  private activePlayerVehicle: SpawnedVehicle | null = null;
  private trafficCars: TrafficCar[] = [];
  private npcs: NpcWalker[] = [];

  private missionBeacon!: THREE.Group;
  private rainPoints!: THREE.Points;

  // Camera state
  private camYaw = Math.PI * 0.5;
  private camPitch = 0.28;
  private camPos = new THREE.Vector3(-170, 8, 18);
  private camLook = new THREE.Vector3(-158, 2, 18);
  private cameraMode: CameraMode = 'chase';

  // Input state
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyY = 0;
  private touchSprint = false;
  private touchJumpQueued = false;
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Timing & world state
  private paused = false;
  private disposed = false;
  private frameId = 0;
  private lastTimestamp = performance.now();
  private timeNormalized = 0.4; // starts bright morning
  private blinkTimer = 0;
  private blinkPhase = false;
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private distanceAccumMeters = 0;

  private settings: GameSettings;
  private activeMissionId: string | null = null;
  private activeMissionStage = 0;

  // Cinematics
  private cinematic: {
    active: boolean;
    kind: 'flight' | 'train' | 'sooryavansham' | null;
    title: string;
    subtitle: string;
    elapsed: number;
    duration: number;
    fromX: number;
    toX: number;
    onComplete?: () => void;
  } = {
    active: false,
    kind: null,
    title: '',
    subtitle: '',
    elapsed: 0,
    duration: 1,
    fromX: 0,
    toX: 0,
  };

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    customization: CharacterCustomization,
    equipped: { backpack: boolean; camera: boolean; torch: boolean; jacket: boolean },
    ownedVehicles: OwnedVehicle[],
    activeVehicleSpecId: string,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.initRenderer();
    this.initScene(customization, equipped, ownedVehicles, activeVehicleSpecId);
    this.bindEvents();

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private initRenderer(): void {
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyGraphicsQuality(this.settings.graphicsQuality);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }

  private initScene(
    customization: CharacterCustomization,
    equipped: { backpack: boolean; camera: boolean; torch: boolean; jacket: boolean },
    ownedVehicles: OwnedVehicle[],
    activeVehicleSpecId: string
  ): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7ec8e3');
    this.fog = new THREE.FogExp2('#7ec8e3', 0.0022);
    this.scene.fog = this.fog;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 750);
    this.camera.position.copy(this.camPos);

    // Mandatory studio environment map for PBR cars & glass towers
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#3f6212', 0.68);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight('#ffffff', 0.25);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight('#fffbeb', 1.45);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.sunLight.shadow.mapSize.width = this.settings.graphicsQuality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.height = this.settings.graphicsQuality === 'high' ? 2048 : 1024;
    const d = 120;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createWorldTextures(maxAniso);

    const shadowsOn = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.world = buildOpenWorld(this.scene, this.textures, shadowsOn);

    // Player character
    this.playerRig = createCharacterRig(customization, equipped, this.textures.contactShadow);
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerRig.root);

    // Spawn player's primary owned vehicles & showcase fleet across the two cities
    this.syncOwnedVehicles(ownedVehicles, activeVehicleSpecId);

    // Spawn AI Traffic cars along the Grand Avenue & Highway Bridge
    const trafficSpecs = [VEHICLE_CATALOG[0], VEHICLE_CATALOG[2], VEHICLE_CATALOG[4], VEHICLE_CATALOG[3]];
    const trafficColors = ['#1e293b', '#f1f5f9', '#64748b', '#1d4ed8', '#dc2626', '#065f46'];
    for (let i = 0; i < 6; i++) {
      const spec = trafficSpecs[i % trafficSpecs.length];
      const rig = createVehicleRig(spec, trafficColors[i], this.textures.contactShadow, false);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const startX = -180 + i * 68;
      const laneZ = dir === 1 ? 4.4 : -4.4;
      rig.root.position.set(startX, groundHeightAt(startX, laneZ), laneZ);
      rig.root.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(rig.root);
      this.trafficCars.push({
        rig,
        x: startX,
        z: laneZ,
        dir,
        speed: 14 + (i % 3) * 3,
        minX: -245,
        maxX: 245,
      });
    }

    // Spawn Walking NPCs in both cities
    const npcConfigs: Array<{ x: number; z: number; axis: 'x' | 'z'; min: number; max: number }> = [
      { x: -160, z: -12, axis: 'x', min: -210, max: -95 },
      { x: -110, z: 12, axis: 'x', min: -200, max: -85 },
      { x: -148, z: -30, axis: 'z', min: -60, max: 45 },
      { x: -195, z: 20, axis: 'z', min: -40, max: 60 },
      { x: 125, z: -12, axis: 'x', min: 85, max: 210 },
      { x: 175, z: 12, axis: 'x', min: 95, max: 225 },
      { x: 148, z: 15, axis: 'z', min: -55, max: 55 },
      { x: 200, z: -20, axis: 'z', min: -60, max: 40 },
    ];
    const jacketColors = ['#334155', '#0f766e', '#991b1b', '#1e40af', '#78350f', '#4338ca'];
    npcConfigs.forEach((cfg, i) => {
      const rig = createCharacterRig(
        {
          name: `Citizen ${i + 1}`,
          skinTone: i % 2 === 0 ? '#d49b72' : '#8d5524',
          jacketColor: jacketColors[i % jacketColors.length],
          pantsColor: '#1e293b',
          hairColor: '#18181b',
          hatStyle: i % 4 === 0 ? 'cap' : 'none',
        },
        { backpack: i % 3 === 0, camera: false, torch: false, jacket: true },
        this.textures.contactShadow
      );
      rig.root.position.set(cfg.x, 0, cfg.z);
      this.scene.add(rig.root);
      this.npcs.push({
        rig,
        x: cfg.x,
        z: cfg.z,
        yaw: 0,
        speed: 2.3 + (i % 3) * 0.4,
        axis: cfg.axis,
        min: cfg.min,
        max: cfg.max,
        dir: i % 2 === 0 ? 1 : -1,
      });
    });

    // Mission Objective Beacon Pillar
    this.missionBeacon = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 48, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 24;
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 3.0, 28),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.14;
    this.missionBeacon.add(beam, baseRing);
    this.missionBeacon.visible = false;
    this.scene.add(this.missionBeacon);

    // Rain particle system
    const rainCount = 450;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 90;
      rainPos[i * 3 + 1] = Math.random() * 40;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: '#bae6fd', size: 0.28, transparent: true, opacity: 0.65 })
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public syncOwnedVehicles(owned: OwnedVehicle[], activeSpecId: string): void {
    // Ensure at least the player's owned vehicles + key city vehicles are spawned cleanly
    const desiredSpots: Array<{ specId: string; x: number; z: number; yaw: number; color?: string }> = [
      { specId: activeSpecId, x: -165, z: 6, yaw: Math.PI / 2 },
      { specId: 'superbike-v4', x: -152, z: 12, yaw: Math.PI * 0.3 },
      { specId: 'merc-g63', x: -182, z: 50, yaw: 0 },
      { specId: 'audi-r8', x: 145, z: 6, yaw: -Math.PI / 2 },
      { specId: 'merc-s580', x: 195, z: -48, yaw: Math.PI },
      { specId: 'sooryavansham-royal', x: -195, z: -72, yaw: Math.PI / 2 },
    ];

    // If vehicle list is empty, spawn them all; otherwise update colors
    if (this.vehicles.length === 0) {
      desiredSpots.forEach((spot, idx) => {
        const spec = VEHICLE_CATALOG.find((v) => v.id === spot.specId) ?? VEHICLE_CATALOG[0];
        const ownedEntry = owned.find((o) => o.specId === spec.id);
        const color = ownedEntry?.color ?? spot.color ?? spec.defaultColor;
        const rig = createVehicleRig(spec, color, this.textures.contactShadow, !this.isSoftwareGl);
        const y = groundHeightAt(spot.x, spot.z);
        rig.root.position.set(spot.x, y, spot.z);
        rig.root.rotation.y = spot.yaw;
        this.scene.add(rig.root);
        this.vehicles.push({
          id: `veh-${idx}-${spec.id}`,
          spec,
          rig,
          x: spot.x,
          y,
          z: spot.z,
          yaw: spot.yaw,
          speed: 0,
          steerAngle: 0,
          headlightsOn: false,
          leftIndicator: false,
          rightIndicator: false,
          doorOpenTimer: 0,
        });
      });
    } else {
      // Update paint colors for owned vehicles
      this.vehicles.forEach((v) => {
        const ownedEntry = owned.find((o) => o.specId === v.spec.id);
        if (ownedEntry) {
          setVehiclePaintColor(v.rig, ownedEntry.color);
        }
      });
    }
  }

  public spawnOrSummonVehicle(specId: string, colorHex: string): void {
    const spec = VEHICLE_CATALOG.find((v) => v.id === specId);
    if (!spec) return;

    // If player is currently inside a vehicle, exit first
    if (this.activePlayerVehicle) {
      this.exitVehicle();
    }

    let existing = this.vehicles.find((v) => v.spec.id === specId);
    const spawnX = this.playerX + Math.cos(this.playerYaw) * 4.5;
    const spawnZ = this.playerZ + Math.sin(this.playerYaw) * 4.5;
    const safeX = isPointInWater(spawnX, spawnZ) ? this.playerX : spawnX;
    const safeZ = isPointInWater(spawnX, spawnZ) ? this.playerZ + 4 : spawnZ;
    const safeY = groundHeightAt(safeX, safeZ);

    if (!existing) {
      const rig = createVehicleRig(spec, colorHex, this.textures.contactShadow, !this.isSoftwareGl);
      this.scene.add(rig.root);
      existing = {
        id: `veh-custom-${spec.id}`,
        spec,
        rig,
        x: safeX,
        y: safeY,
        z: safeZ,
        yaw: this.playerYaw,
        speed: 0,
        steerAngle: 0,
        headlightsOn: false,
        leftIndicator: false,
        rightIndicator: false,
        doorOpenTimer: 0.7,
      };
      this.vehicles.push(existing);
    } else {
      setVehiclePaintColor(existing.rig, colorHex);
      existing.x = safeX;
      existing.y = safeY;
      existing.z = safeZ;
      existing.yaw = this.playerYaw;
      existing.speed = 0;
      existing.doorOpenTimer = 0.7;
    }

    existing.rig.root.position.set(existing.x, existing.y, existing.z);
    existing.rig.root.rotation.y = existing.yaw;
  }

  public updatePlayerAppearance(
    customization: CharacterCustomization,
    equipped: { backpack: boolean; camera: boolean; torch: boolean; jacket: boolean }
  ): void {
    applyCharacterAppearance(this.playerRig, customization, equipped);
  }

  public updateSettings(newSettings: GameSettings): void {
    const qualityChanged = newSettings.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = { ...newSettings };
    if (qualityChanged) {
      this.applyGraphicsQuality(newSettings.graphicsQuality);
    }
    gameAudio.setVolumes(newSettings.masterVolume, newSettings.musicVolume, newSettings.sfxVolume);
  }

  private applyGraphicsQuality(quality: GameSettings['graphicsQuality']): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxDpr = window.devicePixelRatio || 1;
    const ratio = quality === 'low' ? 1 : quality === 'medium' ? Math.min(maxDpr, 1.5) : Math.min(maxDpr, 2);
    this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = quality !== 'low';
    }
  }

  public setMissionTarget(missionId: string | null, stageIdx: number): void {
    this.activeMissionId = missionId;
    this.activeMissionStage = stageIdx;
    if (!missionId) {
      this.missionBeacon.visible = false;
      return;
    }
    const mission = MISSION_CATALOG.find((m) => m.id === missionId);
    const stage = mission?.stages[stageIdx];
    if (!stage) {
      this.missionBeacon.visible = false;
      return;
    }
    this.missionBeacon.position.set(stage.targetX, groundHeightAt(stage.targetX, stage.targetZ), stage.targetZ);
    this.missionBeacon.visible = true;
  }

  public setTimePreset(normalized: number): void {
    this.timeNormalized = normalized;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      gameAudio.stopEngine();
      gameAudio.playHorn(false);
    } else if (this.activePlayerVehicle) {
      gameAudio.startEngine(this.activePlayerVehicle.spec.type === 'bike');
    }
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public triggerJump(): void {
    this.touchJumpQueued = true;
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'far', 'hood'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  public toggleHeadlights(): void {
    if (!this.activePlayerVehicle) return;
    this.activePlayerVehicle.headlightsOn = !this.activePlayerVehicle.headlightsOn;
    gameAudio.playClick();
  }

  public toggleLeftIndicator(): void {
    if (!this.activePlayerVehicle) return;
    this.activePlayerVehicle.leftIndicator = !this.activePlayerVehicle.leftIndicator;
    if (this.activePlayerVehicle.leftIndicator) this.activePlayerVehicle.rightIndicator = false;
    gameAudio.playClick();
  }

  public toggleRightIndicator(): void {
    if (!this.activePlayerVehicle) return;
    this.activePlayerVehicle.rightIndicator = !this.activePlayerVehicle.rightIndicator;
    if (this.activePlayerVehicle.rightIndicator) this.activePlayerVehicle.leftIndicator = false;
    gameAudio.playClick();
  }

  public setHorn(active: boolean): void {
    if (!this.activePlayerVehicle) {
      gameAudio.playHorn(false);
      return;
    }
    gameAudio.playHorn(active);
  }

  public interact(): void {
    if (this.cinematic.active) return;

    // 1. If in vehicle, exit vehicle
    if (this.activePlayerVehicle) {
      this.exitVehicle();
      return;
    }

    // 2. Check nearby interactive zones first (properties, shops, airport, railway, crates)
    const nearbyZone = this.findNearestZone();
    if (nearbyZone) {
      if (nearbyZone.type === 'crate' && !nearbyZone.collected) {
        nearbyZone.collected = true;
        if (nearbyZone.ringMesh) nearbyZone.ringMesh.visible = false;
        gameAudio.playRewardChime();
        this.callbacks.onCollectCrate(nearbyZone.id, nearbyZone.id === 'crate-2' ? 8000 : 5000);
        return;
      }
      this.callbacks.onZoneInteract(nearbyZone.id, nearbyZone.type);
      return;
    }

    // 3. Check nearby interactive building door
    for (const door of this.world.interactiveDoors) {
      const dist = Math.hypot(door.x - this.playerX, door.z - this.playerZ);
      if (dist < 4.5) {
        door.open = !door.open;
        gameAudio.playDoorLatch();
        return;
      }
    }

    // 4. Check nearby vehicle to enter
    const nearestVeh = this.findNearestVehicle(6.5);
    if (nearestVeh) {
      this.enterVehicle(nearestVeh);
    }
  }

  private enterVehicle(veh: SpawnedVehicle): void {
    this.activePlayerVehicle = veh;
    veh.doorOpenTimer = 0.8;
    this.playerRig.root.visible = false;
    gameAudio.playDoorLatch();
    gameAudio.startEngine(veh.spec.type === 'bike');
  }

  private exitVehicle(): void {
    const veh = this.activePlayerVehicle;
    if (!veh) return;
    veh.doorOpenTimer = 0.8;
    veh.speed = 0;
    gameAudio.playHorn(false);
    gameAudio.stopEngine();
    gameAudio.playDoorLatch();

    // Place player safely to the left side of the vehicle
    const exitX = veh.x - Math.cos(veh.yaw) * 2.4;
    const exitZ = veh.z + Math.sin(veh.yaw) * 2.4;
    this.playerX = exitX;
    this.playerZ = exitZ;
    this.playerY = groundHeightAt(exitX, exitZ);
    this.playerYaw = veh.yaw;
    this.playerRig.root.visible = true;
    this.activePlayerVehicle = null;
  }

  public startFlightCinematic(fromCity: 'suryapur' | 'devgarh', onArrival: () => void): void {
    if (this.activePlayerVehicle) this.exitVehicle();
    const toEast = fromCity === 'suryapur';
    gameAudio.playJetTakeoff();
    this.cinematic = {
      active: true,
      kind: 'flight',
      title: toEast ? 'Flight to Devgarh Regional Airport' : 'Flight to Suryapur International Airport',
      subtitle: 'Cleared for Takeoff — Cruising over Grand Highway Bridge',
      elapsed: 0,
      duration: 7.5,
      fromX: toEast ? -205 : 205,
      toX: toEast ? 205 : -205,
      onComplete: () => {
        const destX = toEast ? 195 : -195;
        const destZ = 108;
        this.playerX = destX;
        this.playerZ = destZ;
        this.playerY = groundHeightAt(destX, destZ);
        this.world.suryapurAirliner.position.set(-205, 0, 138);
        this.world.suryapurAirliner.rotation.set(0, Math.PI / 2, 0);
        this.world.devgarhAirliner.position.set(205, 0, 138);
        this.world.devgarhAirliner.rotation.set(0, -Math.PI / 2, 0);
        onArrival();
      },
    };
  }

  public startTrainCinematic(fromCity: 'suryapur' | 'devgarh', onArrival: () => void): void {
    if (this.activePlayerVehicle) this.exitVehicle();
    const toEast = fromCity === 'suryapur';
    gameAudio.playTrainWhistle();
    this.cinematic = {
      active: true,
      kind: 'train',
      title: toEast ? 'Express Train to Devgarh Junction' : 'Express Train to Suryapur Central',
      subtitle: 'Crossing the Grand River Railway Viaduct',
      elapsed: 0,
      duration: 6.2,
      fromX: toEast ? -155 : 155,
      toX: toEast ? 155 : -155,
      onComplete: () => {
        const destX = toEast ? 155 : -155;
        const destZ = -94;
        this.playerX = destX;
        this.playerZ = destZ;
        this.playerY = groundHeightAt(destX, destZ);
        onArrival();
      },
    };
  }

  public startSooryavanshamIntro(): void {
    gameAudio.startMusic('sooryavansham');
    this.cinematic = {
      active: true,
      kind: 'sooryavansham',
      title: 'SOORYAVANSHAM',
      subtitle: 'Legacy of Suryapur & Devgarh — Collect the Royal Charter at Suryapur Heritage Mansion',
      elapsed: 0,
      duration: 4.5,
      fromX: this.playerX,
      toX: -205,
    };
  }

  private findNearestVehicle(maxDist: number): SpawnedVehicle | null {
    let best: SpawnedVehicle | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private findNearestZone(): InteractiveZone | null {
    const refX = this.activePlayerVehicle ? this.activePlayerVehicle.x : this.playerX;
    const refZ = this.activePlayerVehicle ? this.activePlayerVehicle.z : this.playerZ;
    let best: InteractiveZone | null = null;
    let bestDist = Infinity;
    for (const zItem of this.world.zones) {
      if (zItem.collected) continue;
      const d = Math.hypot(zItem.x - refX, zItem.z - refZ);
      if (d <= zItem.radius && d < bestDist) {
        bestDist = d;
        best = zItem;
      }
    }
    return best;
  }

  private resolveBuildingAndWaterCollision(x: number, z: number, prevX: number, prevZ: number, radius: number): [number, number] {
    let nx = THREE.MathUtils.clamp(x, -295, 295);
    let nz = THREE.MathUtils.clamp(z, -210, 210);

    if (isPointInWater(nx, nz)) {
      return [prevX, prevZ];
    }

    for (const c of this.world.colliders) {
      if (nx > c.minX - radius && nx < c.maxX + radius && nz > c.minZ - radius && nz < c.maxZ + radius) {
        // Push out along shallower penetration axis
        const dxLeft = Math.abs(nx - (c.minX - radius));
        const dxRight = Math.abs(c.maxX + radius - nx);
        const dzTop = Math.abs(nz - (c.minZ - radius));
        const dzBottom = Math.abs(c.maxZ + radius - nz);
        const minPen = Math.min(dxLeft, dxRight, dzTop, dzBottom);
        if (minPen === dxLeft) nx = c.minX - radius;
        else if (minPen === dxRight) nx = c.maxX + radius;
        else if (minPen === dzTop) nz = c.minZ - radius;
        else nz = c.maxZ + radius;
      }
    }
    return [nx, nz];
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      if (document.activeElement?.tagName !== 'INPUT') e.preventDefault();
    }
    this.keys[e.code] = true;

    if (e.code === 'KeyE' || e.code === 'KeyF') this.interact();
    if (e.code === 'KeyL') this.toggleHeadlights();
    if (e.code === 'KeyQ') this.toggleLeftIndicator();
    if (e.code === 'KeyZ') this.toggleRightIndicator();
    if (e.code === 'KeyH') this.setHorn(true);
    if (e.code === 'KeyC') this.cycleCameraMode();
    if (e.code === 'Escape' || e.code === 'KeyP') this.callbacks.onTogglePause();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'KeyH') this.setHorn(false);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.target !== this.renderer.domElement) return;
    this.pointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragging || this.paused) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = 0.0055 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.08, 1.05);
  };

  private onPointerUp = (): void => {
    this.pointerDragging = false;
  };

  public rotateCameraByDelta(dx: number, dy: number): void {
    const sens = 0.006 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.08, 1.05);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (!this.paused) {
      this.updateDayNightAndWeather(dt);
      this.updateAmbientWorld(dt);

      if (this.cinematic.active) {
        this.updateCinematic(dt);
      } else if (this.activePlayerVehicle) {
        this.updateVehicleDrive(dt);
      } else {
        this.updatePlayerWalk(dt);
      }

      this.updateDoorsAndVehiclesVisuals(dt);
      this.checkMissionProgress();
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDayNightAndWeather(dt: number): void {
    if (this.settings.weather === 'sunset') {
      this.timeNormalized = 0.74;
    } else if (this.settings.dayNightSpeed > 0) {
      this.timeNormalized = (this.timeNormalized + dt * 0.0055 * this.settings.dayNightSpeed) % 1;
    }

    // Sun angle: 0.25 = sunrise, 0.5 = noon, 0.75 = sunset, 0/1 = midnight
    const sunAngle = (this.timeNormalized - 0.25) * Math.PI * 2;
    const sunHeight = Math.sin(sunAngle);
    const daylight = THREE.MathUtils.clamp((sunHeight + 0.15) / 1.15, 0, 1);
    const dusk = THREE.MathUtils.clamp(1 - Math.abs(sunHeight) * 3.5, 0, 1);

    const daySky = new THREE.Color('#7ec8e3');
    const sunsetSky = new THREE.Color('#ea7b49');
    const nightSky = new THREE.Color('#091124');
    const fogSky = new THREE.Color('#94a3b8');

    const skyColor = nightSky.clone().lerp(daySky, daylight).lerp(sunsetSky, dusk * 0.72);
    if (this.settings.weather === 'fog') skyColor.lerp(fogSky, 0.65);
    if (this.settings.weather === 'rain') skyColor.lerp(new THREE.Color('#334155'), 0.55);

    (this.scene.background as THREE.Color).copy(skyColor);
    this.fog.color.copy(skyColor);
    this.fog.density =
      this.settings.weather === 'fog' ? 0.0095 : this.settings.weather === 'rain' ? 0.0042 : 0.0018;

    const focusX = this.activePlayerVehicle ? this.activePlayerVehicle.x : this.playerX;
    const focusZ = this.activePlayerVehicle ? this.activePlayerVehicle.z : this.playerZ;
    this.sunLight.position.set(
      focusX + Math.cos(sunAngle) * 140,
      Math.max(25, sunHeight * 180),
      focusZ + 70
    );
    this.sunLight.target.position.set(focusX, 0, focusZ);

    this.sunLight.intensity = 0.2 + daylight * 1.45;
    this.sunLight.color.set('#fffbeb').lerp(new THREE.Color('#fb923c'), dusk * 0.6);
    this.hemiLight.intensity = 0.24 + daylight * 0.52;
    this.ambientLight.intensity = 0.14 + daylight * 0.2;

    const isNight = daylight < 0.28;
    const emissiveStrength = isNight ? 1.0 : dusk * 0.45;
    this.world.skylineMat.emissiveIntensity = emissiveStrength * 0.85;
    this.world.streetLampBulbMat.emissiveIntensity = isNight ? 1.8 : 0;

    // Rain particles follow camera
    this.rainPoints.visible = this.settings.weather === 'rain';
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(focusX, 0, focusZ);
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 36;
        if (arr[i] < 0) arr[i] = 38;
      }
      posAttr.needsUpdate = true;
    }

    // Auto night headlights for traffic
    this.trafficCars.forEach((tc) => {
      tc.rig.headlightMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 2.2 : 0.25;
      });
    });
  }

  private updateAmbientWorld(dt: number): void {
    // Rotate collectible crates gently
    this.world.zones.forEach((z) => {
      if (z.type === 'crate' && z.ringMesh && !z.collected) {
        z.ringMesh.rotation.y += dt * 1.6;
      }
    });

    // AI Traffic Cars along main corridor
    for (const tc of this.trafficCars) {
      tc.x += tc.dir * tc.speed * dt;
      if (tc.x > tc.maxX) tc.x = tc.minX;
      if (tc.x < tc.minX) tc.x = tc.maxX;
      const y = groundHeightAt(tc.x, tc.z);
      tc.rig.root.position.set(tc.x, y, tc.z);
      tc.rig.wheels.forEach((w) => {
        w.rotation.x += tc.speed * dt * 1.8;
      });
    }

    // Walking NPCs
    for (const npc of this.npcs) {
      if (npc.axis === 'x') {
        npc.x += npc.dir * npc.speed * dt;
        if (npc.x > npc.max || npc.x < npc.min) npc.dir = npc.dir === 1 ? -1 : 1;
        npc.yaw = npc.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        npc.z += npc.dir * npc.speed * dt;
        if (npc.z > npc.max || npc.z < npc.min) npc.dir = npc.dir === 1 ? -1 : 1;
        npc.yaw = npc.dir === 1 ? 0 : Math.PI;
      }
      npc.rig.root.position.set(npc.x, groundHeightAt(npc.x, npc.z), npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      updateCharacterAnimation(npc.rig, npc.speed, false, true, dt);
    }

    // Autonomous Passenger Train when not in train cinematic
    if (!(this.cinematic.active && this.cinematic.kind === 'train')) {
      const tx = this.world.trainGroup.position.x + dt * 24;
      const wrappedX = tx > 260 ? -260 : tx;
      this.world.trainGroup.position.set(wrappedX, groundHeightAt(wrappedX, -102) + 0.15, -102);
      this.world.trainGroup.rotation.y = 0;
    }
  }

  private updateCinematic(dt: number): void {
    this.cinematic.elapsed += dt;
    const t = Math.min(1, this.cinematic.elapsed / this.cinematic.duration);

    if (this.cinematic.kind === 'flight') {
      const airliner =
        this.cinematic.fromX < 0 ? this.world.suryapurAirliner : this.world.devgarhAirliner;
      const dir = this.cinematic.toX > this.cinematic.fromX ? 1 : -1;
      const x = THREE.MathUtils.lerp(this.cinematic.fromX, this.cinematic.toX, t);
      const altitude = Math.sin(t * Math.PI) * 58;
      const pitch = Math.cos(t * Math.PI) * -0.22;

      airliner.position.set(x, altitude, 138);
      airliner.rotation.set(0, dir > 0 ? Math.PI / 2 : -Math.PI / 2, pitch * dir);

      _camGoal.set(x - dir * 28, altitude + 11, 162);
      _lookGoal.set(x, altitude + 3, 138);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-5 * dt));
      this.camLook.lerp(_lookGoal, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(this.camLook);
    } else if (this.cinematic.kind === 'train') {
      const dir = this.cinematic.toX > this.cinematic.fromX ? 1 : -1;
      const x = THREE.MathUtils.lerp(this.cinematic.fromX, this.cinematic.toX, t);
      const y = groundHeightAt(x, -102) + 0.15;
      this.world.trainGroup.position.set(x, y, -102);
      this.world.trainGroup.rotation.y = dir > 0 ? 0 : Math.PI;

      _camGoal.set(x - dir * 18, y + 12, -74);
      _lookGoal.set(x, y + 2.5, -102);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-5 * dt));
      this.camLook.lerp(_lookGoal, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(this.camLook);
    } else if (this.cinematic.kind === 'sooryavansham') {
      const angle = t * Math.PI * 1.2 + 0.5;
      _camGoal.set(this.playerX + Math.sin(angle) * 14, this.playerY + 6 + t * 5, this.playerZ + Math.cos(angle) * 14);
      _lookGoal.set(this.playerX, this.playerY + 1.5, this.playerZ);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-5 * dt));
      this.camLook.lerp(_lookGoal, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(this.camLook);
    }

    if (t >= 1) {
      const cb = this.cinematic.onComplete;
      this.cinematic.active = false;
      this.cinematic.kind = null;
      this.cinematic.onComplete = undefined;
      cb?.();
    }
  }

  private updatePlayerWalk(dt: number): void {
    const forwardInput =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) -
      this.joyY;
    const strafeInput =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) +
      this.joyX;

    const inputLen = Math.hypot(forwardInput, strafeInput);
    const isRunning = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint);
    const moveSpeed = isRunning ? 12.2 : 6.4;

    let horizSpeed = 0;
    if (inputLen > 0.08) {
      const nf = forwardInput / Math.max(1, inputLen);
      const ns = strafeInput / Math.max(1, inputLen);

      // Camera-relative movement direction
      const camForwardX = -Math.sin(this.camYaw);
      const camForwardZ = -Math.cos(this.camYaw);
      const camRightX = Math.cos(this.camYaw);
      const camRightZ = -Math.sin(this.camYaw);

      const moveX = camForwardX * nf + camRightX * ns;
      const moveZ = camForwardZ * nf + camRightZ * ns;
      const moveMag = Math.hypot(moveX, moveZ) || 1;
      const dirX = moveX / moveMag;
      const dirZ = moveZ / moveMag;

      horizSpeed = moveSpeed * Math.min(1, inputLen);
      const nextX = this.playerX + dirX * horizSpeed * dt;
      const nextZ = this.playerZ + dirZ * horizSpeed * dt;

      const [resolvedX, resolvedZ] = this.resolveBuildingAndWaterCollision(
        nextX,
        nextZ,
        this.playerX,
        this.playerZ,
        0.55
      );
      this.distanceAccumMeters += Math.hypot(resolvedX - this.playerX, resolvedZ - this.playerZ);
      this.playerX = resolvedX;
      this.playerZ = resolvedZ;

      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));
    }

    // Jump & Gravity
    if ((this.keys['Space'] || this.touchJumpQueued) && this.isGrounded) {
      this.playerVelY = 7.6;
      this.isGrounded = false;
    }
    this.touchJumpQueued = false;

    const floorY = groundHeightAt(this.playerX, this.playerZ);
    this.playerVelY -= 20 * dt;
    this.playerY += this.playerVelY * dt;
    if (this.playerY <= floorY) {
      this.playerY = floorY;
      this.playerVelY = 0;
      this.isGrounded = true;
    }

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    updateCharacterAnimation(this.playerRig, horizSpeed, isRunning, this.isGrounded, dt);

    // Smooth damped 3rd-person orbit camera
    const camDist = this.cameraMode === 'far' ? 10 : 6.2;
    const camHeight = this.cameraMode === 'far' ? 4.2 : 2.7;
    _camGoal.set(
      this.playerX + Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist,
      this.playerY + camHeight + Math.sin(this.camPitch) * camDist * 0.7,
      this.playerZ + Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist
    );
    _lookGoal.set(this.playerX, this.playerY + 1.55, this.playerZ);
    this.camPos.lerp(_camGoal, 1 - Math.exp(-10 * dt));
    this.camLook.lerp(_lookGoal, 1 - Math.exp(-14 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateVehicleDrive(dt: number): void {
    const veh = this.activePlayerVehicle!;
    const throttle =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) -
      this.joyY;
    const steerInput =
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      this.joyX;

    const nitro = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint);
    const maxSpeedUnits = (veh.spec.topSpeed / 4.2) * (nitro ? 1.18 : 1.0);
    const accel = veh.spec.accel * (nitro ? 1.3 : 1.0);

    if (Math.abs(throttle) > 0.08) {
      veh.speed += throttle * accel * dt;
    } else {
      // Rolling drag
      veh.speed *= Math.exp(-2.1 * dt);
    }

    if (this.keys['Space']) {
      // Handbrake
      veh.speed *= Math.exp(-7.5 * dt);
    }

    veh.speed = THREE.MathUtils.clamp(veh.speed, -maxSpeedUnits * 0.35, maxSpeedUnits);

    // Steering proportional to speed
    const targetSteer = steerInput * 0.42;
    veh.steerAngle = THREE.MathUtils.damp(veh.steerAngle, targetSteer, 9, dt);
    const speedFactor = THREE.MathUtils.clamp(Math.abs(veh.speed) / 8, 0, 1);
    const turnDir = veh.speed >= -0.2 ? 1 : -1;
    veh.yaw += veh.steerAngle * veh.spec.handling * speedFactor * turnDir * dt;

    const dirX = Math.sin(veh.yaw);
    const dirZ = Math.cos(veh.yaw);
    const nextX = veh.x + dirX * veh.speed * dt;
    const nextZ = veh.z + dirZ * veh.speed * dt;

    const [resolvedX, resolvedZ] = this.resolveBuildingAndWaterCollision(
      nextX,
      nextZ,
      veh.x,
      veh.z,
      veh.spec.type === 'bike' ? 0.9 : 1.9
    );
    if (resolvedX === veh.x && resolvedZ === veh.z && Math.abs(veh.speed) > 4) {
      veh.speed *= -0.22; // minor bumper bounce
    }
    this.distanceAccumMeters += Math.hypot(resolvedX - veh.x, resolvedZ - veh.z);

    veh.x = resolvedX;
    veh.z = resolvedZ;
    veh.y = THREE.MathUtils.damp(veh.y, groundHeightAt(veh.x, veh.z), 14, dt);

    // Keep player coords synced to vehicle
    this.playerX = veh.x;
    this.playerY = veh.y;
    this.playerZ = veh.z;
    this.playerYaw = veh.yaw;

    // Wheel spin, steer pivots & bike lean
    veh.rig.wheels.forEach((w) => {
      w.rotation.x += veh.speed * dt * 2.1;
    });
    veh.rig.frontSteerPivots.forEach((p) => {
      p.rotation.y = veh.steerAngle;
    });
    if (veh.rig.isBike) {
      veh.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        veh.rig.bodyGroup.rotation.z,
        -veh.steerAngle * speedFactor * 0.75,
        8,
        dt
      );
    }

    // Engine Audio & dynamic FOV
    gameAudio.updateEngine(Math.abs(veh.speed) / maxSpeedUnits, veh.rig.isBike);
    const targetFov = 62 + (Math.abs(veh.speed) / maxSpeedUnits) * 14;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    // Auto-follow chase camera unless user manually drags
    if (!this.pointerDragging) {
      const behindYaw = veh.yaw + Math.PI;
      let diff = behindYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * (1 - Math.exp(-3.6 * dt));
    }

    if (this.cameraMode === 'hood') {
      _camGoal.set(veh.x + dirX * 0.6, veh.y + 1.45, veh.z + dirZ * 0.6);
      _lookGoal.set(veh.x + dirX * 16, veh.y + 1.2, veh.z + dirZ * 16);
    } else {
      const dist = this.cameraMode === 'far' ? 12.5 : 8.4;
      const height = this.cameraMode === 'far' ? 4.8 : 3.2;
      _camGoal.set(
        veh.x + Math.sin(this.camYaw) * dist,
        veh.y + height + Math.sin(this.camPitch) * 3.5,
        veh.z + Math.cos(this.camYaw) * dist
      );
      _lookGoal.set(veh.x + dirX * 3.5, veh.y + 1.25, veh.z + dirZ * 3.5);
    }

    this.camPos.lerp(_camGoal, 1 - Math.exp(-9 * dt));
    this.camLook.lerp(_lookGoal, 1 - Math.exp(-12 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateDoorsAndVehiclesVisuals(dt: number): void {
    this.blinkTimer += dt;
    if (this.blinkTimer >= 0.42) {
      this.blinkTimer = 0;
      this.blinkPhase = !this.blinkPhase;
      if (this.activePlayerVehicle && (this.activePlayerVehicle.leftIndicator || this.activePlayerVehicle.rightIndicator)) {
        gameAudio.playIndicatorTick(this.blinkPhase);
      }
    }

    for (const v of this.vehicles) {
      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.yaw;

      // Animated driver door swing
      if (v.doorOpenTimer > 0) {
        v.doorOpenTimer = Math.max(0, v.doorOpenTimer - dt);
        v.rig.doorPivot.rotation.y = THREE.MathUtils.damp(v.rig.doorPivot.rotation.y, 0.92, 12, dt);
      } else {
        v.rig.doorPivot.rotation.y = THREE.MathUtils.damp(v.rig.doorPivot.rotation.y, 0, 10, dt);
      }

      // Headlights & SpotLights
      const hlIntensity = v.headlightsOn ? 3.5 : 0.15;
      v.rig.headlightMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = hlIntensity;
      });
      const spotPower = v.headlightsOn ? 18 : 0;
      v.rig.headlightSpotLeft.intensity = spotPower;
      v.rig.headlightSpotRight.intensity = spotPower;

      // Indicators
      const leftOn = v.leftIndicator && this.blinkPhase ? 3.2 : 0;
      const rightOn = v.rightIndicator && this.blinkPhase ? 3.2 : 0;
      v.rig.leftIndicators.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = leftOn;
      });
      v.rig.rightIndicators.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = rightOn;
      });
    }

    // Building doors smooth swing
    for (const d of this.world.interactiveDoors) {
      const target = d.open ? -1.45 : 0;
      d.pivot.rotation.y = THREE.MathUtils.damp(d.pivot.rotation.y, target, 8, dt);
    }

    if (this.distanceAccumMeters >= 100) {
      const km = this.distanceAccumMeters / 1000;
      this.distanceAccumMeters = 0;
      this.callbacks.onDistanceTravelled(km);
    }
  }

  private checkMissionProgress(): void {
    if (!this.activeMissionId) return;
    const mission = MISSION_CATALOG.find((m) => m.id === this.activeMissionId);
    const stage = mission?.stages[this.activeMissionStage];
    if (!stage) return;

    const d = Math.hypot(stage.targetX - this.playerX, stage.targetZ - this.playerZ);
    if (d < 9.5) {
      this.callbacks.onMissionStageReached(this.activeMissionId, this.activeMissionStage);
    }
  }

  private emitHud(): void {
    const x = this.activePlayerVehicle ? this.activePlayerVehicle.x : this.playerX;
    const z = this.activePlayerVehicle ? this.activePlayerVehicle.z : this.playerZ;

    let cityName: WorldHudTelemetry['cityName'] = 'Countryside';
    if (Math.abs(x) <= 64 && Math.abs(z) <= 16) cityName = 'Grand Highway Bridge';
    else if (x < -55 && Math.abs(z) < 165) cityName = 'Suryapur Metro';
    else if (x > 55 && Math.abs(z) < 165) cityName = 'Devgarh Harbour';

    const hour = Math.floor(this.timeNormalized * 24);
    const minute = Math.floor((this.timeNormalized * 24 - hour) * 60);
    const timeOfDayLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    const nearestZone = this.findNearestZone();
    const nearestVeh = !this.activePlayerVehicle ? this.findNearestVehicle(6.5) : null;

    let nearbyPrompt: WorldHudTelemetry['nearbyPrompt'] = null;
    if (nearestZone) {
      nearbyPrompt = {
        type: nearestZone.type,
        id: nearestZone.id,
        label: nearestZone.label,
        sublabel: nearestZone.sublabel,
      };
    } else if (nearestVeh) {
      nearbyPrompt = {
        type: 'vehicle',
        id: nearestVeh.id,
        label: `Enter ${nearestVeh.spec.name}`,
        sublabel: `${nearestVeh.spec.brand} · Top Speed ${nearestVeh.spec.topSpeed} km/h`,
      };
    } else {
      for (const d of this.world.interactiveDoors) {
        if (Math.hypot(d.x - this.playerX, d.z - this.playerZ) < 4.5) {
          nearbyPrompt = {
            type: 'door',
            id: 'door',
            label: d.open ? 'Close Door' : 'Open Door',
            sublabel: 'Building Entrance',
          };
          break;
        }
      }
    }

    let missionMarker: WorldHudTelemetry['missionMarker'] = null;
    if (this.activeMissionId) {
      const m = MISSION_CATALOG.find((item) => item.id === this.activeMissionId);
      const st = m?.stages[this.activeMissionStage];
      if (st) {
        missionMarker = {
          x: st.targetX,
          z: st.targetZ,
          label: st.targetLabel,
          distanceM: Math.round(Math.hypot(st.targetX - x, st.targetZ - z)),
        };
      }
    }

    this.callbacks.onHudUpdate({
      speedKmh: this.activePlayerVehicle ? Math.round(Math.abs(this.activePlayerVehicle.speed) * 4.2) : 0,
      inVehicle: Boolean(this.activePlayerVehicle),
      vehicleName: this.activePlayerVehicle?.spec.name ?? '',
      headlightsOn: this.activePlayerVehicle?.headlightsOn ?? false,
      leftIndicator: this.activePlayerVehicle?.leftIndicator ?? false,
      rightIndicator: this.activePlayerVehicle?.rightIndicator ?? false,
      doorOpen: (this.activePlayerVehicle?.doorOpenTimer ?? 0) > 0,
      cityName,
      timeOfDayLabel,
      timeNormalized: this.timeNormalized,
      playerX: x,
      playerZ: z,
      playerYaw: this.playerYaw,
      nearbyPrompt,
      missionMarker,
      cinematicState: {
        active: this.cinematic.active,
        title: this.cinematic.title,
        subtitle: this.cinematic.subtitle,
        kind: this.cinematic.kind,
      },
      minimapVehicles: this.vehicles.map((v) => ({
        x: v.x,
        z: v.z,
        isPlayerVehicle: v === this.activePlayerVehicle,
      })),
      fps: this.currentFps,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    gameAudio.stopEngine();
    gameAudio.playHorn(false);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
