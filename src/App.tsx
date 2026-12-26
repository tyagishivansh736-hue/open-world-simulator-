import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Building2,
  Car,
  ChevronDown,
  ChevronUp,
  Flag,
  Pause,
  Plane,
  Settings,
  Sparkles,
} from 'lucide-react';
import { GameModals, ActiveModalTab } from './components/GameModals';
import { MiniMap } from './components/MiniMap';
import { StartScreen } from './components/StartScreen';
import { TouchControls } from './components/TouchControls';
import { gameAudio } from './game/audio';
import { OpenWorldEngine } from './game/engine';
import { loadPlayerSave, loadSettings, savePlayerData, saveSettings } from './game/storage';
import {
  CharacterCustomization,
  EQUIPMENT_CATALOG,
  GameSettings,
  MISSION_CATALOG,
  PlayerSaveData,
  PROPERTY_CATALOG,
  UserSession,
  VEHICLE_CATALOG,
  WorldHudTelemetry,
} from './types/game';

const INITIAL_HUD: WorldHudTelemetry = {
  speedKmh: 0,
  inVehicle: false,
  vehicleName: '',
  headlightsOn: false,
  leftIndicator: false,
  rightIndicator: false,
  doorOpen: false,
  cityName: 'Suryapur Metro',
  timeOfDayLabel: '09:30',
  timeNormalized: 0.4,
  playerX: -158,
  playerZ: 18,
  playerYaw: Math.PI * 0.5,
  nearbyPrompt: null,
  missionMarker: null,
  cinematicState: { active: false, title: '', subtitle: '', kind: null },
  minimapVehicles: [],
  fps: 60,
};

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [inGame, setInGame] = useState(false);

  const [saveData, setSaveData] = useState<PlayerSaveData>(() => loadPlayerSave());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hud, setHud] = useState<WorldHudTelemetry>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModalTab>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OpenWorldEngine | null>(null);
  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const showTouchControls =
    settings.controlScheme === 'touch' ||
    (settings.controlScheme === 'auto' && isTouchDevice);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist save data whenever it changes
  useEffect(() => {
    savePlayerData(saveData);
  }, [saveData]);

  // Persist settings & sync to engine
  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  // Passive business income loop (every 10 seconds while in game and unpaused)
  useEffect(() => {
    if (!inGame || activeModal === 'pause') return;
    const interval = window.setInterval(() => {
      const current = saveRef.current;
      if (current.managedBusinesses.length === 0) return;
      let totalEarned = 0;
      current.managedBusinesses.forEach((propId) => {
        const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
        if (!prop) return;
        const lvl = current.businessLevels[propId] ?? 1;
        totalEarned += Math.round(prop.incomePerTick * (1 + (lvl - 1) * 0.45));
      });
      if (totalEarned > 0) {
        setSaveData((prev) => ({ ...prev, money: prev.money + totalEarned }));
        showToast(`Business Empire Payout: +$${totalEarned.toLocaleString()}`);
      }
    }, 10000);
    return () => window.clearInterval(interval);
  }, [inGame, activeModal, showToast]);

  // Pause engine when any modal is open
  useEffect(() => {
    engineRef.current?.setPaused(activeModal !== null);
  }, [activeModal]);

  const handleZoneInteract = useCallback((zoneId: string, zoneType: string) => {
    gameAudio.playClick();
    if (zoneType === 'dealership') {
      setActiveModal('vehicles');
    } else if (zoneType === 'property') {
      setActiveModal('properties');
    } else if (zoneType === 'equipment') {
      setActiveModal('equipment');
    } else if (zoneType === 'airport' || zoneType === 'railway') {
      setActiveModal('travel');
    }
  }, []);

  const handleCollectCrate = useCallback(
    (_crateId: string, amount: number) => {
      setSaveData((prev) => ({ ...prev, money: prev.money + amount }));
      showToast(`Collected Supply Crate: +$${amount.toLocaleString()}`);
    },
    [showToast]
  );

  const handleMissionStageReached = useCallback(
    (missionId: string, stageIdx: number) => {
      const mission = MISSION_CATALOG.find((m) => m.id === missionId);
      if (!mission) return;
      const nextIdx = stageIdx + 1;

      if (nextIdx < mission.stages.length) {
        gameAudio.playRewardChime();
        setSaveData((prev) => ({ ...prev, activeMissionStage: nextIdx }));
        engineRef.current?.setMissionTarget(missionId, nextIdx);
        const nextStage = mission.stages[nextIdx];
        showToast(`${nextStage.title}: ${nextStage.targetLabel}`);
        if (missionId === 'sooryavansham' && nextIdx === 1) {
          gameAudio.startMusic('sooryavansham');
          engineRef.current?.spawnOrSummonVehicle('sooryavansham-royal', '#d97706');
        }
      } else {
        // Mission Complete!
        gameAudio.playRewardChime();
        const hasCompass = saveRef.current.ownedEquipment.includes('eq-compass');
        const bonus = hasCompass ? Math.round(mission.rewardCash * 0.1) : 0;
        const payout = mission.rewardCash + bonus;

        setSaveData((prev) => {
          const completed = prev.completedMissions.includes(missionId)
            ? prev.completedMissions
            : [...prev.completedMissions, missionId];
          const vehicles = [...prev.ownedVehicles];
          if (
            missionId === 'sooryavansham' &&
            !vehicles.some((v) => v.specId === 'sooryavansham-royal')
          ) {
            vehicles.push({
              specId: 'sooryavansham-royal',
              color: '#d97706',
              plate: 'SOORYA-1',
            });
          }
          return {
            ...prev,
            money: prev.money + payout,
            completedMissions: completed,
            ownedVehicles: vehicles,
            activeMissionId: null,
            activeMissionStage: 0,
          };
        });
        engineRef.current?.setMissionTarget(null, 0);
        gameAudio.startMusic('explore');
        showToast(`Mission Complete: ${mission.title} (+$${payout.toLocaleString()})`);
      }
    },
    [showToast]
  );

  // Mount Three.js engine once when entering game
  useEffect(() => {
    if (!inGame || !canvasMountRef.current) return;

    const currentSave = saveRef.current;
    const engine = new OpenWorldEngine(
      canvasMountRef.current,
      settings,
      currentSave.customization,
      currentSave.equippedItems,
      currentSave.ownedVehicles,
      currentSave.activeVehicleSpecId,
      {
        onHudUpdate: (telemetry) => setHud(telemetry),
        onZoneInteract: handleZoneInteract,
        onCollectCrate: handleCollectCrate,
        onMissionStageReached: handleMissionStageReached,
        onDistanceTravelled: (kmDelta) => {
          setSaveData((prev) => ({
            ...prev,
            totalDistanceKm: Number((prev.totalDistanceKm + kmDelta).toFixed(2)),
          }));
        },
        onTogglePause: () => {
          setActiveModal((prev) => (prev === 'pause' ? null : prev === null ? 'pause' : null));
        },
      }
    );

    if (currentSave.activeMissionId) {
      engine.setMissionTarget(currentSave.activeMissionId, currentSave.activeMissionStage);
    }

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inGame]);

  // Action handlers for Modals
  const handleBuyVehicle = (specId: string) => {
    const spec = VEHICLE_CATALOG.find((v) => v.id === specId);
    if (!spec || saveData.money < spec.price) return;
    gameAudio.playRewardChime();
    const plate = `TYG-${Math.floor(100 + Math.random() * 899)}`;
    const nextOwned = [
      ...saveData.ownedVehicles,
      { specId: spec.id, color: spec.defaultColor, plate },
    ];
    setSaveData((prev) => ({
      ...prev,
      money: prev.money - spec.price,
      ownedVehicles: nextOwned,
      activeVehicleSpecId: spec.id,
    }));
    engineRef.current?.syncOwnedVehicles(nextOwned, spec.id);
    showToast(`Purchased ${spec.name}`);
  };

  const handlePaintVehicle = (specId: string, hex: string) => {
    gameAudio.playClick();
    const nextOwned = saveData.ownedVehicles.map((v) =>
      v.specId === specId ? { ...v, color: hex } : v
    );
    setSaveData((prev) => ({ ...prev, ownedVehicles: nextOwned }));
    engineRef.current?.syncOwnedVehicles(nextOwned, specId);
  };

  const handleSummonVehicle = (specId: string) => {
    gameAudio.playDoorLatch();
    const owned = saveData.ownedVehicles.find((v) => v.specId === specId);
    if (!owned) return;
    setSaveData((prev) => ({ ...prev, activeVehicleSpecId: specId }));
    engineRef.current?.spawnOrSummonVehicle(specId, owned.color);
    showToast('Luxury vehicle delivered nearby.');
  };

  const handleBuyProperty = (propId: string) => {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
    if (!prop || saveData.money < prop.price || saveData.ownedProperties.includes(propId)) return;
    gameAudio.playRewardChime();
    setSaveData((prev) => ({
      ...prev,
      money: prev.money - prop.price,
      ownedProperties: [...prev.ownedProperties, propId],
      businessLevels: { ...prev.businessLevels, [propId]: 1 },
    }));
    showToast(`Purchased ${prop.name}`);
  };

  const handleSellProperty = (propId: string) => {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
    if (!prop || !saveData.ownedProperties.includes(propId)) return;
    const refund = Math.round(prop.price * 0.8);
    gameAudio.playClick();
    setSaveData((prev) => ({
      ...prev,
      money: prev.money + refund,
      ownedProperties: prev.ownedProperties.filter((id) => id !== propId),
      managedBusinesses: prev.managedBusinesses.filter((id) => id !== propId),
    }));
    showToast(`Sold ${prop.name} for $${refund.toLocaleString()}`);
  };

  const handleToggleBusiness = (propId: string) => {
    gameAudio.playClick();
    setSaveData((prev) => {
      const running = prev.managedBusinesses.includes(propId);
      return {
        ...prev,
        managedBusinesses: running
          ? prev.managedBusinesses.filter((id) => id !== propId)
          : [...prev.managedBusinesses, propId],
      };
    });
  };

  const handleUpgradeBusiness = (propId: string) => {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
    if (!prop) return;
    const lvl = saveData.businessLevels[propId] ?? 1;
    const cost = Math.round(prop.price * 0.35 * lvl);
    if (saveData.money < cost) return;
    gameAudio.playRewardChime();
    setSaveData((prev) => ({
      ...prev,
      money: prev.money - cost,
      businessLevels: { ...prev.businessLevels, [propId]: lvl + 1 },
    }));
    showToast(`${prop.name} upgraded to Tier ${lvl + 1}`);
  };

  const handleBookFlight = (fromCity: 'suryapur' | 'devgarh', ticketClass: string, price: number) => {
    if (saveData.money < price) return;
    setSaveData((prev) => ({
      ...prev,
      money: prev.money - price,
      flightsTaken: prev.flightsTaken + 1,
    }));
    engineRef.current?.startFlightCinematic(fromCity, () => {
      showToast(`Arrived via ${ticketClass} at ${fromCity === 'suryapur' ? 'Devgarh Regional Airport' : 'Suryapur International Airport'}`);
    });
  };

  const handleBookTrain = (fromCity: 'suryapur' | 'devgarh', ticketClass: string, price: number) => {
    if (saveData.money < price) return;
    setSaveData((prev) => ({
      ...prev,
      money: prev.money - price,
      trainTripsTaken: prev.trainTripsTaken + 1,
    }));
    engineRef.current?.startTrainCinematic(fromCity, () => {
      showToast(`Arrived via ${ticketClass} at ${fromCity === 'suryapur' ? 'Devgarh Junction' : 'Suryapur Central'}`);
    });
  };

  const handleBuyEquipment = (eqId: string) => {
    const eq = EQUIPMENT_CATALOG.find((e) => e.id === eqId);
    if (!eq || saveData.money < eq.price || saveData.ownedEquipment.includes(eqId)) return;
    gameAudio.playRewardChime();
    setSaveData((prev) => {
      const nextEquipped = { ...prev.equippedItems };
      if (eqId === 'eq-backpack') nextEquipped.backpack = true;
      if (eqId === 'eq-camera') nextEquipped.camera = true;
      if (eqId === 'eq-torch') nextEquipped.torch = true;
      if (eqId === 'eq-jacket') nextEquipped.jacket = true;
      engineRef.current?.updatePlayerAppearance(prev.customization, nextEquipped);
      return {
        ...prev,
        money: prev.money - eq.price,
        ownedEquipment: [...prev.ownedEquipment, eqId],
        equippedItems: nextEquipped,
      };
    });
    showToast(`Purchased & equipped ${eq.name}`);
  };

  const handleToggleEquip = (slot: keyof PlayerSaveData['equippedItems']) => {
    gameAudio.playClick();
    setSaveData((prev) => {
      const nextEquipped = { ...prev.equippedItems, [slot]: !prev.equippedItems[slot] };
      engineRef.current?.updatePlayerAppearance(prev.customization, nextEquipped);
      return { ...prev, equippedItems: nextEquipped };
    });
  };

  const handleUpdateCustomization = (custom: CharacterCustomization) => {
    setSaveData((prev) => {
      engineRef.current?.updatePlayerAppearance(custom, prev.equippedItems);
      return { ...prev, customization: custom };
    });
  };

  const handleSelectMission = (missionId: string) => {
    gameAudio.playClick();
    setSaveData((prev) => ({
      ...prev,
      activeMissionId: missionId,
      activeMissionStage: 0,
    }));
    engineRef.current?.setMissionTarget(missionId, 0);
    if (missionId === 'sooryavansham') {
      engineRef.current?.startSooryavanshamIntro();
    } else {
      const m = MISSION_CATALOG.find((item) => item.id === missionId);
      if (m) showToast(`Tracking: ${m.title}`);
    }
  };

  if (!inGame) {
    return (
      <StartScreen
        session={session}
        onLoginGuest={(name) => {
          setSession({ mode: 'guest', displayName: name });
          setSaveData((prev) => ({
            ...prev,
            customization: { ...prev.customization, name },
          }));
        }}
        onStartGame={() => setInGame(true)}
      />
    );
  }

  return (
    <div className="relative w-full h-full bg-black overflow-hidden">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* Non-blocking HUD Layer (No backdrop-blur over WebGL) */}
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
        {/* Top Row: Clean Stats on Left, Mini-Map on Right */}
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="pointer-events-auto bg-neutral-950/90 border border-neutral-800 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 text-white shadow-lg max-w-[210px] sm:max-w-sm">
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="font-mono-tabular text-sm sm:text-lg font-bold text-emerald-400">
                ${saveData.money.toLocaleString()}
              </span>
              <span className="text-neutral-600">·</span>
              <span className="text-[11px] sm:text-xs font-medium text-neutral-200 truncate">
                {hud.cityName}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-neutral-400 font-mono-tabular mt-0.5">
              <span>{hud.timeOfDayLabel}</span>
              <span>·</span>
              <span className="capitalize">{settings.weather}</span>
              <span>·</span>
              <span>{hud.fps} FPS</span>
            </div>
            {hud.missionMarker && (
              <div className="mt-1.5 pt-1.5 border-t border-neutral-800 text-[11px] text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {hud.missionMarker.label} ({hud.missionMarker.distanceM}m)
                </span>
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <MiniMap hud={hud} />
            {hud.inVehicle && (
              <div className="bg-neutral-950/90 border border-neutral-800 rounded-lg px-3 py-1.5 text-right">
                <div className="font-mono-tabular text-base font-bold text-white leading-none">
                  {hud.speedKmh} <span className="text-[10px] font-normal text-neutral-400">km/h</span>
                </div>
                <div className="text-[10px] text-neutral-400 truncate max-w-[140px]">
                  {hud.vehicleName}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="mx-auto bg-neutral-950/95 border border-amber-500/50 text-white px-4 py-2 rounded-lg text-xs font-medium shadow-xl">
            {toastMessage}
          </div>
        )}

        {/* Cinematic Letterbox Banner */}
        {hud.cinematicState.active && (
          <div className="mx-auto max-w-xl w-full bg-black/90 border border-amber-500/40 rounded-xl px-6 py-4 text-center">
            <div className="font-display text-xl sm:text-2xl font-bold tracking-wide text-amber-400">
              {hud.cinematicState.title}
            </div>
            <p className="text-xs sm:text-sm text-neutral-300 mt-1">
              {hud.cinematicState.subtitle}
            </p>
          </div>
        )}

        {/* Bottom Center Interactive Prompt + Collapsible Dock */}
        <div className="flex flex-col items-center gap-2.5 pb-1">
          {hud.nearbyPrompt && !hud.cinematicState.active && (
            <button
              type="button"
              onClick={() => engineRef.current?.interact()}
              className="pointer-events-auto bg-white text-black px-4 py-2 rounded-lg shadow-lg text-xs font-semibold flex items-center gap-2 hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <span className="px-1.5 py-0.5 bg-black text-white rounded text-[10px] font-mono-tabular">
                E
              </span>
              <span>{hud.nearbyPrompt.label}</span>
              <span className="text-neutral-600 hidden sm:inline">· {hud.nearbyPrompt.sublabel}</span>
            </button>
          )}

          <div className="pointer-events-auto flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="px-3 py-1 bg-neutral-950/90 border border-b-0 border-neutral-800 rounded-t-lg text-[10px] text-neutral-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>{dockCollapsed ? 'Show Menu' : 'Hide Menu'}</span>
            </button>

            {!dockCollapsed && (
              <div className="bg-neutral-950/92 border border-neutral-800 rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto max-w-[95vw] shadow-xl">
                {(
                  [
                    ['vehicles', 'Garage', Car],
                    ['properties', 'Business', Building2],
                    ['travel', 'Airport & Rail', Plane],
                    ['equipment', 'Gear & Style', Backpack],
                    ['missions', 'Sooryavansham', Flag],
                    ['settings', 'Settings', Settings],
                    ['pause', 'Pause', Pause],
                  ] as const
                ).map(([tab, label, Icon]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      gameAudio.playClick();
                      setActiveModal(tab);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      tab === 'missions'
                        ? 'text-amber-300 hover:bg-neutral-800'
                        : 'text-neutral-200 hover:bg-neutral-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls */}
      <TouchControls
        visible={showTouchControls && activeModal === null && !hud.cinematicState.active}
        hud={hud}
        onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
        onCameraDrag={(dx, dy) => engineRef.current?.rotateCameraByDelta(dx, dy)}
        onSprint={(active) => engineRef.current?.setTouchSprint(active)}
        onJump={() => engineRef.current?.triggerJump()}
        onInteract={() => engineRef.current?.interact()}
        onHeadlights={() => engineRef.current?.toggleHeadlights()}
        onLeftInd={() => engineRef.current?.toggleLeftIndicator()}
        onRightInd={() => engineRef.current?.toggleRightIndicator()}
        onHorn={(active) => engineRef.current?.setHorn(active)}
        onCycleCamera={() => engineRef.current?.cycleCameraMode()}
      />

      {/* Interactive Modals */}
      <GameModals
        activeTab={activeModal}
        onClose={() => setActiveModal(null)}
        saveData={saveData}
        settings={settings}
        currentCity={hud.cityName}
        onBuyVehicle={handleBuyVehicle}
        onPaintVehicle={handlePaintVehicle}
        onSummonVehicle={handleSummonVehicle}
        onBuyProperty={handleBuyProperty}
        onSellProperty={handleSellProperty}
        onToggleBusiness={handleToggleBusiness}
        onUpgradeBusiness={handleUpgradeBusiness}
        onBookFlight={handleBookFlight}
        onBookTrain={handleBookTrain}
        onBuyEquipment={handleBuyEquipment}
        onToggleEquip={handleToggleEquip}
        onUpdateCustomization={handleUpdateCustomization}
        onSelectMission={handleSelectMission}
        onUpdateSettings={setSettings}
        onTimePreset={(t) => engineRef.current?.setTimePreset(t)}
        onExitToTitle={() => {
          setActiveModal(null);
          setInGame(false);
          gameAudio.startMusic('menu');
        }}
      />
    </div>
  );
}
