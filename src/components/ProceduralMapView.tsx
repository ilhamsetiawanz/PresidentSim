import React, { useEffect, useRef, useState } from 'react';
import { Hammer, MapPin } from 'lucide-react';
import { PROVINCE_PROJECTS } from '../core/data';
import type { CareerTier, ProceduralMap, ProvinceProjectType, ProvinceRole } from '../core/types';

interface ProceduralMapViewProps {
  map: ProceduralMap;
  selectedProvinceId: string | null;
  homeProvinceId?: string;
  careerTier?: CareerTier;
  onSelectProvince: (id: string) => void;
  onBuildProject?: (provinceId: string, projectType: ProvinceProjectType) => string | undefined;
  compact?: boolean;
}

const ROLE_LABELS: Record<ProvinceRole, string> = {
  capital: 'Ibu Kota',
  industrial: 'Industri',
  agrarian: 'Pangan',
  port: 'Pelabuhan',
  mining: 'Tambang',
  border: 'Perbatasan',
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export const ProceduralMapView: React.FC<ProceduralMapViewProps> = ({
  map,
  selectedProvinceId,
  homeProvinceId,
  careerTier = 4,
  onSelectProvince,
  onBuildProject,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const selectedProv = map.provinces.find((p) => p.id === selectedProvinceId) ?? map.provinces[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 6;
    canvas.width = map.width * scale;
    canvas.height = map.height * scale;
    ctx.imageSmoothingEnabled = false;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const idx = y * map.width + x;
        const pIdx = map.grid[idx];
        const elev = map.terrain[idx];

        if (pIdx < 0) {
          ctx.fillStyle = (x + y) % 7 === 0 ? '#0f2942' : '#0b1e33';
          ctx.fillRect(x * scale, y * scale, scale, scale);
          continue;
        }

        const prov = map.provinces[pIdx];
        const isSelected = prov.id === selectedProv.id;
        const [r, g, b] = hexToRgb(prov.color);

        const unrestRatio = Math.max(0, (prov.unrest - 45) / 55);
        const rr = Math.round(r * (1 - unrestRatio * 0.65) + 239 * unrestRatio * 0.65);
        const gg = Math.round(g * (1 - unrestRatio * 0.65) + 50 * unrestRatio * 0.65);
        const bb = Math.round(b * (1 - unrestRatio * 0.65) + 50 * unrestRatio * 0.65);

        const shade = elev === 3 ? 1.12 : elev === 1 ? 0.88 : 1.0;
        const dimForLocked = careerTier <= 2 && homeProvinceId && prov.id !== homeProvinceId ? 0.65 : 1;
        const fr = Math.min(255, Math.round(rr * shade * dimForLocked));
        const fg = Math.min(255, Math.round(gg * shade * dimForLocked));
        const fb = Math.min(255, Math.round(bb * shade * dimForLocked));

        ctx.fillStyle = `rgb(${fr}, ${fg}, ${fb})`;
        ctx.fillRect(x * scale, y * scale, scale, scale);

        const left = x > 0 ? map.grid[idx - 1] : -1;
        const up = y > 0 ? map.grid[idx - map.width] : -1;
        if (left !== pIdx || up !== pIdx) {
          ctx.fillStyle = isSelected ? '#fef08a' : 'rgba(15, 23, 42, 0.72)';
          ctx.fillRect(x * scale, y * scale, scale, 1.5);
          if (left !== pIdx) {
            ctx.fillRect(x * scale, y * scale, 1.5, scale);
          }
        }
      }
    }

    for (const prov of map.provinces) {
      const cx = prov.centerX * scale;
      const cy = prov.centerY * scale;
      const isSelected = prov.id === selectedProv.id;
      const isHome = prov.id === homeProvinceId;

      ctx.fillStyle = isSelected ? '#fde047' : '#0f172a';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle =
        prov.unrest >= 70
          ? '#ef4444'
          : isHome
          ? '#38bdf8'
          : prov.role === 'capital'
          ? '#f59e0b'
          : '#f8fafc';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
    }
  }, [map, selectedProv.id, homeProvinceId, careerTier]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - rect.left) / rect.width) * map.width);
    const gy = Math.floor(((e.clientY - rect.top) / rect.height) * map.height);
    if (gx < 0 || gx >= map.width || gy < 0 || gy >= map.height) return;
    const pIdx = map.grid[gy * map.width + gx];
    if (pIdx >= 0 && map.provinces[pIdx]) {
      setBuildError(null);
      onSelectProvince(map.provinces[pIdx].id);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 shadow-inner">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="pixelated block w-full cursor-pointer"
        />
        <div className="pointer-events-none absolute top-2 left-2 rounded bg-slate-950/80 px-2 py-0.5 font-mono text-[11px] text-slate-300 border border-slate-700">
          SEED #{map.seed}
        </div>
        <div className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-2 rounded bg-slate-950/85 px-2 py-1 text-[10px] text-slate-300 border border-slate-700">
          <span className="inline-block h-2 w-2 bg-sky-400" /> Wilayahmu
          <span className="inline-block h-2 w-2 bg-amber-400" /> Ibu Kota
          <span className="inline-block h-2 w-2 bg-red-500" /> Unrest Tinggi
        </div>
      </div>

      {!compact && (
        <>
          <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 rounded-sm"
                    style={{ backgroundColor: selectedProv.color }}
                  />
                  <h4 className="font-semibold text-slate-100">{selectedProv.name}</h4>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                    {ROLE_LABELS[selectedProv.role]}
                  </span>
                  {selectedProv.id === homeProvinceId && (
                    <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                      <MapPin className="h-2.5 w-2.5" /> Wilayah Asal
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  GDP Lokal: +{selectedProv.gdpOutput} · Infra Lv.{selectedProv.infrastructureLevel ?? 1}/5 · Tetangga: {selectedProv.neighbors.length}
                </p>
              </div>
              <div className="flex gap-3 text-right">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Dukungan</div>
                  <div className="font-mono text-sm font-bold text-emerald-400">
                    {selectedProv.support}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Unrest</div>
                  <div
                    className={`font-mono text-sm font-bold ${
                      selectedProv.unrest >= 70
                        ? 'text-red-400'
                        : selectedProv.unrest >= 45
                        ? 'text-amber-400'
                        : 'text-sky-300'
                    }`}
                  >
                    {selectedProv.unrest}%
                  </div>
                </div>
              </div>
            </div>

            {onBuildProject && (
              <div className="border-t border-slate-800 pt-2.5 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 font-semibold text-amber-300">
                    <Hammer className="h-3.5 w-3.5" /> Bangun Proyek Wilayah di {selectedProv.name}
                  </span>
                  {careerTier <= 2 && selectedProv.id !== homeProvinceId && (
                    <span className="text-rose-400">Di luar yurisdiksi (Butuh Gubernur/Presiden)</span>
                  )}
                </div>
                {buildError && <div className="text-xs text-rose-400">{buildError}</div>}
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(PROVINCE_PROJECTS) as ProvinceProjectType[]).map((ptype) => {
                    const p = PROVINCE_PROJECTS[ptype];
                    const built = selectedProv.projectsBuilt?.includes(ptype);
                    const outOfJurisdiction = careerTier <= 2 && selectedProv.id !== homeProvinceId;
                    return (
                      <button
                        key={ptype}
                        type="button"
                        disabled={built || outOfJurisdiction}
                        onClick={() => {
                          const err = onBuildProject(selectedProv.id, ptype);
                          setBuildError(err ?? null);
                        }}
                        className={`rounded-lg border p-2 text-left text-[11px] transition ${
                          built
                            ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
                            : outOfJurisdiction
                            ? 'border-slate-800 bg-slate-950/40 text-slate-600 cursor-not-allowed'
                            : 'border-slate-700 bg-slate-950/80 text-slate-200 hover:border-amber-400'
                        }`}
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{p.label}</span>
                          <span className="font-mono text-amber-300">
                            {built ? 'Selesai' : `-${p.cost}M`}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {map.provinces.map((p) => {
              const active = p.id === selectedProv.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setBuildError(null);
                    onSelectProvince(p.id);
                  }}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/10 text-amber-200'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="truncate font-medium">
                    {p.id === homeProvinceId ? '★ ' : ''}
                    {p.name}
                  </span>
                  <span
                    className={`ml-1 font-mono text-[11px] ${
                      p.unrest >= 70 ? 'text-red-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {p.unrest}%
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
