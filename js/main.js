"use strict";

(function () {
  const canvas = document.getElementById("game");
  const game = new Game(canvas);
  const ui = new UI(game);

  const isPlaying = () => game.state === "playing" || game.state === "dead";

  function handleJumpDown(e) {
    if (game.state === "playing") {
      game.pressJump();
      if (e) e.preventDefault();
    }
  }
  function handleJumpUp() {
    game.releaseJump();
  }

  // keyboard
  const jumpKeys = new Set(["Space", "ArrowUp", "KeyW"]);
  window.addEventListener("keydown", (e) => {
    if (jumpKeys.has(e.code)) {
      if (!e.repeat) handleJumpDown(e);
      else if (e) e.preventDefault();
      return;
    }
    if (e.code === "Escape" || e.code === "KeyP") {
      if (game.state === "playing") { game.pause(); ui.showPause(); }
      else if (game.state === "paused") { ui.hidePause(); game.resume(); }
    }
    if (e.code === "KeyR" && isPlaying()) {
      game.restart();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (jumpKeys.has(e.code)) handleJumpUp();
  });

  // mouse / touch on the canvas area
  const wrap = document.getElementById("game-wrap");
  wrap.addEventListener("mousedown", (e) => {
    if (e.target.closest("button") || e.target.closest(".level-card")) return;
    handleJumpDown(e);
  });
  window.addEventListener("mouseup", handleJumpUp);
  wrap.addEventListener("touchstart", (e) => {
    if (e.target.closest("button") || e.target.closest(".level-card")) return;
    handleJumpDown(e);
  }, { passive: false });
  window.addEventListener("touchend", handleJumpUp);

  // pause when tab loses focus mid-run
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.state === "playing") { game.pause(); ui.showPause(); }
  });

  // expose for debugging / testing
  window.__game = game;
  window.__ui = ui;
})();
