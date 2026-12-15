import React, { createContext, useCallback, useContext, useState } from 'react';
import { soundEngine } from '../utils/sound';

interface SoundContextValue {
  muted: boolean;
  toggleMute: () => void;
  playSound: typeof soundEngine.play;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      if (!next) soundEngine.play('click');
      return next;
    });
  }, []);

  const playSound = useCallback<typeof soundEngine.play>((effect, intensity) => {
    soundEngine.play(effect, intensity);
  }, []);

  return (
    <SoundContext.Provider value={{ muted, toggleMute, playSound }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside SoundProvider');
  return ctx;
}
