// Open-Licensed Dark Ambient Soundtrack, Foley & Re:Zero Agony/Return WebAudio Engine for «ОПЕРАТОР»
// Supports independent BGM/Ambient volume, SFX volume, real low-pass muffling, heartbeat, tinnitus, and Return-by-Death trigger.

window.SFX = (function () {
  const SETTINGS_KEY = "operator_vn_settings_v1";
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch (_) {}

  let initialized = false;
  let muted = false;
  let bgmVol = typeof saved.bgmVol === "number" ? saved.bgmVol : 0.65;
  let sfxVol = typeof saved.sfxVol === "number" ? saved.sfxVol : 0.80;
  let isDucked = false;
  let agonyStage = 0; // 0 = normal, 1..4 = progressive dying stages

  let currentTrackKey = "";
  let activeMusic = null;
  let warAmbience = null;
  let fadeTimer = null;

  // WebAudio context + low-pass BGM filter + agony tinnitus/heartbeat nodes
  let audioCtx = null;
  let bgmFilter = null;
  const hookedMediaElements = new WeakSet();

  let tinnitusOscA = null;
  let tinnitusOscB = null;
  let tinnitusGain = null;
  let heartbeatTimer = null;
  let activeAgonyVoice = null;
  let activeAgonyFoley = [];
  let agonyFoleyTimers = [];
  let activeGunBreath = null;
  let agonyVoiceTimer = null;
  let wakeGaspTimer = null;

  const TRACKS = {
    title: "assets/audio/ost_title.mp3",
    camp: "assets/audio/ost_camp.mp3",
    tension: "assets/audio/ost_tension.mp3",
    nightmare: "assets/audio/ost_nightmare.mp3",
  };

  const MOOD_MAP = {
    title: "title",
    camp_day: "camp",
    camp_twilight: "camp",
    barracks: "camp",
    canteen: "camp",
    hq: "camp",
    armory: "tension",
    forest: "camp",
    border_dawn: "title",
    village_yard: "tension",
    village_interior: "nightmare",
    city: "title",
    barracks_night: "tension",
    medbay: "tension",
    psych_ward: "tension",
    cabin: "tension",
    swamp: "tension",
    pipe: "tension",
    sewer: "nightmare",
    camp_attack: "nightmare",
    basement: "nightmare",
    banya: "nightmare",
    square_pole: "nightmare",
  };

  const AUDIO_VER = "25";
  const SFX_POOL = {
    paper: `assets/audio/sfx_paper.mp3?v=${AUDIO_VER}`,
    gunshot: `assets/audio/sfx_gunshot.mp3?v=${AUDIO_VER}`,
    gun_cock: `assets/audio/sfx_gun_cock.mp3?v=${AUDIO_VER}`,
    explosion: `assets/audio/sfx_explosion.mp3?v=${AUDIO_VER}`,
    beartrap: `assets/audio/sfx_beartrap.mp3?v=${AUDIO_VER}`,
    drown: `assets/audio/sfx_drown.mp3?v=${AUDIO_VER}`,
    witch_call: `assets/audio/sfx_witch_call.mp3?v=${AUDIO_VER}`,
    agony_wheeze: `assets/audio/sfx_agony_wheeze.mp3?v=${AUDIO_VER}`,
    agony_gurgle: `assets/audio/sfx_agony_gurgle.mp3?v=${AUDIO_VER}`,
    agony_shock: `assets/audio/sfx_agony_shock.mp3?v=${AUDIO_VER}`,
    agony_plea: `assets/audio/sfx_agony_plea.mp3?v=${AUDIO_VER}`,
    rbd_gasp: `assets/audio/sfx_rbd_gasp.mp3?v=${AUDIO_VER}`,
    rbd_pant_mid: `assets/audio/sfx_rbd_pant_mid.mp3?v=${AUDIO_VER}`,
    rbd_cold_breath: `assets/audio/sfx_rbd_cold_breath.mp3?v=${AUDIO_VER}`,
    rbd_witch: `assets/audio/sfx_rbd_witch.mp3?v=${AUDIO_VER}`,
    gun_breath: `assets/audio/sfx_gun_breath.mp3?v=${AUDIO_VER}`,
    flesh_hit: `assets/audio/sfx_flesh_hit.mp3?v=${AUDIO_VER}`,
    blood_splatter: `assets/audio/sfx_blood_splatter.mp3?v=${AUDIO_VER}`,
    blood_drip: `assets/audio/sfx_blood_drip.mp3?v=${AUDIO_VER}`,
    body_fall: `assets/audio/sfx_body_fall.mp3?v=${AUDIO_VER}`,
    strangle_grip: `assets/audio/sfx_strangle_grip.mp3?v=${AUDIO_VER}`,
    claw_scrape: `assets/audio/sfx_claw_scrape.mp3?v=${AUDIO_VER}`,
    fire_roar: `assets/audio/sfx_fire_roar.mp3?v=${AUDIO_VER}`,
    underwater_sink: `assets/audio/sfx_underwater_sink.mp3?v=${AUDIO_VER}`,
    ear_rush: `assets/audio/sfx_ear_rush.mp3?v=${AUDIO_VER}`,
    grenade_pin: `assets/audio/sfx_grenade_pin.mp3?v=${AUDIO_VER}`,
    snow_steps: `assets/audio/sfx_snow_steps.mp3?v=${AUDIO_VER}`,
    crows_wind: `assets/audio/sfx_crows_wind.mp3?v=${AUDIO_VER}`,
    drone_dive: `assets/audio/sfx_drone_dive.mp3?v=${AUDIO_VER}`,
    blade_slash: `assets/audio/sfx_blade_slash.mp3?v=${AUDIO_VER}`,
    bone_axe: `assets/audio/sfx_bone_axe.mp3?v=${AUDIO_VER}`,
    radio_squelch: `assets/audio/sfx_radio_squelch.mp3?v=${AUDIO_VER}`,
    phone_tone: `assets/audio/sfx_phone_tone.mp3?v=${AUDIO_VER}`,
    dictaphone_click: `assets/audio/sfx_dictaphone_click.mp3?v=${AUDIO_VER}`,
    cards_deal: `assets/audio/sfx_cards_deal.mp3?v=${AUDIO_VER}`,
    bandage_wrap: `assets/audio/sfx_bandage_wrap.mp3?v=${AUDIO_VER}`,
    pills_dry: `assets/audio/sfx_pills_dry.mp3?v=${AUDIO_VER}`,
    pipe_crawl: `assets/audio/sfx_pipe_crawl.mp3?v=${AUDIO_VER}`,
    ural_brake: `assets/audio/sfx_ural_brake.mp3?v=${AUDIO_VER}`,
    heartbeat: `assets/audio/sfx_heartbeat.mp3?v=${AUDIO_VER}`,
    rewind: `assets/audio/sfx_rewind.mp3?v=${AUDIO_VER}`,
    swell: `assets/audio/sfx_swell.mp3?v=${AUDIO_VER}`,
  };

  let lastPaperAt = 0;

  function ensureCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        try {
          audioCtx = new Ctx();
          bgmFilter = audioCtx.createBiquadFilter();
          bgmFilter.type = "lowpass";
          bgmFilter.frequency.value = 19500;
          bgmFilter.Q.value = 0.85;
          bgmFilter.connect(audioCtx.destination);
        } catch (_) {
          audioCtx = null;
        }
      }
    }
    if (audioCtx && audioCtx.state === "suspended" && initialized) {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function routeMediaThroughLowpass(mediaEl) {
    if (!mediaEl || hookedMediaElements.has(mediaEl)) return;
    if (!window.location || !window.location.protocol.startsWith("http")) return;
    const ctx = ensureCtx();
    if (!ctx || !bgmFilter) return;
    try {
      const src = ctx.createMediaElementSource(mediaEl);
      src.connect(bgmFilter);
      hookedMediaElements.add(mediaEl);
    } catch (_) {}
  }

  function effectiveAgonyDuck() {
    if (agonyStage <= 0) return 1.0;
    if (agonyStage === 1) return 0.45;
    if (agonyStage === 2) return 0.25;
    if (agonyStage === 3) return 0.12;
    return 0.04;
  }

  function effectiveBgmGain() {
    if (muted) return 0;
    const base = (currentTrackKey === "nightmare" ? 0.62 : 0.54) * bgmVol;
    const duckMult = isDucked ? 0.28 : 1.0;
    return base * duckMult * effectiveAgonyDuck();
  }

  function applyLiveVolumes() {
    if (activeMusic) {
      activeMusic.volume = Math.max(0, Math.min(1, effectiveBgmGain()));
    }
    if (warAmbience) {
      const warDuck = (isDucked ? 0.35 : 1.0) * effectiveAgonyDuck();
      warAmbience.volume = muted ? 0 : Math.max(0, Math.min(1, 0.45 * bgmVol * warDuck));
    }
    updateTinnitusGain();
  }

  function updateLowpassCutoff() {
    const ctx = ensureCtx();
    if (!ctx || !bgmFilter) return;
    const now = ctx.currentTime;
    const cutoffs = [19500, 640, 320, 170, 88];
    const targetHz = cutoffs[Math.min(4, Math.max(0, agonyStage))];
    try {
      bgmFilter.frequency.cancelScheduledValues(now);
      bgmFilter.frequency.setValueAtTime(Math.max(40, bgmFilter.frequency.value), now);
      bgmFilter.frequency.exponentialRampToValueAtTime(targetHz, now + 0.45);
    } catch (_) {
      bgmFilter.frequency.value = targetHz;
    }
  }

  function playOneShot(key, vol = 0.6, rate = 1.0) {
    if (muted || sfxVol <= 0.01 || !SFX_POOL[key]) return;
    try {
      const a = new Audio(SFX_POOL[key]);
      a.volume = Math.max(0, Math.min(1, vol * sfxVol));
      a.playbackRate = rate;
      a.play().catch(() => {});
    } catch (_) {}
  }

  function crossfadeTo(trackKey) {
    if (!TRACKS[trackKey]) trackKey = "camp";
    if (currentTrackKey === trackKey && activeMusic) {
      applyLiveVolumes();
      if (!muted && activeMusic.paused && initialized) activeMusic.play().catch(() => {});
      return;
    }
    currentTrackKey = trackKey;

    const prev = activeMusic;
    const next = new Audio(TRACKS[trackKey]);
    next.crossOrigin = "anonymous";
    next.loop = true;
    next.volume = 0;
    routeMediaThroughLowpass(next);
    activeMusic = next;

    if (!muted && initialized) {
      next.play().catch(() => {});
    }

    if (fadeTimer) clearInterval(fadeTimer);
    let step = 0;
    const totalSteps = 16;
    const prevStartVol = prev ? prev.volume : 0;

    fadeTimer = setInterval(() => {
      step += 1;
      const t = step / totalSteps;
      const target = effectiveBgmGain();
      if (!muted && activeMusic === next) {
        next.volume = Math.max(0, Math.min(1, target * t));
      }
      if (prev) {
        prev.volume = Math.max(0, prevStartVol * (1 - t));
      }
      if (step >= totalSteps) {
        clearInterval(fadeTimer);
        fadeTimer = null;
        if (prev) {
          prev.pause();
          prev.src = "";
        }
      }
    }, 60);
  }

  function syncWarLayer(bgName) {
    const wantWar = bgName === "camp_attack";
    if (wantWar) {
      if (!warAmbience) {
        warAmbience = new Audio("assets/audio/amb_war.mp3");
        warAmbience.crossOrigin = "anonymous";
        warAmbience.loop = true;
        routeMediaThroughLowpass(warAmbience);
      }
      applyLiveVolumes();
      if (!muted && initialized && warAmbience.paused) {
        warAmbience.play().catch(() => {});
      }
    } else if (warAmbience) {
      warAmbience.pause();
    }
  }

  // --- WebAudio Synthesis for Heartbeat, Tinnitus, Weapon Impacts & Return by Death ---
  function synthHeartbeatPulse(intensity = 1.0) {
    if (muted || sfxVol <= 0.01) return;
    playOneShot("heartbeat", Math.min(0.95, 0.55 + intensity * 0.25), agonyStage >= 3 ? 0.82 : 0.98);
    const ctx = ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.21].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const startFreq = idx === 0 ? 64 : 52;
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(26, now + offset + 0.18);
      const peak = (idx === 0 ? 0.22 : 0.14) * sfxVol * intensity;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(peak, now + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    });
  }

  function ensureTinnitusNodes() {
    const ctx = ensureCtx();
    if (!ctx) return;
    if (tinnitusGain) return;
    tinnitusGain = ctx.createGain();
    tinnitusGain.gain.value = 0.0001;
    tinnitusGain.connect(ctx.destination);

    tinnitusOscA = ctx.createOscillator();
    tinnitusOscB = ctx.createOscillator();
    tinnitusOscA.type = "sine";
    tinnitusOscB.type = "sine";
    tinnitusOscA.frequency.value = 3940;
    tinnitusOscB.frequency.value = 3953;
    tinnitusOscA.connect(tinnitusGain);
    tinnitusOscB.connect(tinnitusGain);
    tinnitusOscA.start();
    tinnitusOscB.start();
  }

  function updateTinnitusGain() {
    if (!tinnitusGain || !audioCtx) return;
    const now = audioCtx.currentTime;
    const stageLevels = [0, 0.012, 0.025, 0.042, 0.056];
    const target = (muted || agonyStage <= 0) ? 0.00001 : stageLevels[Math.min(4, agonyStage)] * sfxVol;
    try {
      tinnitusGain.gain.cancelScheduledValues(now);
      tinnitusGain.gain.setValueAtTime(Math.max(0.00001, tinnitusGain.gain.value), now);
      tinnitusGain.gain.linearRampToValueAtTime(target, now + 0.35);
    } catch (_) {
      tinnitusGain.gain.value = target;
    }
  }

  function scheduleAgonyHeartbeat() {
    if (heartbeatTimer) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (agonyStage <= 0) return;
    const intervals = [0, 920, 690, 1080, 1650];
    const intensities = [0, 0.75, 1.0, 0.85, 0.55];
    const st = Math.min(4, agonyStage);
    synthHeartbeatPulse(intensities[st]);
    heartbeatTimer = setTimeout(scheduleAgonyHeartbeat, intervals[st]);
  }

  function stopAgonyFoley() {
    while (agonyFoleyTimers.length > 0) {
      clearTimeout(agonyFoleyTimers.pop());
    }
    while (activeAgonyFoley.length > 0) {
      const a = activeAgonyFoley.pop();
      try {
        a.pause();
        a.src = "";
      } catch (_) {}
    }
  }

  function playAgonyFoleyLayer(key, vol = 0.78, rate = 1.0, delayMs = 0) {
    if (muted || sfxVol <= 0.01 || !SFX_POOL[key]) return;
    const launch = () => {
      if (muted || sfxVol <= 0.01) return;
      try {
        const a = new Audio(SFX_POOL[key]);
        a.volume = Math.max(0, Math.min(1, vol * sfxVol));
        a.playbackRate = rate;
        activeAgonyFoley.push(a);
        a.addEventListener("ended", () => {
          const idx = activeAgonyFoley.indexOf(a);
          if (idx >= 0) activeAgonyFoley.splice(idx, 1);
        }, { once: true });
        a.play().catch(() => {});
      } catch (_) {}
    };
    if (delayMs > 0) {
      const tid = setTimeout(launch, delayMs);
      agonyFoleyTimers.push(tid);
    } else {
      launch();
    }
  }

  function stopAgonyVoice() {
    if (agonyVoiceTimer) {
      clearTimeout(agonyVoiceTimer);
      agonyVoiceTimer = null;
    }
    if (activeAgonyVoice) {
      try {
        activeAgonyVoice.pause();
        activeAgonyVoice.src = "";
      } catch (_) {}
      activeAgonyVoice = null;
    }
  }

  function stopGunBreath() {
    if (activeGunBreath) {
      try {
        activeGunBreath.pause();
        activeGunBreath.src = "";
      } catch (_) {}
      activeGunBreath = null;
    }
  }

  function playAgonyVoice(cause = "gunshot", vol = 0.86, rate = 1.0) {
    if (muted || sfxVol <= 0.01) return;
    stopAgonyVoice();
    let clipKey = "agony_wheeze";
    if (cause === "plea") {
      clipKey = "agony_plea";
    } else if (cause === "blade_throat" || cause === "drowning" || cause === "gunshot") {
      clipKey = "agony_gurgle";
    } else if (cause === "burn" || cause === "explosion" || cause === "bear_trap" || cause === "axe" || cause === "stab_wound") {
      clipKey = "agony_shock";
    }
    if (!SFX_POOL[clipKey]) return;
    try {
      const a = new Audio(SFX_POOL[clipKey]);
      a.volume = Math.max(0, Math.min(1, vol * sfxVol));
      a.playbackRate = rate;
      activeAgonyVoice = a;
      a.play().catch(() => {});
    } catch (_) {}
  }

  function setAgonyStage(stage, cause = "") {
    const nextStage = Math.max(0, Math.min(4, stage | 0));
    const prevStage = agonyStage;
    agonyStage = nextStage;
    updateLowpassCutoff();
    applyLiveVolumes();

    if (agonyStage <= 0) {
      stopAgonyAudio(false);
      return;
    }
    ensureTinnitusNodes();
    updateTinnitusGain();
    if (prevStage === 0 || prevStage !== agonyStage) {
      scheduleAgonyHeartbeat();
      if (agonyStage === 2 && prevStage !== 2) {
        // Stage 2: knees buckle, collapsing into snow/mud/boards + cause-specific physical aftermath
        if (cause === "drowning") {
          playAgonyFoleyLayer("underwater_sink", 0.85, 0.96, 0);
        } else {
          playAgonyFoleyLayer("body_fall", 0.82, 1.0, 0);
        }
        if (cause === "blade_throat" || cause === "stab_wound" || cause === "gunshot" || cause === "axe" || cause === "bear_trap") {
          playAgonyFoleyLayer("blood_drip", 0.80, 1.0, 280);
        } else if (cause === "burn" || cause === "explosion") {
          playAgonyFoleyLayer("fire_roar", 0.72, 0.94, 180);
        } else if (cause === "strangle" || cause === "withdrawal") {
          playAgonyFoleyLayer("claw_scrape", 0.78, 1.0, 220);
        }
        if (cause === "bear_trap") {
          playAgonyFoleyLayer("claw_scrape", 0.68, 0.95, 420);
        }
      } else if (agonyStage === 3 && prevStage !== 3) {
        // Stage 3: tunnel vision & blood rushing in temples + fragile anime trembling breaths
        playAgonyFoleyLayer("ear_rush", 0.82, 1.0, 0);
        if (cause === "blade_throat" || cause === "stab_wound" || cause === "gunshot" || cause === "axe") {
          playAgonyFoleyLayer("blood_drip", 0.58, 0.90, 200);
        } else if (cause === "burn" || cause === "explosion") {
          playAgonyFoleyLayer("fire_roar", 0.52, 0.86, 120);
        } else if (cause === "drowning") {
          playAgonyFoleyLayer("underwater_sink", 0.68, 0.86, 120);
        }
        if (!activeAgonyVoice || activeAgonyVoice.ended || activeAgonyVoice.paused) {
          playAgonyVoice("plea", 0.76, 1.0);
        }
      } else if (agonyStage === 4 && prevStage !== 4) {
        // Stage 4: final mid-word cutoff — deep ear-pressure surge right before 0ms Return-by-Death snap
        playAgonyFoleyLayer("ear_rush", 0.90, 0.82, 0);
      }
    }
  }

  function stopAgonyAudio(abrupt = false) {
    agonyStage = 0;
    stopAgonyVoice();
    stopAgonyFoley();
    if (heartbeatTimer) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (tinnitusGain && audioCtx) {
      const now = audioCtx.currentTime;
      try {
        tinnitusGain.gain.cancelScheduledValues(now);
        if (abrupt) {
          tinnitusGain.gain.setValueAtTime(0.00001, now);
        } else {
          tinnitusGain.gain.linearRampToValueAtTime(0.00001, now + 0.18);
        }
      } catch (_) {}
    }
    updateLowpassCutoff();
    applyLiveVolumes();
  }

  function synthSlashOrCrunch(isHeavyBone = false) {
    if (muted || sfxVol <= 0.01) return;
    const ctx = ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, isHeavyBone ? 1.8 : 2.6);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(isHeavyBone ? 420 : 1650, now);
    filt.frequency.exponentialRampToValueAtTime(isHeavyBone ? 140 : 480, now + 0.2);
    filt.Q.value = isHeavyBone ? 1.4 : 2.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    noise.connect(filt);
    filt.connect(g);
    g.connect(ctx.destination);
    noise.start(now);
  }

  function playDeathImpact(cause = "gunshot") {
    stopGunBreath();
    stopAgonyFoley();
    if (muted || sfxVol <= 0.01) return;
    if (cause === "gunshot") {
      playOneShot("gunshot", 0.92, 1.0);
      playAgonyFoleyLayer("flesh_hit", 0.86, 1.0, 45);
      playAgonyFoleyLayer("blood_splatter", 0.80, 1.0, 130);
    } else if (cause === "suicide") {
      playOneShot("gunshot", 0.95, 1.0);
      playAgonyFoleyLayer("flesh_hit", 0.88, 1.0, 30);
      playAgonyFoleyLayer("blood_splatter", 0.82, 0.96, 100);
      playAgonyFoleyLayer("ear_rush", 0.85, 0.88, 170);
    } else if (cause === "explosion" || cause === "burn") {
      playOneShot("explosion", 0.94, cause === "burn" ? 0.88 : 1.0);
      playOneShot("swell", 0.70, 0.72);
      playAgonyFoleyLayer("fire_roar", 0.88, 1.0, 150);
    } else if (cause === "bear_trap") {
      playOneShot("beartrap", 0.95, 1.0);
      playAgonyFoleyLayer("flesh_hit", 0.86, 0.94, 40);
      playAgonyFoleyLayer("blood_splatter", 0.84, 1.0, 140);
      playOneShot("swell", 0.60, 0.85);
    } else if (cause === "drowning") {
      playOneShot("drown", 0.95, 1.0);
      playAgonyFoleyLayer("underwater_sink", 0.82, 1.0, 220);
    } else if (cause === "axe") {
      playOneShot("bone_axe", 0.94, 1.0);
      playAgonyFoleyLayer("flesh_hit", 0.88, 0.90, 45);
      playAgonyFoleyLayer("blood_splatter", 0.88, 0.96, 135);
      playOneShot("swell", 0.58, 0.85);
    } else if (cause === "blade_throat" || cause === "stab_wound") {
      playOneShot("blade_slash", 0.92, 1.0);
      playAgonyFoleyLayer("flesh_hit", 0.80, 1.06, 50);
      playAgonyFoleyLayer("blood_splatter", 0.88, 1.0, 125);
      playOneShot("swell", 0.52, 0.95);
    } else if (cause === "strangle") {
      playAgonyFoleyLayer("strangle_grip", 0.90, 1.0, 0);
      synthSlashOrCrunch(false);
      playAgonyFoleyLayer("claw_scrape", 0.68, 1.04, 280);
      playOneShot("swell", 0.55, 0.78);
    } else {
      playOneShot("swell", 0.75, 0.76);
      playAgonyFoleyLayer("ear_rush", 0.78, 0.95, 100);
    }
    setTimeout(() => synthHeartbeatPulse(1.0), 150);
    if (cause !== "suicide") {
      if (agonyVoiceTimer) clearTimeout(agonyVoiceTimer);
      agonyVoiceTimer = setTimeout(() => {
        if (agonyStage > 0) playAgonyVoice(cause, 0.88, 1.0);
      }, 220);
    }
  }

  // Signature Re:Zero "Return by Death" Trigger:
  // Abrupt silence of tinnitus & choking -> Call of the Witch sting -> loop-tier Subaru waking reaction!
  function playReturnByDeath(deathCount = 1) {
    stopAgonyAudio(true);
    stopGunBreath();
    if (wakeGaspTimer) {
      clearTimeout(wakeGaspTimer);
      wakeGaspTimer = null;
    }
    if (muted || sfxVol <= 0.01) return;
    playOneShot("rbd_witch", 0.78, 1.0);
    playOneShot("witch_call", 0.65, 1.0);
    playOneShot("rewind", 0.36, 0.84);

    wakeGaspTimer = setTimeout(() => {
      wakeGaspTimer = null;
      if (deathCount <= 1) {
        playOneShot("rbd_gasp", 0.92, 1.0);
      } else if (deathCount <= 4) {
        playOneShot("rbd_pant_mid", 0.88, 1.0);
      } else {
        playOneShot("rbd_cold_breath", 0.75, 1.0);
      }
    }, 720);

    const ctx = ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sharp gasping intake of breath (0..190ms)
    const gaspLen = Math.floor(ctx.sampleRate * 0.20);
    const gaspBuf = ctx.createBuffer(1, gaspLen, ctx.sampleRate);
    const gData = gaspBuf.getChannelData(0);
    for (let i = 0; i < gaspLen; i++) {
      const t = i / gaspLen;
      const env = Math.sin(t * Math.PI) * (1 - 0.3 * t);
      gData[i] = (Math.random() * 2 - 1) * env;
    }
    const gaspSrc = ctx.createBufferSource();
    gaspSrc.buffer = gaspBuf;
    const gaspFilter = ctx.createBiquadFilter();
    gaspFilter.type = "bandpass";
    gaspFilter.frequency.setValueAtTime(620, now);
    gaspFilter.frequency.exponentialRampToValueAtTime(1950, now + 0.18);
    gaspFilter.Q.value = 2.4;
    const gaspGain = ctx.createGain();
    gaspGain.gain.setValueAtTime(0.38 * sfxVol, now);
    gaspGain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
    gaspSrc.connect(gaspFilter);
    gaspFilter.connect(gaspGain);
    gaspGain.connect(ctx.destination);
    gaspSrc.start(now);

    // 2. Dissonant psychological dread motif ("Call of the Witch" formant minor-2nd + tritone swell)
    const formant = ctx.createBiquadFilter();
    formant.type = "bandpass";
    formant.frequency.setValueAtTime(760, now + 0.03);
    formant.frequency.exponentialRampToValueAtTime(240, now + 1.45);
    formant.Q.value = 3.8;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now + 0.02);
    master.gain.linearRampToValueAtTime(0.32 * sfxVol, now + 0.14);
    master.gain.setValueAtTime(0.28 * sfxVol, now + 0.45);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    formant.connect(master);
    master.connect(ctx.destination);

    // Eb2 (77.78), E2 (82.41 - minor 2nd clash), A2 (110.0 - tritone)
    [
      { f: 77.78, bend: 74.0, type: "sawtooth" },
      { f: 82.41, bend: 83.8, type: "sawtooth" },
      { f: 110.0, bend: 103.8, type: "triangle" },
    ].forEach((cfg) => {
      const o = ctx.createOscillator();
      o.type = cfg.type;
      o.frequency.setValueAtTime(cfg.f, now + 0.03);
      o.frequency.linearRampToValueAtTime(cfg.bend, now + 1.45);
      o.connect(formant);
      o.start(now + 0.03);
      o.stop(now + 1.58);
    });

    // 3. Deep sub-bass drop
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(62, now + 0.02);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.1);
    subG.gain.setValueAtTime(0.34 * sfxVol, now + 0.02);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(now + 0.02);
    sub.stop(now + 1.2);
  }

  function init() {
    initialized = true;
    ensureCtx();
    if (activeMusic && !muted && activeMusic.paused) {
      applyLiveVolumes();
      activeMusic.play().catch(() => {});
    } else if (!activeMusic) {
      crossfadeTo(currentTrackKey || "title");
    }
    if (warAmbience && !muted && currentTrackKey === "nightmare") {
      warAmbience.play().catch(() => {});
    }
  }

  window.addEventListener("pointerdown", () => {
    if (!initialized) init();
  }, { once: true });

  return {
    get muted() { return muted; },
    get bgmVol() { return bgmVol; },
    get sfxVol() { return sfxVol; },
    init,
    setVolumes(newBgm, newSfx) {
      if (typeof newBgm === "number") bgmVol = Math.max(0, Math.min(1, newBgm));
      if (typeof newSfx === "number") sfxVol = Math.max(0, Math.min(1, newSfx));
      applyLiveVolumes();
    },
    toggleMute() {
      muted = !muted;
      applyLiveVolumes();
      if (!muted && activeMusic && activeMusic.paused) activeMusic.play().catch(() => {});
      return muted;
    },
    setMood(bgName) {
      const track = MOOD_MAP[bgName] || "camp";
      syncWarLayer(bgName);
      crossfadeTo(track);
    },
    duck(flag) {
      isDucked = Boolean(flag);
      applyLiveVolumes();
    },
    setAgonyStage,
    stopAgonyAudio,
    impact: playDeathImpact,
    returnByDeath: playReturnByDeath,
    tick() {
      const now = performance.now();
      if (now - lastPaperAt < 260) return;
      lastPaperAt = now;
      playOneShot("paper", 0.18, 0.94 + Math.random() * 0.14);
    },
    choice() {
      playOneShot("paper", 0.44, 0.90 + Math.random() * 0.12);
    },
    hover() {
      playOneShot("paper", 0.18, 1.08);
    },
    gunAim() {
      playOneShot("gun_cock", 0.88, 1.0);
      playOneShot("heartbeat", 0.85, 0.96);
      stopGunBreath();
      if (!muted && sfxVol > 0.01 && SFX_POOL.gun_breath) {
        try {
          activeGunBreath = new Audio(SFX_POOL.gun_breath);
          activeGunBreath.volume = Math.max(0, Math.min(1, 0.80 * sfxVol));
          activeGunBreath.play().catch(() => {});
        } catch (_) {}
      }
    },
    stopGunBreath,
    death() {
      playDeathImpact("gunshot");
    },
    loopShift() {
      playReturnByDeath();
    },
    bandage() {
      playOneShot("bandage_wrap", 0.85, 1.0);
    },
    pill() {
      playOneShot("pills_dry", 0.86, 1.0);
      playOneShot("swell", 0.45, 0.95);
    },
    cue(key, vol = 0.78, rate = 1.0) {
      playOneShot(key, vol, rate);
    },
  };
})();
