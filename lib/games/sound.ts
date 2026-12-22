// Sonido de los juegos: efectos cortos y preferencia de silencio.
export const MUTED_KEY = "av_muted";

/** Preferencia guardada. Sin valor o sin localStorage, hay sonido. */
export function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
  } catch {
    // Sin persistencia: la elección dura lo que dure la página.
  }
}

/** Varias copias de un mismo efecto, para que dos golpes seguidos se solapen. */
export class SoundPool {
  private readonly players: HTMLAudioElement[];
  private next = 0;

  constructor(src: string, size = 4) {
    this.players = Array.from({ length: size }, () => {
      const audio = new Audio(src);
      audio.preload = "auto";
      return audio;
    });
  }

  play(): void {
    const audio = this.players[this.next];
    this.next = (this.next + 1) % this.players.length;
    audio.currentTime = 0;
    // El navegador puede bloquearlo o el archivo no cargar: se juega sin sonido.
    audio.play().catch(() => {});
  }
}
