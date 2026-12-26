import React, { useState } from 'react';
import {
  X,
  Car,
  Building2,
  Plane,
  TrainFront,
  Backpack,
  Flag,
  Settings,
  Check,
  Sparkles,
  LogOut,
  Play,
  Briefcase,
} from 'lucide-react';
import {
  CharacterCustomization,
  EQUIPMENT_CATALOG,
  GameSettings,
  MISSION_CATALOG,
  PlayerSaveData,
  PROPERTY_CATALOG,
  VEHICLE_CATALOG,
  VEHICLE_PAINT_SWATCHES,
  WeatherType,
} from '../types/game';
import { gameAudio } from '../game/audio';

export type ActiveModalTab =
  | 'vehicles'
  | 'properties'
  | 'travel'
  | 'equipment'
  | 'missions'
  | 'settings'
  | 'pause'
  | null;

interface GameModalsProps {
  activeTab: ActiveModalTab;
  onClose: () => void;
  saveData: PlayerSaveData;
  settings: GameSettings;
  currentCity: string;
  onBuyVehicle: (specId: string) => void;
  onPaintVehicle: (specId: string, hex: string) => void;
  onSummonVehicle: (specId: string) => void;
  onBuyProperty: (propId: string) => void;
  onSellProperty: (propId: string) => void;
  onToggleBusiness: (propId: string) => void;
  onUpgradeBusiness: (propId: string) => void;
  onBookFlight: (fromCity: 'suryapur' | 'devgarh', ticketClass: string, price: number) => void;
  onBookTrain: (fromCity: 'suryapur' | 'devgarh', ticketClass: string, price: number) => void;
  onBuyEquipment: (eqId: string) => void;
  onToggleEquip: (slot: keyof PlayerSaveData['equippedItems']) => void;
  onUpdateCustomization: (custom: CharacterCustomization) => void;
  onSelectMission: (missionId: string) => void;
  onUpdateSettings: (s: GameSettings) => void;
  onTimePreset: (t: number) => void;
  onExitToTitle: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  activeTab,
  onClose,
  saveData,
  settings,
  currentCity,
  onBuyVehicle,
  onPaintVehicle,
  onSummonVehicle,
  onBuyProperty,
  onSellProperty,
  onToggleBusiness,
  onUpgradeBusiness,
  onBookFlight,
  onBookTrain,
  onBuyEquipment,
  onToggleEquip,
  onUpdateCustomization,
  onSelectMission,
  onUpdateSettings,
  onTimePreset,
  onExitToTitle,
}) => {
  const [vehFilter, setVehFilter] = useState<'all' | 'bmw' | 'mercedes' | 'audi' | 'bike'>('all');
  const [travelMode, setTravelMode] = useState<'airport' | 'railway'>('airport');
  const [luggageWeight, setLuggageWeight] = useState<'20kg Cabin' | '40kg Executive'>('20kg Cabin');

  if (!activeTab) return null;

  const isOwnedVeh = (id: string) => saveData.ownedVehicles.some((v) => v.specId === id);
  const getOwnedVeh = (id: string) => saveData.ownedVehicles.find((v) => v.specId === id);
  const isOwnedProp = (id: string) => saveData.ownedProperties.includes(id);
  const isOwnedEq = (id: string) => saveData.ownedEquipment.includes(id);

  const cityFromKey: 'suryapur' | 'devgarh' = currentCity.startsWith('Devgarh') ? 'devgarh' : 'suryapur';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[88vh] bg-neutral-950 border border-neutral-800 rounded-xl flex flex-col overflow-hidden text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
          <div className="flex items-center gap-3">
            {activeTab === 'vehicles' && <Car className="w-5 h-5 text-blue-400" />}
            {activeTab === 'properties' && <Building2 className="w-5 h-5 text-emerald-400" />}
            {activeTab === 'travel' && <Plane className="w-5 h-5 text-cyan-400" />}
            {activeTab === 'equipment' && <Backpack className="w-5 h-5 text-amber-400" />}
            {activeTab === 'missions' && <Flag className="w-5 h-5 text-amber-400" />}
            {(activeTab === 'settings' || activeTab === 'pause') && <Settings className="w-5 h-5 text-neutral-300" />}
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight">
                {activeTab === 'vehicles' && 'Luxury Dealership & Garage'}
                {activeTab === 'properties' && 'Real Estate & Business Empire'}
                {activeTab === 'travel' && 'International Airport & Railway Network'}
                {activeTab === 'equipment' && 'Adventure Outfitter & Character Studio'}
                {activeTab === 'missions' && 'City Missions & Sooryavansham'}
                {activeTab === 'settings' && 'Simulation Settings'}
                {activeTab === 'pause' && 'Game Paused'}
              </h2>
              <p className="text-xs text-neutral-400 font-mono-tabular">
                Balance: ${saveData.money.toLocaleString()} · Location: {currentCity}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              gameAudio.playClick();
              onClose();
            }}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-900 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto touch-pan-y p-4 sm:p-5 space-y-5">
          {/* 1. LUXURY DEALERSHIP & GARAGE */}
          {activeTab === 'vehicles' && (
            <>
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-900 rounded-lg w-fit">
                {(
                  [
                    ['all', 'All Fleet'],
                    ['bmw', 'BMW M5'],
                    ['mercedes', 'Mercedes-Benz'],
                    ['audi', 'Audi'],
                    ['bike', 'Bikes'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVehFilter(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      vehFilter === key ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {VEHICLE_CATALOG.filter((v) => vehFilter === 'all' || v.category === vehFilter || (vehFilter === 'bmw' && v.category === 'special')).map((spec) => {
                  const owned = isOwnedVeh(spec.id);
                  const ownedData = getOwnedVeh(spec.id);
                  const locked = Boolean(spec.lockedByMission && !owned);

                  return (
                    <div
                      key={spec.id}
                      className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs text-neutral-400">
                              {spec.brand} · Top Speed {spec.topSpeed} km/h
                            </div>
                            <h3 className="font-display text-base font-semibold text-white mt-0.5">
                              {spec.name}
                            </h3>
                          </div>
                          <span className="font-mono-tabular text-sm font-semibold text-emerald-400 whitespace-nowrap">
                            {owned ? 'Owned' : `$${spec.price.toLocaleString()}`}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-400 mt-2">{spec.description}</p>
                      </div>

                      {owned && ownedData ? (
                        <div className="space-y-3 pt-2 border-t border-neutral-800">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-neutral-400">Custom Paint</span>
                            <div className="flex items-center gap-1.5">
                              {VEHICLE_PAINT_SWATCHES.map((sw) => (
                                <button
                                  key={sw.hex}
                                  type="button"
                                  title={sw.name}
                                  onClick={() => onPaintVehicle(spec.id, sw.hex)}
                                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                                    ownedData.color === sw.hex ? 'border-white scale-110' : 'border-neutral-700'
                                  }`}
                                  style={{ backgroundColor: sw.hex }}
                                />
                              ))}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onSummonVehicle(spec.id);
                              onClose();
                            }}
                            className="w-full py-2 px-4 text-xs font-semibold text-black bg-white rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer"
                          >
                            Deliver Next to Player
                          </button>
                        </div>
                      ) : locked ? (
                        <div className="pt-2 border-t border-neutral-800 text-xs text-amber-400">
                          Complete the Sooryavansham mission to unlock this collector flagship.
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={saveData.money < spec.price}
                          onClick={() => onBuyVehicle(spec.id)}
                          className="w-full py-2 px-4 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-blue-600 hover:bg-blue-500 text-white"
                        >
                          Purchase Vehicle (${spec.price.toLocaleString()})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* 2. PROPERTIES & BUSINESS EMPIRE */}
          {activeTab === 'properties' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PROPERTY_CATALOG.map((prop) => {
                const owned = isOwnedProp(prop.id);
                const activeBiz = saveData.managedBusinesses.includes(prop.id);
                const lvl = saveData.businessLevels[prop.id] ?? 1;
                const currentIncome = Math.round(prop.incomePerTick * (1 + (lvl - 1) * 0.45));
                const upgradeCost = Math.round(prop.price * 0.35 * lvl);

                return (
                  <div
                    key={prop.id}
                    className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-neutral-400">
                            {prop.city} · {prop.category.charAt(0).toUpperCase() + prop.category.slice(1)}
                          </div>
                          <h3 className="font-display text-base font-semibold text-white mt-0.5">
                            {prop.name}
                          </h3>
                        </div>
                        <span className="font-mono-tabular text-sm font-semibold text-emerald-400 whitespace-nowrap">
                          {owned ? `Tier ${lvl}` : `$${prop.price.toLocaleString()}`}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-1.5">{prop.description}</p>
                      <p className="text-xs text-amber-300 font-mono-tabular mt-2">
                        Business Yield: +${currentIncome.toLocaleString()} / 10s
                      </p>
                    </div>

                    {owned ? (
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-800">
                        <button
                          type="button"
                          onClick={() => onToggleBusiness(prop.id)}
                          className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                            activeBiz
                              ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                              : 'bg-neutral-800 text-white hover:bg-neutral-700'
                          }`}
                        >
                          <Briefcase className="w-3.5 h-3.5" />
                          <span>{activeBiz ? 'Business Running' : 'Start Business'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saveData.money < upgradeCost}
                          onClick={() => onUpgradeBusiness(prop.id)}
                          className="py-2 px-3 text-xs font-semibold rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 cursor-pointer"
                        >
                          Upgrade (${upgradeCost.toLocaleString()})
                        </button>
                        <button
                          type="button"
                          onClick={() => onSellProperty(prop.id)}
                          className="py-2 px-3 text-xs font-medium rounded-lg border border-red-500/40 text-red-300 hover:bg-red-950/50 cursor-pointer"
                        >
                          Sell (${Math.round(prop.price * 0.8).toLocaleString()})
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={saveData.money < prop.price}
                        onClick={() => onBuyProperty(prop.id)}
                        className="w-full py-2 px-4 text-xs font-semibold rounded-lg bg-white text-black hover:bg-neutral-200 disabled:opacity-40 cursor-pointer"
                      >
                        Buy Property (${prop.price.toLocaleString()})
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. AIRPORT & RAILWAY TRAVELLING */}
          {activeTab === 'travel' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-1 bg-neutral-900 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setTravelMode('airport')}
                  className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                    travelMode === 'airport' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Plane className="w-4 h-4" />
                  <span>International Airport</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTravelMode('railway')}
                  className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                    travelMode === 'railway' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <TrainFront className="w-4 h-4" />
                  <span>Twin-City Railway</span>
                </button>
              </div>

              {travelMode === 'airport' ? (
                <div className="space-y-4">
                  <div className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-neutral-400">Active Departure Terminal</div>
                      <div className="text-sm font-semibold text-white">
                        {cityFromKey === 'suryapur'
                          ? 'Suryapur International Airport → Devgarh Regional Airport'
                          : 'Devgarh Regional Airport → Suryapur International Airport'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {(['20kg Cabin', '40kg Executive'] as const).map((lug) => (
                        <button
                          key={lug}
                          type="button"
                          onClick={() => setLuggageWeight(lug)}
                          className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                            luggageWeight === lug
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                              : 'border-neutral-700 text-neutral-400'
                          }`}
                        >
                          Luggage: {lug}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { cls: 'Economy Airliner', price: 450, perk: 'Standard boarding & cabin luggage' },
                      { cls: 'Business Class', price: 1200, perk: 'Priority lounge & window view' },
                      { cls: 'Private First Suite', price: 2800, perk: 'VIP tarmac transfer & 40kg baggage' },
                    ].map((ticket) => (
                      <div
                        key={ticket.cls}
                        className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs text-cyan-400">{luggageWeight}</div>
                          <h3 className="font-display text-base font-semibold mt-0.5">{ticket.cls}</h3>
                          <p className="text-xs text-neutral-400 mt-1">{ticket.perk}</p>
                        </div>
                        <button
                          type="button"
                          disabled={saveData.money < ticket.price}
                          onClick={() => {
                            onBookFlight(cityFromKey, ticket.cls, ticket.price);
                            onClose();
                          }}
                          className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-cyan-500 text-black hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
                        >
                          Book Flight (${ticket.price})
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl">
                    <div className="text-xs text-neutral-400">Twin-City Express Corridor</div>
                    <div className="text-sm font-semibold text-white">
                      {cityFromKey === 'suryapur'
                        ? 'Suryapur Central Station → Devgarh Junction Station'
                        : 'Devgarh Junction Station → Suryapur Central Station'}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { cls: 'AC Chair Car', price: 120, perk: 'Panoramic river viaduct view across the twin cities' },
                      { cls: 'Executive Maharaja Coach', price: 360, perk: 'Private sleeper lounge & express boarding' },
                    ].map((ticket) => (
                      <div
                        key={ticket.cls}
                        className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h3 className="font-display text-base font-semibold">{ticket.cls}</h3>
                          <p className="text-xs text-neutral-400 mt-1">{ticket.perk}</p>
                        </div>
                        <button
                          type="button"
                          disabled={saveData.money < ticket.price}
                          onClick={() => {
                            onBookTrain(cityFromKey, ticket.cls, ticket.price);
                            onClose();
                          }}
                          className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-white text-black hover:bg-neutral-200 disabled:opacity-40 cursor-pointer"
                        >
                          Buy Train Ticket (${ticket.price})
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. EQUIPMENT SHOP & CHARACTER CUSTOMIZATION */}
          {activeTab === 'equipment' && (
            <div className="space-y-6">
              {/* Character Appearance */}
              <div className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl space-y-4">
                <h3 className="font-display text-base font-semibold">Character &amp; Clothing Customizer</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <div className="text-neutral-400 mb-2">Skin Tone</div>
                    <div className="flex gap-2">
                      {['#f1c27d', '#d49b72', '#a86b42', '#6f4224'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization({ ...saveData.customization, skinTone: c })
                          }
                          className={`w-6 h-6 rounded-full border cursor-pointer ${
                            saveData.customization.skinTone === c ? 'border-white scale-110' : 'border-neutral-700'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-neutral-400 mb-2">Jacket Color</div>
                    <div className="flex gap-2">
                      {['#1e293b', '#991b1b', '#065f46', '#1d4ed8', '#d97706'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization({ ...saveData.customization, jacketColor: c })
                          }
                          className={`w-6 h-6 rounded-full border cursor-pointer ${
                            saveData.customization.jacketColor === c ? 'border-white scale-110' : 'border-neutral-700'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-neutral-400 mb-2">Pants Color</div>
                    <div className="flex gap-2">
                      {['#0f172a', '#334155', '#78350f', '#1e3a8a'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization({ ...saveData.customization, pantsColor: c })
                          }
                          className={`w-6 h-6 rounded-full border cursor-pointer ${
                            saveData.customization.pantsColor === c ? 'border-white scale-110' : 'border-neutral-700'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-neutral-400 mb-2">Headwear</div>
                    <div className="flex gap-1.5">
                      {(['none', 'cap', 'explorer'] as const).map((hat) => (
                        <button
                          key={hat}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization({ ...saveData.customization, hatStyle: hat })
                          }
                          className={`px-2.5 py-1 rounded border capitalize cursor-pointer ${
                            saveData.customization.hatStyle === hat
                              ? 'bg-white text-black border-white'
                              : 'border-neutral-700 text-neutral-300'
                          }`}
                        >
                          {hat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Adventure Equipment Store */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {EQUIPMENT_CATALOG.map((eq) => {
                  const owned = isOwnedEq(eq.id);
                  const equipKey: keyof PlayerSaveData['equippedItems'] | null =
                    eq.id === 'eq-backpack'
                      ? 'backpack'
                      : eq.id === 'eq-camera'
                        ? 'camera'
                        : eq.id === 'eq-torch'
                          ? 'torch'
                          : eq.id === 'eq-jacket'
                            ? 'jacket'
                            : null;
                  const equipped = equipKey ? saveData.equippedItems[equipKey] : true;

                  return (
                    <div
                      key={eq.id}
                      className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="text-xs text-amber-400">{eq.bonusText}</div>
                            <h4 className="font-display text-base font-semibold mt-0.5">{eq.name}</h4>
                          </div>
                          <span className="font-mono-tabular text-sm font-semibold text-emerald-400">
                            {owned ? 'Owned' : `$${eq.price.toLocaleString()}`}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-400 mt-1.5">{eq.description}</p>
                      </div>

                      {owned ? (
                        equipKey ? (
                          <button
                            type="button"
                            onClick={() => onToggleEquip(equipKey)}
                            className={`w-full py-2 px-4 text-xs font-semibold rounded-lg cursor-pointer ${
                              equipped
                                ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                                : 'bg-neutral-800 text-white hover:bg-neutral-700'
                            }`}
                          >
                            {equipped ? 'Equipped (Click to Unequip)' : 'Equip on Character'}
                          </button>
                        ) : (
                          <div className="text-xs text-emerald-400 flex items-center gap-1.5">
                            <Check className="w-4 h-4" /> Active in Inventory
                          </div>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={saveData.money < eq.price}
                          onClick={() => onBuyEquipment(eq.id)}
                          className="w-full py-2 px-4 text-xs font-semibold rounded-lg bg-white text-black hover:bg-neutral-200 disabled:opacity-40 cursor-pointer"
                        >
                          Buy Equipment (${eq.price.toLocaleString()})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. MISSIONS & SOORYAVANSHAM */}
          {activeTab === 'missions' && (
            <div className="space-y-4">
              {MISSION_CATALOG.map((m) => {
                const isActive = saveData.activeMissionId === m.id;
                const isDone = saveData.completedMissions.includes(m.id);
                const stage = isActive ? m.stages[saveData.activeMissionStage] : m.stages[0];

                return (
                  <div
                    key={m.id}
                    className={`p-5 rounded-xl border ${
                      m.isSooryavansham
                        ? 'bg-neutral-900 border-amber-500/50'
                        : 'bg-neutral-900/70 border-neutral-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-amber-400 font-medium">
                          {m.isSooryavansham && <Sparkles className="w-3.5 h-3.5" />}
                          <span>{m.subtitle}</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-white mt-0.5">{m.title}</h3>
                        <p className="text-xs text-emerald-400 font-mono-tabular mt-1">{m.rewardNote}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectMission(m.id);
                          onClose();
                        }}
                        className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-amber-400 text-black'
                            : 'bg-white text-black hover:bg-neutral-200'
                        }`}
                      >
                        {isActive ? 'Currently Tracking' : isDone ? 'Replay Mission' : 'Start Mission'}
                      </button>
                    </div>

                    {stage && (
                      <div className="mt-3 pt-3 border-t border-neutral-800 text-xs text-neutral-300">
                        <span className="font-semibold text-white">
                          {isActive ? `Stage ${saveData.activeMissionStage + 1}/${m.stages.length}: ` : 'Objective: '}
                          {stage.title}
                        </span>
                        <p className="text-neutral-400 mt-0.5">{stage.description}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 6. SETTINGS & PAUSE MENU */}
          {(activeTab === 'settings' || activeTab === 'pause') && (
            <div className="space-y-5">
              {activeTab === 'pause' && (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 min-w-[160px] flex items-center justify-center gap-2 py-3 px-5 bg-white text-black font-semibold text-sm rounded-lg hover:bg-neutral-200 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-black" />
                    <span>Resume Game</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExitToTitle}
                    className="flex items-center justify-center gap-2 py-3 px-5 bg-neutral-900 border border-neutral-700 text-white font-semibold text-sm rounded-lg hover:bg-neutral-800 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Save &amp; Return to Title</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Audio */}
                <div className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl space-y-3">
                  <h3 className="font-display text-sm font-semibold text-white">Sound &amp; Audio</h3>
                  {(
                    [
                      ['masterVolume', 'Master Volume'],
                      ['musicVolume', 'Music Volume'],
                      ['sfxVolume', 'Engine & SFX Volume'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs text-neutral-400">
                        <span>{label}</span>
                        <span className="font-mono-tabular">{Math.round(settings[key] * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings[key]}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, [key]: Number(e.target.value) })
                        }
                        className="w-full accent-white"
                      />
                    </div>
                  ))}
                </div>

                {/* Graphics & Controls */}
                <div className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl space-y-3">
                  <h3 className="font-display text-sm font-semibold text-white">Graphics &amp; Controls</h3>
                  <div>
                    <div className="text-xs text-neutral-400 mb-1.5">Graphics Quality</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['low', 'medium', 'high'] as const).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                          className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                            settings.graphicsQuality === q
                              ? 'bg-white text-black'
                              : 'bg-neutral-800 text-neutral-300'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-neutral-400 mb-1.5">Weather Condition</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['clear', 'rain', 'fog', 'sunset'] as WeatherType[]).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, weather: w })}
                          className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                            settings.weather === w
                              ? 'bg-white text-black'
                              : 'bg-neutral-800 text-neutral-300'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-neutral-400 mb-1.5">Time of Day Jump</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        ['Dawn', 0.27],
                        ['Noon', 0.5],
                        ['Dusk', 0.74],
                        ['Night', 0.96],
                      ].map(([lbl, val]) => (
                        <button
                          key={String(lbl)}
                          type="button"
                          onClick={() => onTimePreset(Number(val))}
                          className="py-1.5 text-xs font-medium rounded-md bg-neutral-800 text-neutral-200 hover:bg-neutral-700 cursor-pointer"
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-neutral-400 mb-1.5">Controls Overlay</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['auto', 'touch', 'desktop'] as const).map((cs) => (
                        <button
                          key={cs}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, controlScheme: cs })}
                          className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                            settings.controlScheme === cs
                              ? 'bg-white text-black'
                              : 'bg-neutral-800 text-neutral-300'
                          }`}
                        >
                          {cs}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* PC Controls Quick Reference */}
              <div className="p-4 bg-neutral-900/50 border border-neutral-800 rounded-xl text-xs text-neutral-400">
                <span className="text-white font-semibold">PC Controls:</span> WASD / Arrows to Move &amp; Drive · Shift Sprint / Boost · Space Jump / Handbrake · Mouse Drag Rotate Camera · E / F Enter Vehicle or Interact · L Headlights · Q / Z Indicators · H Horn · C Camera Angle · Esc Pause
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
