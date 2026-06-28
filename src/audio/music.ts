/**
 * Background music via the YouTube IFrame Player API. The audio streams from YouTube
 * (a hidden player) — nothing is downloaded or bundled, so copyright/monetization stays
 * with the content owners. Plays muted until the first user gesture, then unmutes.
 */

const MENU_VIDEO = 'pDREJ_Fflac'; // Top Gun (NES) OST — Main Theme (menu)
const MISSION_VIDEO = 'BRy-r2TzJb8'; // Aces High 8-bit — MrNintendocore (during mission)
const WIN_VIDEO = 'lRs9Z7B1tk0'; // Danger Zone 8-bit — 8 Bit Universe (mission complete)
const LOSE_VIDEO = 'pq9-qz6Ws3I'; // Brave New World 8-bit — Burd Turglar (mission failed)
const VOLUME = 45;

interface YTPlayer {
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  mute(): void;
  unMute(): void;
  setVolume(v: number): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
}

interface YTPlayerOptions {
  height: string;
  width: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: () => void;
    onStateChange?: (e: { data: number }) => void;
  };
}

interface YTNamespace {
  Player: new (el: string | HTMLElement, opts: YTPlayerOptions) => YTPlayer;
}

interface YTWindow {
  YT?: YTNamespace;
  onYouTubeIframeAPIReady?: () => void;
}

export interface Music {
  setEnabled(on: boolean): void;
  playMenu(): void;
  playMission(): void;
  playWin(): void;
  playLose(): void;
  stop(): void;
}

export function createMusic(enabled: boolean): Music {
  let player: YTPlayer | null = null;
  let ready = false;
  let on = enabled;
  let desired: string | null = null;
  let loaded: string | null = null;
  let userGestured = false;
  let gestureArmed = false;

  function startDesired(): void {
    if (!on || !ready || !player || !desired) return;
    // Only (re)load when the track actually changes, so re-entering a screen
    // with the same track keeps playing instead of restarting from zero.
    if (loaded !== desired) {
      player.loadVideoById(desired);
      loaded = desired;
    }
    player.setVolume(VOLUME);
    if (userGestured) player.unMute();
    else player.mute();
    player.playVideo();
    armGesture();
  }

  function armGesture(): void {
    if (userGestured || gestureArmed) return;
    gestureArmed = true;
    const handler = (): void => {
      gestureArmed = false;
      userGestured = true;
      document.removeEventListener('pointerdown', handler);
      document.removeEventListener('keydown', handler);
      if (on && player && desired) {
        player.unMute();
        player.setVolume(VOLUME);
        player.playVideo();
      }
    };
    document.addEventListener('pointerdown', handler, { once: true });
    document.addEventListener('keydown', handler, { once: true });
  }

  function init(): void {
    if (document.getElementById('yt-music-host')) return;
    // Arm the unmute-on-gesture listener immediately, before the (async) YouTube
    // API finishes loading. Otherwise the user's first click can land during that
    // load window and be missed, leaving the track muted until a later interaction.
    armGesture();
    const host = document.createElement('div');
    host.id = 'yt-music-host';
    host.setAttribute('aria-hidden', 'true');
    host.style.position = 'absolute';
    host.style.left = '-9999px';
    host.style.top = '0';
    document.body.appendChild(host);

    const w = window as unknown as YTWindow;
    const create = (): void => {
      if (!w.YT) return;
      player = new w.YT.Player(host, {
        height: '120',
        width: '200',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            ready = true;
            startDesired();
          },
          // Loop the current track when it ends (state 0 = ENDED).
          onStateChange: (e) => {
            if (e.data === 0 && player && desired) {
              player.seekTo(0, true);
              player.playVideo();
            }
          },
        },
      });
    };

    if (w.YT?.Player) {
      create();
    } else {
      w.onYouTubeIframeAPIReady = create;
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  }

  function play(id: string): void {
    if (desired === id && ready) {
      // Already the desired track; just make sure it is playing.
      if (on) startDesired();
      return;
    }
    desired = id;
    if (!on) return;
    if (!player) init();
    else startDesired();
  }

  return {
    setEnabled(v) {
      on = v;
      if (!on) player?.pauseVideo();
      else if (desired) {
        if (!player) init();
        else startDesired();
      }
    },
    playMenu() {
      play(MENU_VIDEO);
    },
    playMission() {
      play(MISSION_VIDEO);
    },
    playWin() {
      play(WIN_VIDEO);
    },
    playLose() {
      play(LOSE_VIDEO);
    },
    stop() {
      desired = null;
      loaded = null;
      player?.stopVideo();
    },
  };
}
