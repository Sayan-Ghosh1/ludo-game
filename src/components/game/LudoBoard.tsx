import React, { useCallback, useEffect, useState } from 'react';
import { Box, Eye, Layers, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { GameLastEvent, PlayerColor, RoomPlayer, TokensMap } from '../../types/ludo';
import { CameraPreset, LudoBoard3D } from './LudoBoard3D';
import { LudoBoard2D } from './LudoBoard2D';
import { detectWebGLCapabilities } from './three/webglUtils';

export interface LudoBoardProps {
  tokens: TokensMap;
  activeColors: PlayerColor[];
  players: RoomPlayer[];
  currentTurnColor: PlayerColor;
  validTokenIndices: number[];
  canInteract: boolean;
  diceValue: number | null;
  diceRolling?: boolean;
  canRoll?: boolean;
  lastEvent: GameLastEvent | null;
  onSelectToken: (tokenIndex: number) => void;
  onRollDice?: () => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'tabletop', label: 'Tabletop' },
  { id: 'top', label: 'Top' },
  { id: 'low', label: 'Studio' },
];

export function LudoBoard({
  tokens,
  activeColors,
  players,
  currentTurnColor,
  validTokenIndices,
  canInteract,
  diceValue,
  diceRolling = false,
  canRoll = false,
  lastEvent,
  onSelectToken,
  onRollDice,
}: LudoBoardProps) {
  const [webglSupported, setWebglSupported] = useState(true);
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('tabletop');
  const [resetSignal, setResetSignal] = useState(0);
  const [reducedQuality, setReducedQuality] = useState(false);

  useEffect(() => {
    const caps = detectWebGLCapabilities();
    if (!caps.supported) {
      setWebglSupported(false);
      setRenderMode('2d');
    } else if (typeof window !== 'undefined' && window.innerWidth < 640) {
      // Slightly leaner shadow resolution by default on compact mobile screens for smooth 60 FPS
      setReducedQuality(true);
    }
  }, []);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglSupported(false);
    setRenderMode('2d');
  }, []);

  const showing3D = webglSupported && renderMode === '3d';

  return (
    <div className="w-full max-w-[700px] mx-auto select-none space-y-2 sm:space-y-2.5">
      {/* Main 3D / 2D Stage */}
      <div
        className={`relative w-full ${
          showing3D ? 'aspect-square lg:aspect-[1.06/1]' : 'aspect-square'
        } rounded-[16px] sm:rounded-[24px] p-[3px] sm:p-2 bg-gradient-to-br from-[#232528] via-[#121315] to-[#090A0B] border border-white/[0.1] shadow-[0_24px_64px_-20px_rgba(0,0,0,0.95)] sm:shadow-[0_36px_90px_-24px_rgba(0,0,0,0.95)]`}
      >
        {showing3D ? (
          <LudoBoard3D
            tokens={tokens}
            activeColors={activeColors}
            currentTurnColor={currentTurnColor}
            validTokenIndices={validTokenIndices}
            canInteract={canInteract}
            diceValue={diceValue}
            diceRolling={diceRolling}
            canRoll={canRoll}
            lastEvent={lastEvent}
            cameraPreset={cameraPreset}
            resetSignal={resetSignal}
            reducedQuality={reducedQuality}
            onSelectToken={onSelectToken}
            onRollDice={onRollDice}
            onWebGLUnavailable={handleWebGLUnavailable}
          />
        ) : (
          <LudoBoard2D
            tokens={tokens}
            activeColors={activeColors}
            players={players}
            currentTurnColor={currentTurnColor}
            validTokenIndices={validTokenIndices}
            canInteract={canInteract}
            diceValue={diceValue}
            lastEvent={lastEvent}
            onSelectToken={onSelectToken}
          />
        )}
      </div>

      {/* Compact Unobtrusive Tabletop Viewport Bar (Zero Canvas Occlusion) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#111111] border border-white/[0.08] text-[11px] sm:text-xs">
        {showing3D ? (
          <div className="flex items-center gap-0.5 sm:gap-1" role="group" aria-label="Camera angle presets">
            <Eye className="w-3.5 h-3.5 text-[#71717A] mr-1 hidden sm:block" aria-hidden="true" />
            {CAMERA_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCameraPreset(opt.id)}
                className={`px-2 sm:px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  cameraPreset === opt.id
                    ? 'bg-white text-[#050505]'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setResetSignal((n) => n + 1)}
              aria-label="Reset camera view"
              title="Reset camera view"
              className="p-1 sm:p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[#71717A] pl-1">
            {webglSupported ? 'Classic 2D Metallic' : '2D Fallback (No WebGL)'}
          </span>
        )}

        <div className="flex items-center gap-1 sm:gap-1.5 ml-auto">
          {showing3D && (
            <button
              type="button"
              onClick={() => setReducedQuality((q) => !q)}
              title="Switch between High fidelity and Performance rendering mode"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-[#181818] hover:bg-[#222222] border border-white/[0.08] text-[#A1A1AA] hover:text-white font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#E2C99A]" />
              {reducedQuality ? 'Lite' : 'High'}
              <span className="hidden sm:inline">3D</span>
            </button>
          )}

          {webglSupported && (
            <button
              type="button"
              onClick={() => setRenderMode((m) => (m === '3d' ? '2d' : '3d'))}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-[#181818] hover:bg-[#222222] border border-white/[0.08] text-zinc-200 hover:text-white font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              {showing3D ? (
                <>
                  <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#A1A1AA]" />
                  2D View
                </>
              ) : (
                <>
                  <Box className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#E2C99A]" />
                  3D View
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
