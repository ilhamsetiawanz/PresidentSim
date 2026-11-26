import React, { useEffect, useRef } from 'react';
import { Application, Container, Graphics } from 'pixi.js';
import type { AvatarConfig, DayOfWeek, FlagConfig, OfficeTier } from '../core/types';

interface PixelOfficeCanvasProps {
  avatar: AvatarConfig;
  age: number;
  flag: FlagConfig;
  day: DayOfWeek;
  stress: number;
  approval: number;
  avgUnrest: number;
  officeTier: OfficeTier;
  isLiveBroadcast: boolean;
}

/**
 * PixiJS v8 2D Pixel Diorama that evolves across all 4 career tiers
 * (Balai Desa -> Balai Kota -> Gedung Gubernur -> Istana Presiden) and shows aging hair.
 */
export const PixelOfficeCanvas: React.FC<PixelOfficeCanvasProps> = ({
  avatar,
  age,
  flag,
  day,
  stress,
  approval,
  avgUnrest,
  officeTier,
  isLiveBroadcast,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    avatar,
    age,
    flag,
    day,
    stress,
    approval,
    avgUnrest,
    officeTier,
    isLiveBroadcast,
  });
  stateRef.current = { avatar, age, flag, day, stress, approval, avgUnrest, officeTier, isLiveBroadcast };

  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let destroyed = false;
    let app: Application | null = null;
    const host = hostRef.current;
    if (!host) return;

    const initPixi = async () => {
      const instance = new Application();
      await instance.init({
        background: '#0b1220',
        resizeTo: host,
        antialias: false,
        roundPixels: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
      });

      if (destroyed) {
        instance.destroy(true, { children: true });
        return;
      }

      app = instance;
      host.innerHTML = '';
      instance.canvas.className = 'pixelated block w-full h-full';
      host.appendChild(instance.canvas);
      Object.assign(window, { app: instance });

      const world = new Container();
      const roomLayer = new Container();
      const actorLayer = new Container();
      const fxLayer = new Container();
      world.addChild(roomLayer, actorLayer, fxLayer);
      instance.stage.addChild(world);

      const roomGfx = new Graphics();
      const presidentGfx = new Graphics();
      const fxGfx = new Graphics();
      roomLayer.addChild(roomGfx);
      actorLayer.addChild(presidentGfx);
      fxLayer.addChild(fxGfx);

      const fitWorldToScreen = () => {
        const W = 160;
        const H = 90;
        const scale = Math.min(instance.screen.width / W, instance.screen.height / H);
        world.scale.set(scale);
        world.position.set(
          Math.floor((instance.screen.width - W * scale) / 2),
          Math.floor((instance.screen.height - H * scale) / 2)
        );
      };

      const drawScene = () => {
        const s = stateRef.current;
        const W = 160;
        fitWorldToScreen();

        roomGfx.clear();

        // Wall & floor palette evolves with OfficeTier 1..4
        const wallColor =
          s.officeTier === 4
            ? '#1e293b'
            : s.officeTier === 3
            ? '#1b263b'
            : s.officeTier === 2
            ? '#172033'
            : '#27201a'; // warm wood-plaster for Balai Desa
        const trimColor =
          s.officeTier === 4
            ? '#d97706'
            : s.officeTier === 3
            ? '#b45309'
            : s.officeTier === 2
            ? '#475569'
            : '#574232';
        const floorColor = s.officeTier >= 3 ? '#3b1d14' : s.officeTier === 2 ? '#261a14' : '#33261b';

        roomGfx.rect(0, 0, W, 62).fill(wallColor);
        roomGfx.rect(0, 56, W, 6).fill(trimColor);
        roomGfx.rect(0, 62, W, 28).fill(floorColor);

        // Carpet for Tier 2+
        if (s.officeTier >= 2) {
          roomGfx
            .rect(28, 66, 104, 18)
            .fill(s.officeTier === 4 ? '#7f1d1d' : s.officeTier === 3 ? '#312e81' : '#1e3a8a');
          roomGfx
            .rect(30, 68, 100, 14)
            .fill(s.officeTier === 4 ? '#991b1b' : s.officeTier === 3 ? '#3730a3' : '#1d4ed8');
        } else {
          // Simple woven mat for Balai Desa
          roomGfx.rect(44, 68, 72, 12).fill('#654321');
          roomGfx.rect(46, 70, 68, 8).fill('#785230');
        }

        // Window showing sky & rural trees (Tier 1) or city skyline (Tier 2+)
        const skyColor =
          s.avgUnrest >= 70
            ? '#7f1d1d'
            : s.day >= 6
            ? '#1e1b4b'
            : s.day === 5
            ? '#9a3412'
            : '#0284c7';
        roomGfx.rect(14, 12, 42, 28).fill('#334155');
        roomGfx.rect(16, 14, 38, 24).fill(skyColor);
        if (s.officeTier === 1) {
          // Green hills & trees outside Balai Desa
          roomGfx.rect(16, 30, 38, 8).fill('#166534');
          roomGfx.rect(22, 24, 6, 8).fill('#15803d');
          roomGfx.rect(40, 25, 8, 7).fill('#14532d');
        } else {
          roomGfx.rect(18, 26, 6, 12).fill('#0f172a');
          roomGfx.rect(26, 22, 8, 16).fill('#1e293b');
          roomGfx.rect(36, 25, 7, 13).fill('#0f172a');
          roomGfx.rect(45, 28, 7, 10).fill('#1e293b');
        }
        roomGfx.rect(34, 14, 2, 24).fill('#334155');
        roomGfx.rect(16, 25, 38, 2).fill('#334155');

        // National Flag (Tier 2+) or Village Notice Board (Tier 1)
        if (s.officeTier >= 2) {
          roomGfx.rect(64, 14, 2, 46).fill('#cbd5e1');
          roomGfx.rect(66, 15, 18, 6).fill(s.flag.primaryColor);
          roomGfx.rect(66, 21, 18, 6).fill(s.flag.secondaryColor);
        } else {
          roomGfx.rect(64, 18, 20, 16).fill('#78350f');
          roomGfx.rect(66, 20, 16, 12).fill('#14532d');
          roomGfx.rect(68, 23, 10, 2).fill('#fef3c7');
          roomGfx.rect(68, 27, 8, 2).fill('#fde68a');
        }

        // Right Wall Monitor / Chalkboard
        roomGfx.rect(108, 14, 38, 24).fill('#0f172a');
        roomGfx
          .rect(110, 16, 34, 20)
          .fill(s.isLiveBroadcast ? '#dc2626' : s.officeTier === 1 ? '#1e293b' : '#0f766e');
        roomGfx.rect(113, 19, 14, 3).fill('#f8fafc');
        roomGfx.rect(113, 24, 26, 2).fill('#cbd5e1');
        roomGfx.rect(113, 28, 20, 2).fill('#94a3b8');

        // Bookshelf (Tier 3+)
        if (s.officeTier >= 3) {
          roomGfx.rect(88, 22, 16, 38).fill('#451a03');
          roomGfx.rect(90, 25, 12, 4).fill('#ef4444');
          roomGfx.rect(90, 32, 12, 4).fill('#3b82f6');
          roomGfx.rect(90, 39, 12, 4).fill('#f59e0b');
        }

        // Desk vs Podium
        if (s.isLiveBroadcast) {
          roomGfx.rect(24, 52, 10, 7).fill('#334155');
          roomGfx.rect(34, 54, 4, 3).fill('#94a3b8');
          roomGfx.rect(28, 59, 2, 13).fill('#475569');
          roomGfx.rect(68, 52, 24, 22).fill('#78350f');
          roomGfx.rect(66, 50, 28, 4).fill('#b45309');
          roomGfx.rect(76, 56, 8, 8).fill('#f59e0b');
          roomGfx.rect(79, 46, 2, 4).fill('#e2e8f0');
        } else {
          const deskColor = s.officeTier === 1 ? '#854d0e' : '#78350f';
          roomGfx.rect(52, 54, 56, 18).fill(deskColor);
          roomGfx.rect(50, 52, 60, 4).fill('#92400e');
          roomGfx.rect(72, 46, 16, 7).fill('#334155');
          roomGfx.rect(74, 47, 12, 5).fill('#38bdf8');
          roomGfx.rect(96, 49, 4, 3).fill('#f8fafc');
        }

        // Draw Pixel Character behind desk/podium (hair turns silver when age >= 60!)
        presidentGfx.clear();
        const px = 74;
        const py = s.isLiveBroadcast ? 28 : 30;
        const av = s.avatar;
        const hairColor = s.age >= 60 ? '#cbd5e1' : av.hairColor;

        presidentGfx.rect(px + 1, py + 12, 10, 10).fill(av.suitColor);
        presidentGfx.rect(px + 4, py + 12, 4, 4).fill('#f8fafc');
        presidentGfx.rect(px + 5, py + 12, 2, 6).fill(av.tieColor);

        presidentGfx.rect(px + 2, py + 3, 8, 9).fill(av.skinTone);
        presidentGfx.rect(px + 3, py + 7, 2, 1).fill('#0f172a');
        presidentGfx.rect(px + 7, py + 7, 2, 1).fill('#0f172a');
        presidentGfx
          .rect(px + 5, py + 10, 2, 1)
          .fill(s.approval >= 55 ? '#b45309' : '#7f1d1d');

        if (av.glasses) {
          presidentGfx.rect(px + 3, py + 6, 2, 3).stroke({ color: '#94a3b8', width: 0.7 });
          presidentGfx.rect(px + 7, py + 6, 2, 3).stroke({ color: '#94a3b8', width: 0.7 });
        }

        if (av.hairStyle !== 'bald') {
          presidentGfx.rect(px + 2, py + 1, 8, 3).fill(hairColor);
          if (av.hairStyle === 'bob' || av.hairStyle === 'curly') {
            presidentGfx.rect(px + 1, py + 3, 1, 5).fill(hairColor);
            presidentGfx.rect(px + 10, py + 3, 1, 5).fill(hairColor);
          }
        }
      };

      redrawRef.current = drawScene;
      drawScene();
      instance.renderer.on('resize', fitWorldToScreen);

      let elapsed = 0;
      instance.ticker.add((ticker) => {
        elapsed += ticker.deltaMS / 1000;
        const s = stateRef.current;
        const bob = Math.round(Math.sin(elapsed * 2.8) * 0.8);
        const shake = s.stress >= 80 ? Math.round(Math.sin(elapsed * 24) * 0.6) : 0;
        presidentGfx.position.set(shake, bob);

        fxGfx.clear();
        if (s.isLiveBroadcast) {
          const blink = Math.floor(elapsed * 2) % 2 === 0;
          if (blink) {
            fxGfx.rect(136, 18, 4, 4).fill('#fef08a');
          }
          fxGfx.rect(72, 10, 16, 4).fill({ color: '#fef08a', alpha: 0.25 });
        }
        if (s.avgUnrest >= 70) {
          const drift = Math.floor(elapsed * 8) % 10;
          fxGfx.rect(22 + drift, 18 - (drift % 4), 3, 3).fill({ color: '#fca5a5', alpha: 0.6 });
        }
      });
    };

    initPixi();

    return () => {
      destroyed = true;
      redrawRef.current = null;
      if (app) {
        app.destroy(true, { children: true });
      }
    };
  }, []);

  useEffect(() => {
    redrawRef.current?.();
  }, [avatar, age, flag, day, stress, approval, avgUnrest, officeTier, isLiveBroadcast]);

  return (
    <div
      ref={hostRef}
      className="relative h-full w-full overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950"
    />
  );
};
