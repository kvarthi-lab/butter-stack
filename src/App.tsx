import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Minus,
  Music,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BlueberryIcon,
  ButterIcon,
  MapleSyrupIcon,
  StrawberryIcon,
  WhippedCreamIcon,
} from './components/ToppingIcons';
import { ButterStackEngine } from './game/engine';
import { GameSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ButterStackEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ButterStackEngine(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return;
        e.preventDefault();
        engine.handleTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2100);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!engineRef.current || !snap) return;
    if (snap.phase === 'PLAYING') {
      e.preventDefault();
      engineRef.current.handleTap();
    }
  };

  const handleSave = () => {
    if (!engineRef.current) return;
    engineRef.current.savePostcard();
    showToast('Saved pancake postcard!');
  };

  const isPlaying = snap?.phase === 'PLAYING' || snap?.phase === 'FALLING' || snap?.phase === 'TOPPLE';
  const showWindHud =
    isPlaying && snap?.mode === 'DAILY' && snap.dailyChallenge.windStrength > 0;
  const dailyGoalPct = snap
    ? Math.min(100, (snap.dailyGoalCurrent / snap.dailyChallenge.goalTarget) * 100)
    : 0;

  return (
    <div
      className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden"
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(255,248,214,0.5) 0 24px, rgba(246,225,151,0.5) 24px 48px)',
        backgroundColor: '#F4DA84',
      }}
    >
      {/* Portrait 9:16 Game Stage: edge-to-edge on mobile, framed gently on desktop */}
      <main
        className="relative h-full w-full overflow-hidden bg-[#FFF4B3] sm:h-[min(94dvh,860px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[34px] sm:shadow-[0_24px_64px_rgba(110,66,22,0.28)] sm:ring-4 sm:ring-[#FFF8DB]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          className="block h-full w-full touch-none cursor-pointer"
          aria-label="Butter Stack pancake stacking game canvas"
        />

        {/* Quiet Top HUD Bar (Score, Best, Audio Toggles) */}
        {snap && (
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-[max(14px,env(safe-area-inset-top))]">
            <div className="flex flex-col gap-0.5">
              {snap.phase !== 'TITLE' ? (
                <>
                  <div className="font-display text-[34px] leading-none font-bold text-[#6B3A1E] tabular-nums drop-shadow-[0_2px_0_rgba(255,250,224,0.95)]">
                    {snap.score}
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#9A5E2A]">
                    <span>Best {snap.bestScore}</span>
                    {snap.height > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{snap.height} high</span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 pt-1.5 text-[13px] font-extrabold text-[#8A5424]">
                  <Star className="h-4 w-4 fill-[#F4B428] text-[#9C6514]" />
                  <span className="tabular-nums">{snap.challengeProgress.stars}</span>
                  <span aria-hidden="true">·</span>
                  <span>Best {snap.bestScore}</span>
                </div>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1">
              {snap.phase === 'PLAYING' && snap.height >= 2 && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.openCustomize()}
                  className="mr-1 flex min-h-[40px] items-center gap-1 rounded-full bg-[#FFFDF2]/90 px-3 text-[12px] font-extrabold text-[#7B4520] shadow-sm transition-transform active:scale-95 hover:bg-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#D97724]" />
                  <span>Top</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => engineRef.current?.toggleMusic()}
                aria-label={snap.musicMuted ? 'Unmute background music' : 'Mute background music'}
                title={snap.musicMuted ? 'Music Off' : 'Music On'}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-90 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                  snap.musicMuted
                    ? 'bg-[#FFFDF2]/65 text-[#B08968]'
                    : 'bg-[#FFFDF2]/90 text-[#7B4520] shadow-sm hover:bg-white'
                }`}
              >
                <div className="relative">
                  <Music className="h-4.5 w-4.5" />
                  {snap.musicMuted && (
                    <span className="absolute -inset-0.5 flex items-center justify-center">
                      <span className="h-[2.2px] w-6 rotate-45 rounded-full bg-[#B08968]" />
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleSfx()}
                aria-label={snap.sfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
                title={snap.sfxMuted ? 'SFX Off' : 'SFX On'}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-90 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                  snap.sfxMuted
                    ? 'bg-[#FFFDF2]/65 text-[#B08968]'
                    : 'bg-[#FFFDF2]/90 text-[#7B4520] shadow-sm hover:bg-white'
                }`}
              >
                {snap.sfxMuted ? (
                  <VolumeX className="h-4.5 w-4.5" />
                ) : (
                  <Volume2 className="h-4.5 w-4.5" />
                )}
              </button>
            </div>
          </header>
        )}

        {/* Active Daily Challenge Mini Tracker (during active play) */}
        {snap && isPlaying && snap.mode === 'DAILY' && (
          <div className="pointer-events-none absolute inset-x-0 top-[74px] z-10 flex flex-col items-center gap-1.5 px-4">
            <div className="flex w-full max-w-[230px] items-center justify-between gap-2 rounded-2xl bg-[#FFFDF2]/82 px-3 py-1.5 text-[11px] font-extrabold text-[#7B4520] shadow-sm backdrop-blur-xs">
              <span className="truncate">{snap.dailyChallenge.title}</span>
              <span className="flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0">
                {snap.dailyCompletedJustNow || snap.dailyAlreadyDone ? (
                  <span className="flex items-center gap-0.5 text-[#3D8B4C]">
                    <Check className="h-3.5 w-3.5" />
                    Done
                  </span>
                ) : (
                  `${snap.dailyGoalCurrent}/${snap.dailyChallenge.goalTarget}`
                )}
              </span>
            </div>
            <div className="h-1.5 w-full max-w-[230px] overflow-hidden rounded-full bg-[#EBD394]/80">
              <div
                className="h-full rounded-full bg-[#E68A2E] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${Math.max(0.03, dailyGoalPct / 100)})` }}
              />
            </div>

            {showWindHud && (
              <div className="mt-0.5 flex items-center gap-1.5 text-[12px] font-extrabold text-[#6E4928]">
                <Wind className="h-3.5 w-3.5 text-[#7CA7C9]" />
                <span>
                  {Math.abs(snap.windSpeed) < 0.12
                    ? 'Calm'
                    : snap.windSpeed > 0
                    ? 'Breeze →'
                    : '← Breeze'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Tap prompt before very first drop */}
        {snap && snap.phase === 'PLAYING' && snap.height === 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[26%] z-10 flex justify-center">
            <div className="animate-gentle-float font-display text-[20px] font-semibold text-[#8E5322] drop-shadow-[0_2px_0_rgba(255,252,235,0.95)]">
              Tap to drop!
            </div>
          </div>
        )}

        {/* Tower Lean Warning */}
        {snap && snap.phase === 'PLAYING' && snap.leanWarning >= 0.72 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center">
            <span className="font-display text-[15px] font-semibold text-[#B9462C] drop-shadow-[0_1px_0_rgba(255,252,235,0.95)]">
              Careful — wobbling!
            </span>
          </div>
        )}

        {/* TITLE SCREEN */}
        {snap && snap.phase === 'TITLE' && (
          <section className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between px-6 pb-[max(26px,env(safe-area-inset-bottom))] pt-[max(56px,env(safe-area-inset-top))]">
            <div className="animate-gentle-float text-center">
              <h1
                className="font-display text-[48px] leading-[0.98] font-bold tracking-tight text-[#6B3A1E]"
                style={{
                  textShadow: '0 3px 0 #FFFDF2, 0 6px 14px rgba(130, 72, 24, 0.16)',
                }}
              >
                Butter Stack
              </h1>
              <p className="mt-2 text-[15px] font-bold text-[#9A5E2A]">
                Tap to drop fluffy pancakes & decorate
              </p>
            </div>

            <div className="pointer-events-auto flex flex-col gap-3">
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4DC94]/85 p-1 shadow-inner">
                <button
                  type="button"
                  onClick={() => engineRef.current?.setMode('CLASSIC')}
                  className={`min-h-[44px] rounded-xl text-[14px] font-extrabold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                    snap.mode === 'CLASSIC'
                      ? 'bg-[#FFFDF5] text-[#6B3A1E] shadow-sm'
                      : 'text-[#8C5A2C] hover:text-[#6B3A1E]'
                  }`}
                >
                  Classic
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.setMode('DAILY')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-[14px] font-extrabold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                    snap.mode === 'DAILY'
                      ? 'bg-[#FFFDF5] text-[#6B3A1E] shadow-sm'
                      : 'text-[#8C5A2C] hover:text-[#6B3A1E]'
                  }`}
                >
                  <span>Daily</span>
                  {snap.dailyAlreadyDone && (
                    <Check className="h-4 w-4 text-[#3D8B4C]" />
                  )}
                </button>
              </div>

              {/* Daily Challenge Info Card when Daily mode selected */}
              {snap.mode === 'DAILY' && (
                <div className="animate-pop-in rounded-2xl bg-[#FFFDF4]/94 px-4 py-3 text-left shadow-[0_6px_18px_rgba(122,74,26,0.12)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-display text-[17px] font-semibold text-[#6B3A1E]">
                      {snap.dailyChallenge.windStrength > 0 ? (
                        <Wind className="h-4.5 w-4.5 text-[#5D96C4]" />
                      ) : (
                        <Zap className="h-4.5 w-4.5 text-[#E08A24]" />
                      )}
                      <span>{snap.dailyChallenge.title}</span>
                    </div>
                    <span className="text-[12px] font-extrabold text-[#B5691E] whitespace-nowrap shrink-0">
                      {snap.dailyAlreadyDone ? 'Completed' : snap.dailyChallenge.rewardLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] font-bold leading-snug text-[#8A5B32]">
                    {snap.dailyChallenge.description}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2 text-[12px] font-extrabold text-[#A06B38]">
                    <span>
                      Goal:{' '}
                      {snap.dailyChallenge.goalType === 'HEIGHT'
                        ? `Stack ${snap.dailyChallenge.goalTarget} pancakes`
                        : snap.dailyChallenge.goalType === 'PERFECTS'
                        ? `Hit ${snap.dailyChallenge.goalTarget} Perfects`
                        : `Score ${snap.dailyChallenge.goalTarget} points`}
                    </span>
                    {snap.challengeProgress.streak > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{snap.challengeProgress.streak}d streak</span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Primary CTA */}
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#E2624E] px-6 font-display text-[22px] font-semibold text-[#FFFDF5] shadow-[0_6px_0_#AE3F2E,0_12px_24px_rgba(145,52,36,0.28)] transition-transform active:translate-y-1 active:shadow-[0_2px_0_#AE3F2E] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B3A1E]"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>{snap.mode === 'DAILY' ? 'Play Daily' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.openCustomize()}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-[#FFFDF2]/82 px-4 text-[14px] font-extrabold text-[#7B4520] transition-colors hover:bg-[#FFFDF5] active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
              >
                <Sparkles className="h-4 w-4 text-[#DF8722]" />
                <span>Customize Toppings</span>
              </button>
            </div>
          </section>
        )}

        {/* GAME OVER SHEET */}
        {snap && snap.phase === 'GAME_OVER' && (
          <section className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col justify-end p-5 pb-[max(24px,env(safe-area-inset-bottom))]">
            <div className="animate-pop-in pointer-events-auto rounded-[28px] bg-[#FFFDF5]/96 p-5 shadow-[0_14px_40px_rgba(110,60,18,0.22)]">
              <div className="text-center">
                <h2 className="font-display text-[28px] font-bold leading-tight text-[#6B3A1E]">
                  {snap.toppleReason === 'TOPPLE' ? 'Whoa, toppled!' : 'Missed the stack!'}
                </h2>
                {snap.isNewBest && (
                  <p className="mt-0.5 text-[13px] font-extrabold text-[#D47A16]">
                    New best score!
                  </p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#EFE0BC] py-3 text-center">
                <div>
                  <div className="text-[11px] font-extrabold text-[#A06B38]">Score</div>
                  <div className="font-display text-[28px] leading-tight font-bold text-[#6B3A1E] tabular-nums">
                    {snap.score}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-extrabold text-[#A06B38]">Best</div>
                  <div className="font-display text-[28px] leading-tight font-bold text-[#6B3A1E] tabular-nums">
                    {snap.bestScore}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-extrabold text-[#A06B38]">Stacked</div>
                  <div className="font-display text-[28px] leading-tight font-bold text-[#6B3A1E] tabular-nums">
                    {snap.height}
                  </div>
                </div>
              </div>

              {snap.dailyCompletedJustNow && (
                <div className="mt-3 flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-[#3E864A]">
                  <Star className="h-4 w-4 fill-[#F4B428] text-[#9C6514]" />
                  <span>Daily clear · {snap.dailyChallenge.rewardLabel}</span>
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.openCustomize()}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F0A135] px-5 font-display text-[19px] font-semibold text-[#FFFDF5] shadow-[0_5px_0_#BD7218] transition-transform active:translate-y-1 active:shadow-[0_1px_0_#BD7218] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6B3A1E]"
                >
                  <Sparkles className="h-4.5 w-4.5" />
                  <span>Customize Stack</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.openTitle()}
                    className="flex min-h-[46px] items-center justify-center rounded-2xl bg-[#F7E8BF] px-4 text-[14px] font-extrabold text-[#7B4520] transition-colors hover:bg-[#F2DFA8] active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
                  >
                    Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame()}
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#E2624E] px-4 text-[14px] font-extrabold text-[#FFFDF5] shadow-[0_4px_0_#AE3F2E] transition-transform active:translate-y-0.5 active:shadow-[0_1px_0_#AE3F2E] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6B3A1E]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Play Again</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* CUSTOMIZATION BOTTOM SHEET (live preview stays visible above!) */}
        {snap && snap.phase === 'CUSTOMIZE' && (
          <section className="animate-sheet-up absolute inset-x-0 bottom-0 z-20 rounded-t-[30px] bg-[#FFFDF5]/96 px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_36px_rgba(110,60,18,0.18)]">
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#E5CFA0]" />

            <div className="mb-3 flex items-baseline justify-between px-1">
              <h2 className="font-display text-[21px] font-bold text-[#6B3A1E]">
                Add Toppings
              </h2>
              <span className="text-[12px] font-extrabold text-[#9A6332] tabular-nums">
                {snap.height} pancakes
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {/* Blueberries with icon and count */}
              <div className="flex items-center justify-between rounded-2xl bg-[#FBF2D8] px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <BlueberryIcon className="h-7 w-7 shrink-0" />
                  <div>
                    <div className="text-[14px] font-extrabold leading-tight text-[#5E351B]">
                      Blueberries
                    </div>
                    <div className="text-[12px] font-bold text-[#956235] tabular-nums">
                      {snap.toppings.blueberries} selected
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Remove blueberry"
                    onClick={() =>
                      engineRef.current?.setBlueberries(snap.toppings.blueberries - 1)
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFFDF6] text-[#6B3A1E] shadow-sm transition-transform active:scale-90 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
                    disabled={snap.toppings.blueberries <= 0}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-display text-[17px] font-bold text-[#6B3A1E] tabular-nums">
                    {snap.toppings.blueberries}
                  </span>
                  <button
                    type="button"
                    aria-label="Add blueberry"
                    onClick={() =>
                      engineRef.current?.setBlueberries(snap.toppings.blueberries + 1)
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFFDF6] text-[#6B3A1E] shadow-sm transition-transform active:scale-90 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
                    disabled={snap.toppings.blueberries >= 12}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Strawberries with icon and count */}
              <div className="flex items-center justify-between rounded-2xl bg-[#FBF2D8] px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <StrawberryIcon className="h-7 w-7 shrink-0" />
                  <div>
                    <div className="text-[14px] font-extrabold leading-tight text-[#5E351B]">
                      Strawberries
                    </div>
                    <div className="text-[12px] font-bold text-[#956235] tabular-nums">
                      {snap.toppings.strawberries} slices
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Remove strawberry slice"
                    onClick={() =>
                      engineRef.current?.setStrawberries(snap.toppings.strawberries - 1)
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFFDF6] text-[#6B3A1E] shadow-sm transition-transform active:scale-90 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
                    disabled={snap.toppings.strawberries <= 0}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-display text-[17px] font-bold text-[#6B3A1E] tabular-nums">
                    {snap.toppings.strawberries}
                  </span>
                  <button
                    type="button"
                    aria-label="Add strawberry slice"
                    onClick={() =>
                      engineRef.current?.setStrawberries(snap.toppings.strawberries + 1)
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFFDF6] text-[#6B3A1E] shadow-sm transition-transform active:scale-90 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42]"
                    disabled={snap.toppings.strawberries >= 8}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Whipped Cream & Maple Syrup & Bonus Butter Pat Toggles */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleWhippedCream()}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-center transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                    snap.toppings.whippedCream
                      ? 'bg-[#FFE7B3] text-[#5E351B] ring-2 ring-[#DF9A38]'
                      : 'bg-[#FBF2D8] text-[#8E623A] hover:bg-[#F7EACA]'
                  }`}
                >
                  <WhippedCreamIcon className="h-7 w-7" />
                  <span className="text-[11px] font-extrabold leading-none whitespace-nowrap">
                    Cream
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMapleSyrup()}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-center transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                    snap.toppings.mapleSyrup
                      ? 'bg-[#FFE7B3] text-[#5E351B] ring-2 ring-[#C96B1E]'
                      : 'bg-[#FBF2D8] text-[#8E623A] hover:bg-[#F7EACA]'
                  }`}
                >
                  <MapleSyrupIcon className="h-7 w-7" />
                  <span className="text-[11px] font-extrabold leading-none whitespace-nowrap">
                    Syrup
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleButterPat()}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-center transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C95C42] ${
                    snap.toppings.butterPat
                      ? 'bg-[#FFE7B3] text-[#5E351B] ring-2 ring-[#D49A24]'
                      : 'bg-[#FBF2D8] text-[#8E623A] hover:bg-[#F7EACA]'
                  }`}
                >
                  <ButterIcon className="h-7 w-7" />
                  <span className="text-[11px] font-extrabold leading-none whitespace-nowrap">
                    Butter
                  </span>
                </button>
              </div>
            </div>

            {/* Save & Play Again Actions */}
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleSave}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#F0A135] px-4 font-display text-[17px] font-semibold text-[#FFFDF5] shadow-[0_4px_0_#BD7218] transition-transform active:translate-y-0.5 active:shadow-[0_1px_0_#BD7218] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6B3A1E]"
              >
                <Download className="h-4.5 w-4.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#E2624E] px-4 font-display text-[17px] font-semibold text-[#FFFDF5] shadow-[0_4px_0_#AE3F2E] transition-transform active:translate-y-0.5 active:shadow-[0_1px_0_#AE3F2E] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6B3A1E]"
              >
                <RotateCcw className="h-4.5 w-4.5" />
                <span>Play Again</span>
              </button>
            </div>
          </section>
        )}

        {/* Toast Confirmation */}
        {toast && (
          <div className="animate-toast-pop pointer-events-none absolute left-1/2 top-[76px] z-30 rounded-full bg-[#5E351B] px-4 py-2 text-[13px] font-extrabold text-[#FFFDF5] shadow-lg whitespace-nowrap">
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}
