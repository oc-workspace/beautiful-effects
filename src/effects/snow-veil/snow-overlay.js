/*!
 * snow-overlay.js - transparent falling snow for any web page. No dependencies.
 *
 * <script src="snow-overlay.js" data-density="140" defer></script>
 *
 * Optional attributes: data-density, data-speed, data-size, data-wind, data-opacity,
 * data-color, data-z-index. Add data-manual to skip the automatic start, then call
 * SnowOverlay.create({ target, density, ... }), which returns { set, pause, resume, destroy }.
 */
(function (root) {
  "use strict";

  var DEFAULTS = {
    target: null, // an element with a position; null covers the whole viewport
    density: 140, // flakes per 1280 x 720 of area
    speed: 1,
    size: 1,
    wind: 8, // negative blows left
    opacity: 0.9,
    color: "#ffffff",
    zIndex: 9999,
  };
  var MAX_FLAKES = 900;
  var LAYERS = 3;

  function create(options) {
    var opts = Object.assign({}, DEFAULTS, options);
    var target = opts.target;
    var canvas = document.createElement("canvas");
    var ctx = canvas.getContext("2d");
    var motion = root.matchMedia("(prefers-reduced-motion: reduce)");
    var flakes = [];
    var width = 1;
    var height = 1;
    var frame = 0;
    var last = 0;
    var paused = false;

    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "display:block;margin:0;border:0;top:0;left:0;width:100%;height:100%;pointer-events:none;position:" +
      (target ? "absolute" : "fixed");
    canvas.style.zIndex = String(opts.zIndex);
    (target || document.body).appendChild(canvas);

    function flake(anywhere) {
      var near = Math.random();
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -8,
        near: near,
        layer: Math.min(LAYERS - 1, Math.floor(near * LAYERS)),
        phase: Math.random() * Math.PI * 2,
      };
    }

    function resize() {
      var ratio = Math.min(root.devicePixelRatio || 1, 2);
      var nextW = Math.max(1, canvas.clientWidth);
      var nextH = Math.max(1, canvas.clientHeight);
      flakes.forEach(function (f) {
        f.x *= nextW / width;
        f.y *= nextH / height;
      });
      width = nextW;
      height = nextH;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      render(0);
    }

    function render(dt) {
      var count = Math.min(MAX_FLAKES, Math.round((opts.density * width * height) / (1280 * 720)));
      while (flakes.length < count) flakes.push(flake(true));
      flakes.length = count;

      ctx.clearRect(0, 0, width, height);
      // Someone who asks for less motion gets a clean page instead of snow.
      if (motion.matches) return;

      ctx.fillStyle = opts.color;
      for (var layer = 0; layer < LAYERS; layer++) {
        ctx.globalAlpha = opts.opacity * (0.45 + (0.55 * layer) / (LAYERS - 1));
        ctx.beginPath();
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          if (f.layer !== layer) continue;
          var fall = 26 + f.near * 58;
          var r = (0.9 + f.near * 2.6) * opts.size;
          f.phase += dt * 1.4;
          f.y += fall * opts.speed * dt;
          f.x += (opts.wind * (fall / 28) + Math.sin(f.phase) * 13) * dt;
          if (f.y > height + 8) flakes[i] = f = flake(false);
          if (f.layer !== layer) continue;
          if (f.x < -8) f.x = width + 7;
          else if (f.x > width + 8) f.x = -7;
          ctx.moveTo(f.x + r, f.y);
          ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      render(dt);
      frame = root.requestAnimationFrame(tick);
    }

    function resume() {
      paused = false;
      last = 0;
      root.cancelAnimationFrame(frame);
      frame = root.requestAnimationFrame(tick);
    }

    function pause() {
      paused = true;
      root.cancelAnimationFrame(frame);
    }

    var observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resume();

    return {
      set: function (changes) {
        Object.assign(opts, changes);
        canvas.style.zIndex = String(opts.zIndex);
        if (paused) render(0);
      },
      pause: pause,
      resume: resume,
      destroy: function () {
        pause();
        observer.disconnect();
        canvas.remove();
      },
    };
  }

  root.SnowOverlay = { create: create };

  // Automatic start when loaded with a plain script tag.
  var script = typeof document !== "undefined" ? document.currentScript : null;
  if (!script || script.dataset.manual !== undefined) return;

  var fromTag = {};
  ["density", "speed", "size", "wind", "opacity", "zIndex"].forEach(function (key) {
    var value = parseFloat(script.dataset[key]);
    if (!isNaN(value)) fromTag[key] = value;
  });
  if (script.dataset.color) fromTag.color = script.dataset.color;

  function start() {
    root.SnowOverlay.instance = create(fromTag);
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})(typeof window !== "undefined" ? window : globalThis);
