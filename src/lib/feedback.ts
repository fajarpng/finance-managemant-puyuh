// Sound + vibration for taps and results. Never throws: feedback must not break the action it decorates.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

export type Feedback = 'tap' | 'success' | 'warning' | 'error';

const SOUNDS = {
  tap: require('@/assets/sounds/tap.wav'),
  success: require('@/assets/sounds/success.wav'),
  error: require('@/assets/sounds/error.wav'),
};
const VOLUME = { tap: 0.4, success: 0.8, error: 0.8 };

let players: Record<keyof typeof SOUNDS, AudioPlayer> | null = null;

function getPlayers() {
  if (!players) {
    // Short UI sounds: mix with the user's music and respect the iOS silent switch.
    setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).catch(() => {});
    players = {
      tap: createAudioPlayer(SOUNDS.tap),
      success: createAudioPlayer(SOUNDS.success),
      error: createAudioPlayer(SOUNDS.error),
    };
    for (const k of Object.keys(players) as (keyof typeof SOUNDS)[]) players[k].volume = VOLUME[k];
  }
  return players;
}

function play(sound: keyof typeof SOUNDS) {
  try {
    const p = getPlayers()[sound];
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // no audio available
  }
}

export function feedback(kind: Feedback) {
  const haptic =
    kind === 'tap'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(
          kind === 'success'
            ? Haptics.NotificationFeedbackType.Success
            : kind === 'warning'
              ? Haptics.NotificationFeedbackType.Warning
              : Haptics.NotificationFeedbackType.Error,
        );
  haptic.catch(() => {});
  play(kind === 'warning' ? 'tap' : kind);
}
