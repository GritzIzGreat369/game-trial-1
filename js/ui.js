"use strict";

class UI {
  constructor(game) {
    this.game = game;
    this.$ = (id) => document.getElementById(id);

    this.menu = this.$("menu");
    this.levelselect = this.$("levelselect");
    this.pause = this.$("pause");
    this.win = this.$("win");
    this.hud = this.$("hud");

    this.attemptsEl = this.$("attempts");
    this.bestEl = this.$("best");
    this.barEl = this.$("progress-bar");
    this.progTextEl = this.$("progress-text");

    this._wire();
    this._wireGameCallbacks();
    this.showMenu();
  }

  hideAllOverlays() {
    for (const el of [this.menu, this.levelselect, this.pause, this.win]) el.classList.add("hidden");
  }

  showMenu() {
    this.game.quit();
    this.hideAllOverlays();
    this.hud.classList.add("hidden");
    this.menu.classList.remove("hidden");
  }

  showLevelSelect() {
    this.game.quit();
    this.hideAllOverlays();
    this.hud.classList.add("hidden");
    this._buildLevelGrid();
    this.levelselect.classList.remove("hidden");
  }

  showPause() {
    this.pause.classList.remove("hidden");
  }
  hidePause() {
    this.pause.classList.add("hidden");
  }

  startLevel(idx) {
    this.currentIdx = idx;
    this.hideAllOverlays();
    this.hud.classList.remove("hidden");
    this._setBest(LEVELS[idx].id);
    this.game.start(idx);
  }

  _buildLevelGrid() {
    const grid = this.$("level-grid");
    grid.innerHTML = "";
    LEVELS.forEach((lv, i) => {
      const best = this.game.bestFor(lv.id);
      const card = document.createElement("div");
      card.className = "level-card";
      card.style.background = `linear-gradient(140deg, ${lv.theme.sky[1]}, ${lv.theme.sky[0]})`;
      card.style.borderColor = lv.theme.accent;
      card.innerHTML = `
        <div class="lc-name" style="color:${lv.theme.accent}">${lv.name}</div>
        <div class="lc-diff">${lv.difficulty}</div>
        <div class="lc-desc">${lv.desc}</div>
        <div class="lc-best" style="color:${lv.theme.accent}">${best}%</div>
        <div class="lc-bar" style="width:${best}%; background:${lv.theme.accent}"></div>
      `;
      card.addEventListener("click", () => this.startLevel(i));
      grid.appendChild(card);
    });
  }

  _setBest(id) {
    this.bestEl.textContent = "Best " + this.game.bestFor(id) + "%";
  }

  _wireGameCallbacks() {
    const g = this.game;
    g.onAttempt = (n) => { this.attemptsEl.textContent = "Attempt " + n; };
    g.onProgress = (p) => {
      const pct = Math.round(p * 100);
      this.barEl.style.width = pct + "%";
      this.progTextEl.textContent = pct + "%";
    };
    g.onDeath = () => { this._setBest(LEVELS[this.currentIdx].id); };
    g.onWin = (info) => {
      this._setBest(LEVELS[this.currentIdx].id);
      this.$("win-stats").textContent =
        `${LEVELS[this.currentIdx].name} — cleared in ${info.attempts} attempt${info.attempts === 1 ? "" : "s"}!`;
      this.win.classList.remove("hidden");
      this.$("btn-next").style.display =
        this.currentIdx < LEVELS.length - 1 ? "" : "none";
    };
  }

  _wire() {
    const g = this.game;

    // menu
    this.$("btn-play").addEventListener("click", () => { Audio.resume(); this.showLevelSelect(); });
    this.$("btn-howto").addEventListener("click", () => this.$("howto").classList.toggle("hidden"));
    this.$("btn-back-menu").addEventListener("click", () => this.showMenu());

    // pause
    this.$("btn-resume").addEventListener("click", () => { this.hidePause(); g.resume(); });
    this.$("btn-restart").addEventListener("click", () => { this.hidePause(); g.restart(); });
    this.$("btn-quit").addEventListener("click", () => this.showLevelSelect());

    // win
    this.$("btn-next").addEventListener("click", () => {
      if (this.currentIdx < LEVELS.length - 1) this.startLevel(this.currentIdx + 1);
    });
    this.$("btn-replay").addEventListener("click", () => this.startLevel(this.currentIdx));
    this.$("btn-win-levels").addEventListener("click", () => this.showLevelSelect());

    // mute
    const muteBtn = this.$("mute-btn");
    muteBtn.addEventListener("click", () => {
      const m = !Audio.isMuted();
      Audio.setMuted(m);
      muteBtn.textContent = m ? "🔇" : "🔊";
    });
  }
}
