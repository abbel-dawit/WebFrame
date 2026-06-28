/* ============================================================
   WebFrame — app.js
   File selection · album · auto-play slideshow / digital frame
   Supports photos AND videos. Everything runs locally; no uploads.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- State ---------- */
  var state = {
    photos: [],          // { id, url, name, kind: "image" | "video" }
    order: [],           // playback order (indices into photos)
    pos: 0,              // position within order
    playing: false,
    shuffle: false,
    fit: false,          // false = contain ("Fit"), true = cover ("Fill")
    zoom: true,          // Ken Burns (images only)
    intervalMs: 4000,
    timer: null,
    rafId: null,
    activeLayer: "A",
    activeMedia: null,
    idleTimer: null
  };

  var uid = 0;

  /* ---------- File-type detection (MIME *or* extension) ---------- */
  var IMG_EXT  = ["jpg","jpeg","png","gif","webp","bmp","svg","avif","apng","jfif","ico","tif","tiff"];
  var VID_EXT  = ["mp4","webm","ogv","ogg","mov","m4v","3gp","3g2","mkv","avi"];
  var HEIC_EXT = ["heic","heif"];

  function extOf(name) {
    var m = /\.([a-z0-9]+)$/i.exec(name || "");
    return m ? m[1].toLowerCase() : "";
  }
  function kindOf(file) {
    var t = (file.type || "").toLowerCase();
    var e = extOf(file.name);
    if (t.indexOf("video/") === 0 || VID_EXT.indexOf(e) > -1) return "video";
    if (t.indexOf("image/") === 0 || IMG_EXT.indexOf(e) > -1) return "image";
    if (t.indexOf("heic") > -1 || t.indexOf("heif") > -1 || HEIC_EXT.indexOf(e) > -1) return "heic";
    return "other";
  }

  /* ---------- Elements ---------- */
  var $ = function (id) { return document.getElementById(id); };

  var landing   = $("landing");
  var appView   = $("app");
  var slideshow = $("slideshow");

  var fileInput = $("fileInput");
  var dropzone  = $("dropzone");
  var library   = $("library");
  var photoGrid = $("photoGrid");
  var countPill = $("countPill");

  var playAllBtn   = $("playAllBtn");
  var browseBtn    = $("browseBtn");
  var browseFilesBtn = $("browseFilesBtn");
  var addMoreBtn   = $("addMoreBtn");
  var addFilesBtn  = $("addFilesBtn");
  var clearBtn     = $("clearBtn");

  var ssFrame   = $("ssFrame");
  var layerA    = $("ssLayerA");
  var layerB    = $("ssLayerB");
  var ssProgress= $("ssProgress");
  var ssCurrent = $("ssCurrent");
  var ssTotal   = $("ssTotal");
  var ssCaption = $("ssCaption");
  var ssPlay    = $("ssPlay");
  var ssPlayIcon= $("ssPlayIcon");

  var toastEl = $("toast");
  var toastTimer = null;

  var PLAY_SVG  = '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>';
  var PAUSE_SVG = '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>';
  var FILM_SVG  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>';

  /* ---------- Toast ---------- */
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3000);
  }

  /* ---------- View switching ---------- */
  function showLanding() {
    stopSlideshow();
    appView.classList.remove("is-active");
    landing.classList.add("is-active");
    document.body.classList.remove("app-open");
    window.scrollTo(0, 0);
  }
  function showApp() {
    landing.classList.remove("is-active");
    appView.classList.add("is-active");
    document.body.classList.add("app-open");
  }

  /* ---------- Pickers ---------- */
  function pickMedia() { fileInput.setAttribute("accept", "image/*,video/*"); fileInput.click(); }
  function pickAny()   { fileInput.removeAttribute("accept"); fileInput.click(); }

  /* ---------- Add files ---------- */
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length) return;

    var added = 0, skipped = 0, heic = 0;
    files.forEach(function (file) {
      var kind = kindOf(file);
      if (kind === "other") { skipped++; return; }
      if (kind === "heic") heic++;
      var url;
      try { url = URL.createObjectURL(file); }
      catch (e) { skipped++; return; }
      state.photos.push({
        id: ++uid,
        url: url,
        name: file.name || ("file-" + uid),
        kind: kind === "video" ? "video" : "image"   // heic treated as image
      });
      added++;
    });

    renderLibrary();

    // One clear message — never silently do nothing.
    var parts = [];
    if (added) parts.push(added + (added === 1 ? " item added" : " items added"));
    if (skipped) parts.push(skipped + " skipped (not a photo or video)");
    if (heic) parts.push(heic + " HEIC may not display outside Safari");
    toast(parts.length ? parts.join(" · ") : "Nothing was added");
  }

  /* ---------- Library rendering ---------- */
  function renderLibrary() {
    var n = state.photos.length;
    countPill.textContent = n + (n === 1 ? " item" : " items");
    playAllBtn.disabled = n === 0;

    if (n === 0) {
      dropzone.hidden = false;
      library.hidden = true;
      photoGrid.innerHTML = "";
      return;
    }
    dropzone.hidden = true;
    library.hidden = false;
    photoGrid.innerHTML = "";

    state.photos.forEach(function (photo, index) {
      var cell = document.createElement("div");
      cell.className = "thumb";
      cell.setAttribute("draggable", "true");
      cell.dataset.index = String(index);

      if (photo.kind === "video") {
        var vid = document.createElement("video");
        vid.src = photo.url;
        vid.muted = true;
        vid.playsInline = true;
        vid.setAttribute("playsinline", "");
        vid.preload = "metadata";
        cell.appendChild(vid);

        var badge = document.createElement("span");
        badge.className = "badge";
        badge.innerHTML = FILM_SVG + "<span>Video</span>";
        cell.appendChild(badge);
      } else {
        var img = document.createElement("img");
        img.src = photo.url;
        img.alt = photo.name;
        img.loading = "lazy";
        img.addEventListener("error", function () {
          cell.classList.add("broken");
          var b = document.createElement("span");
          b.className = "badge";
          b.textContent = "Can't preview";
          cell.appendChild(b);
        });
        cell.appendChild(img);
      }

      var idx = document.createElement("span");
      idx.className = "idx";
      idx.textContent = String(index + 1);
      cell.appendChild(idx);

      var rm = document.createElement("button");
      rm.className = "rm";
      rm.setAttribute("aria-label", "Remove " + photo.name);
      rm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      rm.addEventListener("click", function (e) { e.stopPropagation(); removePhoto(photo.id); });
      cell.appendChild(rm);

      var play = document.createElement("div");
      play.className = "play-here";
      play.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
      cell.appendChild(play);

      cell.addEventListener("click", function () { startSlideshow(index); });
      attachDrag(cell, index);
      photoGrid.appendChild(cell);
    });

    var add = document.createElement("button");
    add.className = "add-more";
    add.setAttribute("aria-label", "Add more photos or videos");
    add.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    add.addEventListener("click", pickMedia);
    photoGrid.appendChild(add);
  }

  function removePhoto(id) {
    var p = state.photos.find(function (x) { return x.id === id; });
    if (p) { try { URL.revokeObjectURL(p.url); } catch (e) {} }
    state.photos = state.photos.filter(function (x) { return x.id !== id; });
    renderLibrary();
  }
  function clearAll() {
    state.photos.forEach(function (p) { try { URL.revokeObjectURL(p.url); } catch (e) {} });
    state.photos = [];
    renderLibrary();
    toast("Album cleared");
  }

  /* ---------- Drag to reorder ---------- */
  var dragFrom = null;
  function attachDrag(cell, index) {
    cell.addEventListener("dragstart", function (e) {
      dragFrom = index;
      cell.classList.add("dragging");
      try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(index)); } catch (err) {}
    });
    cell.addEventListener("dragend", function () {
      cell.classList.remove("dragging");
      Array.prototype.forEach.call(photoGrid.children, function (c) { c.classList.remove("drop-target"); });
    });
    cell.addEventListener("dragover", function (e) { e.preventDefault(); cell.classList.add("drop-target"); });
    cell.addEventListener("dragleave", function () { cell.classList.remove("drop-target"); });
    cell.addEventListener("drop", function (e) {
      e.preventDefault();
      cell.classList.remove("drop-target");
      var to = index;
      if (dragFrom === null || dragFrom === to) return;
      var moved = state.photos.splice(dragFrom, 1)[0];
      state.photos.splice(to, 0, moved);
      dragFrom = null;
      renderLibrary();
    });
  }

  /* ---------- Playback order ---------- */
  function buildOrder(startIndex) {
    var idxs = state.photos.map(function (_, i) { return i; });
    if (state.shuffle) {
      for (var i = idxs.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = idxs[i]; idxs[i] = idxs[j]; idxs[j] = t;
      }
      if (typeof startIndex === "number") {
        var at = idxs.indexOf(startIndex);
        if (at > 0) { idxs.splice(at, 1); idxs.unshift(startIndex); }
      }
      state.pos = 0;
    } else {
      state.pos = (typeof startIndex === "number" ? startIndex : 0);
    }
    state.order = idxs;
  }

  /* ---------- Media element factory ---------- */
  function makeMedia(photo) {
    var el;
    if (photo.kind === "video") {
      el = document.createElement("video");
      el.src = photo.url;
      el.muted = true;
      el.defaultMuted = true;
      el.setAttribute("muted", "");
      el.playsInline = true;
      el.setAttribute("playsinline", "");
      el.setAttribute("webkit-playsinline", "");
      el.autoplay = true;
      el.setAttribute("autoplay", "");
      el.preload = "auto";
      el.loop = false;
    } else {
      el = document.createElement("img");
      el.src = photo.url;
      el.alt = photo.name;
    }
    el.className = "ss-media";
    return el;
  }

  /* ---------- Slideshow ---------- */
  function currentPhoto() { return state.photos[state.order[state.pos]]; }

  function startSlideshow(startIndex) {
    if (state.photos.length === 0) return;
    buildOrder(startIndex);
    slideshow.classList.add("is-active");
    ssFrame.classList.toggle("fill", state.fit);
    state.activeLayer = "A";
    layerA.innerHTML = ""; layerB.innerHTML = "";
    layerA.classList.remove("show", "kb"); layerB.classList.remove("show", "kb");
    state.activeMedia = null;
    showCurrent();
    play();
  }

  function stopSlideshow() {
    pause();
    cleanupActiveMedia();
    layerA.innerHTML = ""; layerB.innerHTML = "";
    state.activeMedia = null;
    slideshow.classList.remove("is-active", "idle");
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
  }

  function cleanupActiveMedia() {
    var m = state.activeMedia;
    if (m && m.tagName === "VIDEO") { cleanupVideoHandlers(m); try { m.pause(); } catch (e) {} }
  }
  function cleanupVideoHandlers(video) {
    if (!video || !video.__handlers) return;
    var h = video.__handlers;
    video.removeEventListener("ended", h.ended);
    video.removeEventListener("timeupdate", h.timeupdate);
    video.removeEventListener("error", h.error);
    video.removeEventListener("canplay", h.canplay);
    video.removeEventListener("playing", h.playing);
    clearTimeout(video.__watchdog);
    video.__handlers = null;
  }

  function showCurrent() {
    var photo = currentPhoto();
    if (!photo) return;

    cleanupActiveMedia();

    var incoming = state.activeLayer === "A" ? layerB : layerA;
    var outgoing = state.activeLayer === "A" ? layerA : layerB;

    incoming.innerHTML = "";
    var media = makeMedia(photo);
    incoming.appendChild(media);

    incoming.classList.toggle("kb", state.zoom && photo.kind === "image");
    incoming.style.setProperty("--kb", (state.intervalMs / 1000) + "s");
    void incoming.offsetWidth; // restart Ken Burns cleanly

    incoming.classList.add("show");
    outgoing.classList.remove("show");
    setTimeout(function () {
      if (!outgoing.classList.contains("show")) outgoing.innerHTML = "";
    }, 750);

    state.activeLayer = state.activeLayer === "A" ? "B" : "A";
    state.activeMedia = media;

    ssCurrent.textContent = String(state.pos + 1);
    ssTotal.textContent = String(state.order.length);
    ssCaption.textContent = photo.name;

    setupAdvance(photo, media);
  }

  function go(delta) {
    if (state.order.length === 0) return;
    state.pos = (state.pos + delta + state.order.length) % state.order.length;
    showCurrent();
  }
  function next() { go(1); }
  function prev() { go(-1); }

  /* ---------- Advance timing (media-aware) ---------- */
  function clearTimers() {
    clearTimeout(state.timer);
    cancelAnimationFrame(state.rafId);
    state.timer = null;
  }

  function setupAdvance(photo, media) {
    clearTimers();
    if (!state.playing) { ssProgress.style.width = "0%"; return; }
    if (photo.kind === "video") startVideoSlide(media);
    else startImageTimer();
  }

  function startImageTimer() {
    clearTimers();
    var start = performance.now();
    var dur = state.intervalMs;
    function tick(now) {
      var pct = Math.min(1, (now - start) / dur);
      ssProgress.style.width = (pct * 100) + "%";
      if (pct < 1 && state.playing) state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);
    state.timer = setTimeout(function () { if (state.playing) next(); }, dur);
  }

  function startVideoSlide(video) {
    cleanupVideoHandlers(video);            // avoid duplicate listeners on resume
    var advanced = false;

    function adv() { if (advanced) return; advanced = true; if (state.playing) next(); }
    function onTime() {
      if (video.duration && isFinite(video.duration)) {
        ssProgress.style.width = Math.min(100, (video.currentTime / video.duration) * 100) + "%";
      }
    }
    function onErr() { cleanupVideoHandlers(video); startImageTimer(); } // unplayable -> time out
    function attemptPlay() {
      if (!state.playing) return;           // don't resume while paused
      var p = video.play();
      if (p && p.catch) p.catch(function () { /* will retry on canplay, watchdog covers stalls */ });
    }
    function onPlaying() { clearTimeout(video.__watchdog); }

    video.__handlers = { ended: adv, timeupdate: onTime, error: onErr, canplay: attemptPlay, playing: onPlaying };
    video.addEventListener("ended", adv);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("error", onErr);
    video.addEventListener("canplay", attemptPlay);
    video.addEventListener("playing", onPlaying);

    attemptPlay();
    // Safety net: if the video simply won't play, fall back to a timed advance.
    clearTimeout(video.__watchdog);
    video.__watchdog = setTimeout(function () {
      if (state.playing && video.paused) startImageTimer();
    }, 1600);
  }

  /* ---------- Play / pause ---------- */
  function play() {
    if (state.order.length === 0) return;
    state.playing = true;
    ssPlayIcon.innerHTML = PAUSE_SVG;
    ssPlay.setAttribute("aria-label", "Pause");
    setupAdvance(currentPhoto(), state.activeMedia);
    armIdle();
  }
  function pause() {
    state.playing = false;
    ssPlayIcon.innerHTML = PLAY_SVG;
    ssPlay.setAttribute("aria-label", "Play");
    clearTimers();
    var m = state.activeMedia;
    if (m && m.tagName === "VIDEO") { try { m.pause(); } catch (e) {} }
    slideshow.classList.remove("idle");
  }
  function togglePlay() { state.playing ? pause() : play(); }

  /* ---------- Idle (auto-hide chrome while playing) ---------- */
  function armIdle() {
    clearTimeout(state.idleTimer);
    slideshow.classList.remove("idle");
    state.idleTimer = setTimeout(function () {
      if (state.playing) slideshow.classList.add("idle");
    }, 2800);
  }
  function wake() { if (slideshow.classList.contains("is-active")) armIdle(); }

  /* ---------- Fullscreen ---------- */
  function toggleFullscreen() {
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} return; }
    var el = slideshow;
    var req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) { try { req.call(el); } catch (e) {} }
    else toast("Full screen isn't supported on this browser");
  }

  /* ---------- Wiring ---------- */
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-action]");
    if (!t) return;
    var action = t.dataset.action;
    if (action === "launch") showApp();
    else if (action === "home") showLanding();
  });

  on(fileInput, "change", function (e) {
    addFiles(e.target.files);
    fileInput.value = ""; // allow re-selecting the same file
  });

  on(browseBtn, "click", pickMedia);
  on(browseFilesBtn, "click", pickAny);
  on(addMoreBtn, "click", pickMedia);
  on(addFilesBtn, "click", pickAny);
  on(clearBtn, "click", clearAll);
  on(playAllBtn, "click", function () { startSlideshow(0); });

  on(dropzone, "click", function (e) {
    if (e.target.closest("button")) return; // let the explicit buttons handle their own clicks
    pickMedia();
  });
  on(dropzone, "keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickMedia(); }
  });

  ["dragenter", "dragover"].forEach(function (ev) {
    appView.addEventListener(ev, function (e) {
      if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") > -1) {
        e.preventDefault();
        dropzone.classList.add("drag");
      }
    });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    appView.addEventListener(ev, function (e) {
      if (ev === "dragleave" && e.relatedTarget && appView.contains(e.relatedTarget)) return;
      dropzone.classList.remove("drag");
    });
  });
  appView.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      e.preventDefault();
      addFiles(e.dataTransfer.files);
    }
  });

  on($("ssPrev"), "click", function () { prev(); wake(); });
  on($("ssNext"), "click", function () { next(); wake(); });
  on(ssPlay, "click", function () { togglePlay(); wake(); });
  on($("ssClose"), "click", stopSlideshow);
  on($("ssZoneLeft"), "click", function () { prev(); wake(); });
  on($("ssZoneRight"), "click", function () { next(); wake(); });

  on($("chipShuffle"), "click", function () {
    state.shuffle = !state.shuffle;
    this.classList.toggle("on", state.shuffle);
    this.setAttribute("aria-pressed", String(state.shuffle));
    var keep = currentPhoto();
    var keepIndex = keep ? state.photos.indexOf(keep) : 0;
    buildOrder(keepIndex);
    showCurrent();
    toast(state.shuffle ? "Shuffle on" : "Shuffle off");
    wake();
  });

  on($("speedSelect"), "change", function () {
    state.intervalMs = parseInt(this.value, 10) || 4000;
    var ph = currentPhoto();
    if (state.playing && ph && ph.kind === "image") startImageTimer();
    wake();
  });
  on($("chipSpeed"), "click", function (e) { e.stopPropagation(); wake(); });

  on($("chipFit"), "click", function () {
    state.fit = !state.fit;
    this.classList.toggle("on", state.fit);
    this.setAttribute("aria-pressed", String(state.fit));
    var lbl = this.querySelector(".lbl");
    if (lbl) lbl.textContent = state.fit ? "Fill" : "Fit";
    ssFrame.classList.toggle("fill", state.fit);
    toast(state.fit ? "Filling the frame" : "Fitting the whole photo");
    wake();
  });

  on($("chipZoom"), "click", function () {
    state.zoom = !state.zoom;
    this.classList.toggle("on", state.zoom);
    this.setAttribute("aria-pressed", String(state.zoom));
    var shown = layerA.classList.contains("show") ? layerA : layerB;
    var ph = currentPhoto();
    shown.classList.toggle("kb", state.zoom && ph && ph.kind === "image");
    toast(state.zoom ? "Slow zoom on" : "Slow zoom off");
    wake();
  });

  on($("chipFull"), "click", function () { toggleFullscreen(); wake(); });

  ["mousemove", "touchstart", "click"].forEach(function (ev) {
    slideshow.addEventListener(ev, wake, { passive: true });
  });

  document.addEventListener("keydown", function (e) {
    if (!slideshow.classList.contains("is-active")) return;
    switch (e.key) {
      case " ": e.preventDefault(); togglePlay(); wake(); break;
      case "ArrowRight": next(); wake(); break;
      case "ArrowLeft": prev(); wake(); break;
      case "f": case "F": toggleFullscreen(); break;
      case "Escape": if (!document.fullscreenElement) stopSlideshow(); break;
    }
  });

  var touchX = null, touchY = null;
  ssFrame.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }
  }, { passive: true });
  ssFrame.addEventListener("touchend", function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? next() : prev(); wake(); }
    touchX = touchY = null;
  }, { passive: true });

  /* ---------- Theme ---------- */
  var THEME_KEY = "webframe-theme";
  function readStoredTheme() { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
  function writeStoredTheme(v) { try { localStorage.setItem(THEME_KEY, v); } catch (e) {} }

  function applyTheme(theme) {
    var light = theme === "light";
    if (light) document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#FBFAF8" : "#0D0D0F");

    Array.prototype.forEach.call(document.querySelectorAll("[data-theme-toggle]"), function (btn) {
      btn.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
      btn.setAttribute("aria-pressed", String(light));
    });
  }
  function toggleTheme() {
    var isLight = document.documentElement.getAttribute("data-theme") === "light";
    var next = isLight ? "dark" : "light";
    applyTheme(next);
    writeStoredTheme(next);
  }

  /* ---------- Init ---------- */
  applyTheme(readStoredTheme() === "light" ? "light" : "dark");
  Array.prototype.forEach.call(document.querySelectorAll("[data-theme-toggle]"), function (btn) {
    btn.addEventListener("click", toggleTheme);
  });
  renderLibrary();
  if (location.hash === "#app") showApp();

})();
