import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Play, User, ShieldAlert, Loader2 } from 'lucide-react';
import { gameAudio } from '../game/audio';
import { UserSession } from '../types/game';

interface StartScreenProps {
  session: UserSession | null;
  onLoginGuest: (name: string) => void;
  onStartGame: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  session,
  onLoginGuest,
  onStartGame,
}) => {
  const [guestName, setGuestName] = useState('Shivansh');
  const [googleNotice, setGoogleNotice] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      // keep music running seamlessly if entering game
    };
  }, []);

  const toggleMusic = () => {
    gameAudio.unlock();
    if (!musicOn) {
      gameAudio.startMusic('menu');
      setMusicOn(true);
    } else {
      gameAudio.stopMusic();
      setMusicOn(false);
    }
  };

  const handleGoogleClick = () => {
    gameAudio.playClick();
    setGoogleNotice(true);
  };

  const handleGuestClick = () => {
    gameAudio.unlock();
    gameAudio.playClick();
    if (!musicOn) {
      gameAudio.startMusic('menu');
      setMusicOn(true);
    }
    onLoginGuest(guestName.trim() || 'Guest Explorer');
  };

  const handleLaunchGame = () => {
    gameAudio.unlock();
    gameAudio.playClick();
    if (!musicOn) {
      gameAudio.startMusic('explore');
    } else {
      gameAudio.startMusic('explore');
    }
    setLoadingProgress(0);
    let pct = 0;
    const timer = window.setInterval(() => {
      pct += 14;
      if (pct >= 100) {
        window.clearInterval(timer);
        setLoadingProgress(100);
        window.setTimeout(() => {
          onStartGame();
        }, 260);
      } else {
        setLoadingProgress(pct);
      }
    }, 85);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white px-5 py-6 md:px-12 md:py-10 overflow-y-auto touch-pan-y">
      {/* Top Bar: Audio Toggle */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <span className="text-xs tracking-widest text-neutral-400 uppercase">
          Tyagi Studio
        </span>
        <button
          type="button"
          onClick={toggleMusic}
          className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-neutral-200 bg-neutral-900 border border-neutral-800 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {musicOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-neutral-400" />}
          <span>{musicOn ? 'Music On' : 'Play Music'}</span>
        </button>
      </div>

      {/* Center Hero Title & Auth / Start Actions */}
      <div className="mx-auto w-full max-w-lg flex flex-col items-center text-center">
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white leading-tight mb-4 text-balance">
          Open World Simulator
        </h1>
        <p className="text-sm sm:text-base text-neutral-400 max-w-md mb-8">
          Explore Suryapur Metro and Devgarh Harbour across the Grand Highway Bridge. Drive luxury fleets, manage businesses, fly between cities, and experience Sooryavansham.
        </p>

        {!session ? (
          <div className="w-full space-y-3 bg-neutral-950 border border-neutral-800 rounded-xl p-6">
            <div className="text-left mb-3">
              <label htmlFor="player-name-input" className="block text-xs font-medium text-neutral-400 mb-1.5">
                Player Name
              </label>
              <input
                id="player-name-input"
                type="text"
                maxLength={24}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Enter your explorer name"
                className="w-full px-3.5 py-2.5 text-sm text-white bg-black border border-neutral-800 rounded-lg focus:outline-none focus:border-white transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={handleGoogleClick}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-black bg-white rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={handleGuestClick}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-neutral-900 border border-neutral-700 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>Play as Guest</span>
            </button>

            {googleNotice && (
              <div className="mt-3 p-3 text-left text-xs text-amber-200 bg-neutral-900 border border-amber-500/40 rounded-lg flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white mb-0.5">Google Authentication Not Configured</p>
                  <p className="text-neutral-300">
                    Firebase Authentication was skipped in this session. Use <span className="text-white font-semibold">Play as Guest</span> to enter immediately with automatic local progress saving.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : loadingProgress === null ? (
          <div className="w-full space-y-4 bg-neutral-950 border border-neutral-800 rounded-xl p-6">
            <div className="text-sm text-neutral-300">
              Signed in as <span className="font-semibold text-white">{session.displayName}</span>
              <span className="mx-2 text-neutral-600">·</span>
              <span className="text-neutral-400">{session.mode === 'guest' ? 'Guest Mode (Local Save)' : 'Google Account'}</span>
            </div>
            <button
              type="button"
              onClick={handleLaunchGame}
              className="w-full flex items-center justify-center gap-2.5 px-6 py-3.5 text-base font-semibold text-black bg-white rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5 fill-black" />
              <span>Start Game</span>
            </button>
          </div>
        ) : (
          <div className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-center gap-2 text-sm font-medium text-white">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              <span>Initializing Twin Cities &amp; Luxury Fleet...</span>
            </div>
            <div className="w-full h-2 bg-neutral-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-100"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            <div className="text-xs font-mono-tabular text-neutral-400">
              {loadingProgress}% · Suryapur Metro · Grand Bridge · Devgarh Harbour
            </div>
          </div>
        )}
      </div>

      {/* Bottom Studio Credits */}
      <footer className="text-center space-y-1 text-xs text-neutral-400">
        <p className="text-neutral-200 font-medium">Developed by Tyagi Studio</p>
        <p>Developer: Shivansh Tyagi</p>
      </footer>
    </div>
  );
};
