// Motion kit (P56b, DS §5): screen prompts reference catalogue ids; import the primitives from here.
export { Achievement, showAchievement } from './Achievement';
export { ActivationRing } from './ActivationRing';
export { ArrowNudge } from './ArrowNudge';
export { CATALOGUE, type CatalogueEntry } from './catalogue';
export { DUR, EASE, MotionPreference, SPRING, useReducedMotion } from './config';
export { DrawPath, RingFlash, pathDrawDoneMs } from './PathDraw';
export { DrawTick } from './DrawTick';
export { Dwell } from './Dwell';
export { FadeUp, fadeDelay } from './FadeUp';
export { FocusIn } from './FocusIn';
export { GhostCursor } from './GhostCursor';
export { GlitchSwap } from './GlitchSwap';
export { LeaderLine } from './LeaderLine';
export { LinkWipe, linkWipeClass } from './LinkWipe';
export { Magnetic, MagneticLabel } from './Magnetic';
export { MagnifierLens } from './MagnifierLens';
export { NumberRoll } from './NumberRoll';
export { Pulse } from './Pulse';
export { useReadyPulse } from './ReadyPulse';
export { ResinWipeProvider, useResinWipe } from './ResinWipe';
export { RouteTransition } from './RouteTransition';
export { PreviewCrossfade, rowHoverClass } from './RowHover';
export { SaveReadout, type SaveState } from './SaveReadout';
export { Scramble, scrambleFrame } from './Scramble';
export { SettleFlip, SettleSheen, balanceSegmentClip, useSettle } from './Settle';
export { ErrorMessage, ShakeOnError } from './ShakeOnError';
export { SkeletonSwap } from './SkeletonSwap';
export { SlidingIndicator } from './SlidingIndicator';
export {
  isSoundEnabled,
  setSoundEnabled,
  soundChime,
  soundChirp,
  soundClick,
  soundThud,
  soundTick,
  useSoundEnabled,
} from './sound';
export { revealTheme } from './themeReveal';
export { STAMP_LAND_MS, SignatureStroke, VerdictStamp, type Verdict } from './VerdictStamp';
