import React, { useEffect, useRef } from 'react';
import { WorldHudTelemetry } from '../types/game';

interface MiniMapProps {
  hud: WorldHudTelemetry;
}

export const MiniMap: React.FC<MiniMapProps> = ({ hud }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background land
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // World bounds mapped: x [-280..280] -> [0..w], z [-180..180] -> [0..h]
    const mapX = (wx: number) => ((wx + 280) / 560) * w;
    const mapZ = (wz: number) => ((wz + 180) / 360) * h;

    // River
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(mapX(-44), 0, mapX(44) - mapX(-44), h);

    // Roads
    ctx.fillStyle = '#475569';
    // Main Ave + Highway Bridge
    ctx.fillRect(mapX(-260), mapZ(-6), mapX(260) - mapX(-260), mapZ(6) - mapZ(-6));
    // Railway line
    ctx.fillStyle = '#78350f';
    ctx.fillRect(mapX(-260), mapZ(-104), mapX(260) - mapX(-260), 3);

    // City grid lines
    ctx.fillStyle = '#334155';
    [-168, 168].forEach((cx) => {
      ctx.fillRect(mapX(cx - 90), mapZ(-70), mapX(cx + 90) - mapX(cx - 90), 2);
      ctx.fillRect(mapX(cx - 90), mapZ(68), mapX(cx + 90) - mapX(cx - 90), 2);
    });
    [-225, -155, -95, 95, 155, 225].forEach((rx) => {
      ctx.fillRect(mapX(rx), mapZ(-75), 2, mapZ(75) - mapZ(-75));
    });

    // Airports
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(mapX(-245), mapZ(132), 28, 4);
    ctx.fillRect(mapX(165), mapZ(132), 28, 4);

    // Vehicles
    hud.minimapVehicles.forEach((v) => {
      if (v.isPlayerVehicle) return;
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(mapX(v.x) - 1.5, mapZ(v.z) - 1.5, 3, 3);
    });

    // Active Mission Objective Marker
    if (hud.missionMarker) {
      const mx = mapX(hud.missionMarker.x);
      const mz = mapZ(hud.missionMarker.z);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, mz, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(mx, mz, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Marker with directional cone
    const px = mapX(hud.playerX);
    const pz = mapZ(hud.playerZ);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 5.5);
    ctx.lineTo(-4, -4);
    ctx.lineTo(4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud]);

  return (
    <div className="bg-neutral-950/90 border border-neutral-800 rounded-lg p-1.5 shadow-lg">
      <canvas ref={canvasRef} width={156} height={100} className="rounded block w-[112px] h-[72px] sm:w-[156px] sm:h-[100px]" />
      <div className="flex items-center justify-between text-[10px] text-neutral-400 px-1 pt-1 font-mono-tabular">
        <span>Suryapur</span>
        <span className="text-neutral-200">{hud.cityName === 'Grand Highway Bridge' ? 'Bridge' : hud.cityName.split(' ')[0]}</span>
        <span>Devgarh</span>
      </div>
    </div>
  );
};
