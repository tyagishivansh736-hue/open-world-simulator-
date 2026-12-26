export type WeatherType = 'clear' | 'rain' | 'fog' | 'sunset';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ControlScheme = 'auto' | 'touch' | 'desktop';
export type CameraMode = 'chase' | 'far' | 'hood';

export type VehicleCategory = 'bmw' | 'mercedes' | 'audi' | 'bike' | 'special';

export interface VehicleSpec {
  id: string;
  brand: 'BMW' | 'Mercedes-Benz' | 'Audi' | 'Ducati' | 'Heritage';
  name: string;
  category: VehicleCategory;
  type: 'sedan' | 'suv' | 'coupe' | 'bike';
  price: number;
  topSpeed: number; // km/h equivalent
  accel: number;
  handling: number;
  defaultColor: string;
  description: string;
  lockedByMission?: string;
}

export interface OwnedVehicle {
  specId: string;
  color: string;
  plate: string;
}

export interface PropertySpec {
  id: string;
  name: string;
  category: 'house' | 'apartment' | 'villa' | 'office' | 'showroom' | 'commercial' | 'garage';
  city: 'Suryapur Metro' | 'Devgarh Harbour';
  price: number;
  incomePerTick: number; // passive income earned every 10s when managed as business or rented
  description: string;
  x: number;
  z: number;
}

export interface EquipmentSpec {
  id: string;
  name: string;
  category: 'clothing' | 'backpack' | 'camera' | 'torch' | 'gear';
  price: number;
  description: string;
  bonusText: string;
}

export interface CharacterCustomization {
  name: string;
  skinTone: string;
  jacketColor: string;
  pantsColor: string;
  hairColor: string;
  hatStyle: 'none' | 'cap' | 'explorer';
}

export interface MissionStage {
  title: string;
  description: string;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  rewardText?: string;
}

export interface MissionSpec {
  id: string;
  title: string;
  subtitle: string;
  isSooryavansham?: boolean;
  rewardCash: number;
  rewardNote: string;
  stages: MissionStage[];
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  graphicsQuality: GraphicsQuality;
  dayNightSpeed: number; // 0 = paused, 1 = normal, 3 = fast
  weather: WeatherType;
  controlScheme: ControlScheme;
  cameraSensitivity: number;
}

export interface UserSession {
  mode: 'guest' | 'google';
  displayName: string;
  email?: string;
}

export interface PlayerSaveData {
  money: number;
  ownedVehicles: OwnedVehicle[];
  activeVehicleSpecId: string;
  ownedProperties: string[];
  managedBusinesses: string[]; // property IDs actively running as businesses
  businessLevels: Record<string, number>;
  ownedEquipment: string[];
  equippedItems: {
    backpack: boolean;
    camera: boolean;
    torch: boolean;
    jacket: boolean;
  };
  customization: CharacterCustomization;
  completedMissions: string[];
  activeMissionId: string | null;
  activeMissionStage: number;
  totalDistanceKm: number;
  flightsTaken: number;
  trainTripsTaken: number;
}

export interface WorldHudTelemetry {
  speedKmh: number;
  inVehicle: boolean;
  vehicleName: string;
  headlightsOn: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  doorOpen: boolean;
  cityName: 'Suryapur Metro' | 'Grand Highway Bridge' | 'Devgarh Harbour' | 'Countryside';
  timeOfDayLabel: string;
  timeNormalized: number; // 0..1 (0.25 = sunrise, 0.5 = noon, 0.75 = sunset, 0 = midnight)
  playerX: number;
  playerZ: number;
  playerYaw: number;
  nearbyPrompt: {
    type: 'vehicle' | 'property' | 'dealership' | 'equipment' | 'airport' | 'railway' | 'mission' | 'door' | 'crate';
    id: string;
    label: string;
    sublabel: string;
  } | null;
  missionMarker: {
    x: number;
    z: number;
    label: string;
    distanceM: number;
  } | null;
  cinematicState: {
    active: boolean;
    title: string;
    subtitle: string;
    kind: 'flight' | 'train' | 'sooryavansham' | null;
  };
  minimapVehicles: Array<{ x: number; z: number; isPlayerVehicle: boolean }>;
  fps: number;
}

export const VEHICLE_CATALOG: VehicleSpec[] = [
  {
    id: 'bmw-m5-cs',
    brand: 'BMW',
    name: 'BMW M5 Competition',
    category: 'bmw',
    type: 'sedan',
    price: 115000,
    topSpeed: 245,
    accel: 34,
    handling: 3.1,
    defaultColor: '#1d4ed8',
    description: 'Twin-turbo V8 executive sports sedan with carbon aero, quad exhaust, and laser headlights.',
  },
  {
    id: 'bmw-m5-touring',
    brand: 'BMW',
    name: 'BMW M5 Touring Heritage',
    category: 'bmw',
    type: 'sedan',
    price: 132000,
    topSpeed: 238,
    accel: 31,
    handling: 2.9,
    defaultColor: '#065f46',
    description: 'Long-roof performance icon built for high-speed grand touring across both cities.',
  },
  {
    id: 'merc-s580',
    brand: 'Mercedes-Benz',
    name: 'Mercedes-Benz S 580 Maybach Line',
    category: 'mercedes',
    type: 'sedan',
    price: 148000,
    topSpeed: 230,
    accel: 28,
    handling: 2.7,
    defaultColor: '#18181b',
    description: 'Flagship luxury saloon with whisper-quiet cabin, illuminated grille, and plush suspension.',
  },
  {
    id: 'merc-g63',
    brand: 'Mercedes-Benz',
    name: 'Mercedes-Benz G 63 AMG SUV',
    category: 'mercedes',
    type: 'suv',
    price: 185000,
    topSpeed: 215,
    accel: 29,
    handling: 2.5,
    defaultColor: '#e2e8f0',
    description: 'Commanding luxury off-road SUV with side exhausts, tall stance, and rugged countryside grip.',
  },
  {
    id: 'audi-rs7',
    brand: 'Audi',
    name: 'Audi RS7 Sportback',
    category: 'audi',
    type: 'sedan',
    price: 128000,
    topSpeed: 250,
    accel: 35,
    handling: 3.2,
    defaultColor: '#64748b',
    description: 'Sculpted quattro performance fastback with matrix LED blades and razor-sharp cornering.',
  },
  {
    id: 'audi-r8',
    brand: 'Audi',
    name: 'Audi R8 V10 Performance',
    category: 'audi',
    type: 'coupe',
    price: 210000,
    topSpeed: 275,
    accel: 40,
    handling: 3.5,
    defaultColor: '#dc2626',
    description: 'Mid-engine V10 supercar built for the Grand Highway Bridge and airport expressway.',
  },
  {
    id: 'superbike-v4',
    brand: 'Ducati',
    name: 'Apex V4 Superbike',
    category: 'bike',
    type: 'bike',
    price: 38000,
    topSpeed: 260,
    accel: 42,
    handling: 3.9,
    defaultColor: '#ea580c',
    description: 'Agile two-wheel sport motorcycle with dynamic lean physics and nimble city lane filtering.',
  },
  {
    id: 'sooryavansham-royal',
    brand: 'Heritage',
    name: 'Sooryavansham Sovereign Gold',
    category: 'special',
    type: 'sedan',
    price: 250000,
    topSpeed: 255,
    accel: 36,
    handling: 3.3,
    defaultColor: '#d97706',
    description: 'Bespoke ceremonial gold-and-obsidian flagship awarded during the Sooryavansham saga.',
    lockedByMission: 'sooryavansham',
  },
];

export const PROPERTY_CATALOG: PropertySpec[] = [
  {
    id: 'prop-suryapur-apt',
    name: 'Skyline Residency Apartment',
    category: 'apartment',
    city: 'Suryapur Metro',
    price: 85000,
    incomePerTick: 450,
    description: 'High-rise glass apartment overlooking Suryapur Central Park.',
    x: -170,
    z: -48,
  },
  {
    id: 'prop-suryapur-office',
    name: 'Tyagi Corporate Tower Office',
    category: 'office',
    city: 'Suryapur Metro',
    price: 165000,
    incomePerTick: 950,
    description: 'Commercial office floor generating steady enterprise consulting revenue.',
    x: -135,
    z: 38,
  },
  {
    id: 'prop-suryapur-showroom',
    name: 'Apex Luxury Auto Showroom',
    category: 'showroom',
    city: 'Suryapur Metro',
    price: 240000,
    incomePerTick: 1450,
    description: 'Flagship BMW, Mercedes & Audi dealership franchise with high-margin sales.',
    x: -190,
    z: 42,
  },
  {
    id: 'prop-suryapur-garage',
    name: 'Metro Customs & Garage',
    category: 'garage',
    city: 'Suryapur Metro',
    price: 60000,
    incomePerTick: 320,
    description: 'Private 6-bay tuning garage for your luxury fleet.',
    x: -220,
    z: -10,
  },
  {
    id: 'prop-devgarh-house',
    name: 'Riverside Terrace House',
    category: 'house',
    city: 'Devgarh Harbour',
    price: 95000,
    incomePerTick: 520,
    description: 'Quiet modern home along the eastern riverbank near Devgarh bridge.',
    x: 118,
    z: -52,
  },
  {
    id: 'prop-devgarh-commercial',
    name: 'Harbour Trade & Café Plaza',
    category: 'commercial',
    city: 'Devgarh Harbour',
    price: 145000,
    incomePerTick: 840,
    description: 'Bustling retail hub catering to train and airport travellers.',
    x: 165,
    z: 35,
  },
  {
    id: 'prop-devgarh-villa',
    name: 'Sooryavansham Hilltop Villa',
    category: 'villa',
    city: 'Devgarh Harbour',
    price: 340000,
    incomePerTick: 2100,
    description: 'Grand estate villa with manicured lawns, courtyard, and private helipad view.',
    x: 215,
    z: -62,
  },
];

export const EQUIPMENT_CATALOG: EquipmentSpec[] = [
  {
    id: 'eq-jacket',
    name: 'Alpine Explorer Jacket',
    category: 'clothing',
    price: 2400,
    description: 'Weatherproof touring shell tailored for mountain passes and rainy nights.',
    bonusText: '+12% Sprint Endurance',
  },
  {
    id: 'eq-backpack',
    name: 'Expedition Tactical Backpack',
    category: 'backpack',
    price: 1800,
    description: 'Multi-compartment carbon-weave pack visibly worn on your character.',
    bonusText: 'Carry Field Gear & Crates',
  },
  {
    id: 'eq-camera',
    name: 'Pro Mirrorless Field Camera',
    category: 'camera',
    price: 4200,
    description: 'Capture high-resolution scenic shots and complete Photo Expedition missions.',
    bonusText: 'Unlocks Photo Rewards',
  },
  {
    id: 'eq-torch',
    name: 'High-Lumen Tactical Torch',
    category: 'torch',
    price: 1200,
    description: 'Projects a real 3D flashlight beam ahead of your character during night exploration.',
    bonusText: 'Real 3D Night Beam',
  },
  {
    id: 'eq-compass',
    name: 'Titanium Chrono & Rangefinder',
    category: 'gear',
    price: 3100,
    description: 'Precision field navigation kit for countryside trails and bridge crossings.',
    bonusText: '+10% Mission Cash Bonus',
  },
];

export const MISSION_CATALOG: MissionSpec[] = [
  {
    id: 'sooryavansham',
    title: 'Sooryavansham: Legacy of the Twin Cities',
    subtitle: 'Special Cinematic Adventure',
    isSooryavansham: true,
    rewardCash: 150000,
    rewardNote: 'Unlocks Sooryavansham Sovereign Gold Sedan + $150,000',
    stages: [
      {
        title: 'Chapter I — The Patriarch’s Summons',
        description:
          'Head to the Suryapur Heritage Mansion in Suryapur Metro to collect the Royal Estate Charter.',
        targetX: -205,
        targetZ: -85,
        targetLabel: 'Suryapur Heritage Mansion',
      },
      {
        title: 'Chapter II — Crossing the Grand Span',
        description:
          'Board the Sooryavansham Sovereign Gold Sedan and drive across the Grand Highway Bridge toward Devgarh.',
        targetX: 0,
        targetZ: 0,
        targetLabel: 'Grand Highway Bridge Center',
      },
      {
        title: 'Chapter III — Dawn at Devgarh Pavilion',
        description:
          'Arrive at the Sooryavansham Estate Pavilion in Devgarh Harbour to restore the family legacy.',
        targetX: 215,
        targetZ: -62,
        targetLabel: 'Sooryavansham Estate Pavilion',
      },
    ],
  },
  {
    id: 'vip-airport-run',
    title: 'VIP International Terminal Transfer',
    subtitle: 'Executive Chauffeur Mission',
    rewardCash: 28000,
    rewardNote: '+$28,000 Chauffeur Payout',
    stages: [
      {
        title: 'Pick up Executive at Suryapur Tower',
        description: 'Drive or walk to Tyagi Corporate Tower in Suryapur Metro.',
        targetX: -135,
        targetZ: 38,
        targetLabel: 'Tyagi Corporate Tower',
      },
      {
        title: 'Deliver to Suryapur International Airport',
        description: 'Escort the VIP guest to the main International Terminal departure gate.',
        targetX: -215,
        targetZ: 118,
        targetLabel: 'Suryapur Airport Terminal',
      },
    ],
  },
  {
    id: 'scenic-expedition',
    title: 'Twin-City Mountain & Bridge Survey',
    subtitle: 'Exploration & Photography',
    rewardCash: 22000,
    rewardNote: '+$22,000 Exploration Grant',
    stages: [
      {
        title: 'Survey Suryapur Central Park',
        description: 'Inspect the green central park plaza in Suryapur Metro.',
        targetX: -145,
        targetZ: -12,
        targetLabel: 'Suryapur Central Park',
      },
      {
        title: 'Inspect Devgarh Railway Station',
        description: 'Cross the river and reach the Devgarh Railway concourse.',
        targetX: 155,
        targetZ: -102,
        targetLabel: 'Devgarh Railway Station',
      },
    ],
  },
  {
    id: 'luxury-delivery',
    title: 'Showroom Fleet Express',
    subtitle: 'Automotive Logistics',
    rewardCash: 35000,
    rewardNote: '+$35,000 Dealership Commission',
    stages: [
      {
        title: 'Collect Keys at Apex Showroom',
        description: 'Visit the Apex Luxury Auto Showroom in Suryapur Metro.',
        targetX: -190,
        targetZ: 42,
        targetLabel: 'Apex Auto Showroom',
      },
      {
        title: 'Deliver to Harbour Trade Plaza',
        description: 'Cross the highway bridge and deliver the vehicle order to Devgarh Harbour.',
        targetX: 165,
        targetZ: 35,
        targetLabel: 'Harbour Trade Plaza',
      },
    ],
  },
];

export const VEHICLE_PAINT_SWATCHES = [
  { name: 'Sapphire Blue', hex: '#1d4ed8' },
  { name: 'Obsidian Black', hex: '#141418' },
  { name: 'Alabaster Pearl', hex: '#f1f5f9' },
  { name: 'Crimson Rosso', hex: '#dc2626' },
  { name: 'British Racing Green', hex: '#065f46' },
  { name: 'Titanium Silver', hex: '#64748b' },
  { name: 'Sovereign Gold', hex: '#d97706' },
  { name: 'Midnight Violet', hex: '#4c1d95' },
];
