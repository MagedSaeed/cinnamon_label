// The single media clock. Streams from the server while the download runs, then switches to the
// downloaded copy (same position, same play state) so playback can no longer stall.
(() => {
  const CL = globalThis.CL;

  CL.Player = class Player {
    constructor(video) {
      this.v = video;
      this.objUrl = null;
      this.source = "none"; // "network" | "memory" | "none"
    }

    #revoke() {
      if (this.objUrl) URL.revokeObjectURL(this.objUrl);
      this.objUrl = null;
    }

    setNetwork(url) {
      this.#revoke();
      this.v.preload = "metadata"; // don't compete with the download until the user presses play
      this.v.src = url;
      this.source = "network";
    }

    async setBlob(blob) {
      const v = this.v;
      const t = this.source === "none" ? 0 : v.currentTime || 0;
      const wasPlaying = !v.paused && !v.ended;
      const rate = v.playbackRate || 1;
      const old = this.objUrl;
      this.objUrl = URL.createObjectURL(blob);
      v.preload = "auto";
      v.src = this.objUrl;
      this.source = "memory";
      await new Promise((resolve) => {
        const done = () => {
          v.removeEventListener("loadedmetadata", done);
          resolve();
        };
        v.addEventListener("loadedmetadata", done);
        setTimeout(done, 5000);
      });
      v.defaultPlaybackRate = v.playbackRate = rate;
      if (t > 0) v.currentTime = Number.isFinite(v.duration) ? Math.min(t, v.duration) : t;
      if (wasPlaying) v.play().catch(() => {});
      if (old) URL.revokeObjectURL(old);
    }

    reset() {
      const v = this.v;
      v.pause();
      v.removeAttribute("src");
      v.load();
      this.#revoke();
      this.source = "none";
    }

    toggle() {
      const v = this.v;
      if (!v.currentSrc) return;
      if (v.paused || v.ended) {
        v.preload = "auto";
        v.play().catch(() => {});
      } else v.pause();
    }

    seekTo(t) {
      const v = this.v;
      if (!Number.isFinite(v.duration)) return;
      v.currentTime = Math.max(0, Math.min(v.duration, t));
    }

    seekBy(d) {
      this.seekTo((this.v.currentTime || 0) + d);
    }

    // Play [a, b) and stop at b. Any manual pause or seek outside the range cancels the stop.
    // Play [a, b] and stop at b; with loop, start again from a until paused (or setLoop(false)).
    playRange(a, b, { loop = false } = {}) {
      const v = this.v;
      if (!v.currentSrc || !(b > a)) return;
      this._range = [a, b];
      this._loop = !!loop;
      this.seekTo(a);
      v.preload = "auto";
      v.play().catch(() => {});
      if (!this._rangeHooked) {
        this._rangeHooked = true;
        v.addEventListener("pause", () => (this._range = null));
        v.addEventListener("seeking", () => {
          const r = this._range;
          if (r && (v.currentTime < r[0] - 0.05 || v.currentTime > r[1] + 0.05)) this._range = null;
        });
      }
      const startedAt = performance.now();
      // One watcher at a time: a newer playRange (Replay, Next segment, a card's ▶) retires this one,
      // so they don't pile up on every frame during a long review.
      const gen = (this._rangeGen = (this._rangeGen || 0) + 1);
      const watch = () => {
        const r = this._range;
        if (!r || gen !== this._rangeGen) return;
        if (v.paused) {
          // play() may not have started yet; give up if it never does.
          if (performance.now() - startedAt > 3000) this._range = null;
          else requestAnimationFrame(watch);
          return;
        }
        if (v.currentTime >= r[1]) {
          if (this._loop) {
            v.currentTime = r[0]; // again from the start (inside the range, so it isn't cancelled)
            requestAnimationFrame(watch);
            return;
          }
          this._range = null;
          v.pause();
          v.currentTime = r[1];
          return;
        }
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }

    // Turn looping on or off for the range playing now (if any).
    setLoop(on) {
      this._loop = !!on;
    }

    setRate(r) {
      this.v.defaultPlaybackRate = this.v.playbackRate = r;
    }
  };
})();
