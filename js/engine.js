// Runtime Visual Novel Engine for «ОПЕРАТОР» (v19 — Post-Playtest Full Audit Edition)

(function () {
  const DATA = window.STORY_DATA;
  const ASSET_VER = "26";
  const SAVE_KEY = "operator_vn_autosave_v3";
  const ENDINGS_KEY = "operator_vn_endings_v1";
  const SEEN_KEY = "operator_vn_seen_v1";
  const SETTINGS_KEY = "operator_vn_settings_v1";

  const NPC_META = {
    kampo: { name: "Кампо", nameEn: "Kampo", img: `assets/chars/kampo.png?v=${ASSET_VER}` },
    seryi: { name: "Серый", nameEn: "Seryi", img: `assets/chars/seryi.png?v=${ASSET_VER}` },
    filin: { name: "Филин", nameEn: "Filin", img: `assets/chars/filin.png?v=${ASSET_VER}` },
    fara: { name: "Фара", nameEn: "Fara", img: `assets/chars/fara.png?v=${ASSET_VER}` },
    tom: { name: "Незнакомец", nameEn: "Stranger", img: `assets/chars/tom.png?v=${ASSET_VER}` },
    tom_cold: { name: "Незнакомец", nameEn: "Stranger", img: `assets/chars/tom_cold.png?v=${ASSET_VER}` },
    pelei: { name: "Бледный парень", nameEn: "Pale Guy", img: `assets/chars/pelei.png?v=${ASSET_VER}` },
    lieutenant: { name: "Лейтенант", nameEn: "Lieutenant", img: `assets/chars/lieutenant.png?v=${ASSET_VER}` },
  };

  const BG_FALLBACKS = {
    armory: "hq",
    village_yard: "border_dawn",
    village_interior: "cabin",
    camp_twilight: "camp_day",
    sewer: "pipe",
    psych_ward: "medbay",
  };

  const CHAR_EMOTION_FAMILIES = {
    pelei: ["pelei", "pelei_panic", "pelei_tears", "pelei_relief"],
    kampo: ["kampo", "kampo_manic", "kampo_cold", "kampo_angry"],
    tom: ["tom", "tom_cold", "tom_rage", "tom_sad", "tom_smirk"],
    tom_cold: ["tom_cold", "tom", "tom_rage", "tom_sad", "tom_smirk"],
    seryi: ["seryi", "seryi_grim", "seryi_shout", "seryi_laugh"],
    filin: ["filin", "filin_tense", "filin_shock", "filin_smirk"],
    fara: ["fara", "fara_terror", "fara_shock", "fara_smile"],
    lieutenant: ["lieutenant", "lieutenant_shout", "lieutenant_tired", "lieutenant_smirk"],
  };

  const INSTALLED_EMOTIONS = new Set([
    "pelei_panic", "pelei_tears", "pelei_relief",
    "kampo_manic", "kampo_cold", "kampo_angry",
    "tom_cold", "tom_rage", "tom_sad", "tom_smirk",
    "seryi_grim", "seryi_shout", "seryi_laugh",
    "filin_tense", "filin_shock", "filin_smirk",
    "fara_terror", "fara_shock", "fara_smile",
    "lieutenant_shout", "lieutenant_tired", "lieutenant_smirk",
  ]);

  const CHECKPOINT_HUBS = new Set([
    "fe814eb47b1125e4",
    "474f1cd1757fee6d",
    "b47f227e93a6030a",
    "2c0e88e012f95a28",
    "d3b231ef84f40691",
    "0791296587daa834",
    "7c91e9b201a42065",
    "1b471ea6cb7ea60e",
    "25175146352642f6",
    "be215279b4c208f1",
    "7dcb932051435d40",
  ]);

  let unlockedEndings = {};
  let seenNodes = new Set();
  const browserPrefersRu = ((navigator.language || "").toLowerCase().startsWith("ru"));
  let settings = { bgmVol: 0.65, sfxVol: 0.80, textSpeed: "normal", lang: browserPrefersRu ? "ru" : "en" };
  try {
    unlockedEndings = JSON.parse(localStorage.getItem(ENDINGS_KEY) || "{}");
    seenNodes = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
    const sv = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (typeof sv.bgmVol === "number") settings.bgmVol = sv.bgmVol;
    if (typeof sv.sfxVol === "number") settings.sfxVol = sv.sfxVol;
    if (sv.textSpeed) settings.textSpeed = sv.textSpeed;
    if (sv.lang === "en" || sv.lang === "ru") settings.lang = sv.lang;
  } catch (_) {}

  function isEn() {
    return settings.lang === "en";
  }

  function L(ruStr, enStr) {
    return settings.lang === "en" ? enStr : ruStr;
  }

  function getPlayerCallsign() {
    if (!state || !state.name || state.name === "Оператор" || state.name === "Operator") {
      return isEn() ? "Operator" : "Оператор";
    }
    return state.name;
  }

  window.SFX.setVolumes(settings.bgmVol, settings.sfxVol);

  let state = null;
  let typingTimer = null;
  let shiftBannerTimer1 = null;
  let shiftBannerTimer2 = null;
  let pendingShiftRenderFn = null;
  let loopTransitionTimer = null;
  let bgSwapToken = 0;
  let bgClearTimer = null;
  let fullCurrentHtml = "";
  let isTyping = false;
  let activeBgSlot = "a";

  let currentNode = null;
  let currentBeats = [];
  let beatIdx = 0;
  let choiceOverlayOpen = false;
  let gunDrawn = false;
  let wasChoiceOpenBeforeGun = false;
  let sceneCharEmotion = {};
  const preloadedSprites = new Map();
  const resolvedBgCache = new Map();

  // DOM refs
  const elApp = document.getElementById("app");
  const elStage = document.getElementById("game-stage");
  const elCornerActions = document.getElementById("vn-corner-actions");
  const elTitle = document.getElementById("title-screen");
  const elBgA = document.getElementById("bg-a");
  const elBgB = document.getElementById("bg-b");
  const elFlash = document.getElementById("fx-flash");
  const elShiftCard = document.getElementById("shift-card");
  const elShiftTitle = document.getElementById("shift-card-title");
  const elShiftSub = document.getElementById("shift-card-sub");

  const elVnStage = document.getElementById("vn-stage");
  const elStory = document.getElementById("story-text");
  const elNpcName = document.getElementById("npc-nameplate");
  const elNextInd = document.getElementById("vn-next-indicator");

  const elChoiceLayer = document.getElementById("vn-choice-layer");
  const elWidget = document.getElementById("custom-widget");
  const elChoices = document.getElementById("choices-box");
  const elMnoska = document.getElementById("mnoska-banner");

  const btnLookSelf = document.getElementById("btn-look-self");
  const btnShootSelf = document.getElementById("btn-shoot-self");
  const btnHudLang = document.getElementById("btn-hud-lang");
  const btnTitleLang = document.getElementById("btn-title-lang");
  const btnHudLog = document.getElementById("btn-hud-log");
  const btnHudMenu = document.getElementById("btn-hud-menu");

  const elSelfOverlay = document.getElementById("self-overlay");
  const elPauseOverlay = document.getElementById("pause-overlay");
  const elLogOverlay = document.getElementById("log-overlay");
  const elSettingsOverlay = document.getElementById("settings-overlay");
  const elModal = document.getElementById("modal-overlay");
  const elModalTitle = document.getElementById("modal-title");
  const elModalBody = document.getElementById("modal-body");

  // 1.1 Always blur buttons after click so Space/Enter NEVER re-triggers last HUD button!
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn) {
      setTimeout(() => btn.blur(), 0);
    }
  });

  function preloadSpriteUrl(url) {
    if (!url || preloadedSprites.has(url)) return;
    const im = new Image();
    im.src = url;
    preloadedSprites.set(url, im);
  }

  function preloadNodeSprites(node) {
    if (!node) return;
    const chars = new Set(node.cast || []);
    (node.beats || []).forEach((b) => {
      if (Array.isArray(b.cast)) b.cast.forEach((c) => chars.add(c));
      if (b.emotion && INSTALLED_EMOTIONS.has(b.emotion)) {
        preloadSpriteUrl(`assets/chars/${b.emotion}.png?v=${ASSET_VER}`);
      }
    });
    chars.forEach((c) => {
      const fam = CHAR_EMOTION_FAMILIES[c] || [c];
      fam.forEach((emo) => {
        preloadSpriteUrl(`assets/chars/${emo}.png?v=${ASSET_VER}`);
      });
    });
  }

  function samePerson(slotKey, speakerKey) {
    if (!slotKey || !speakerKey) return false;
    if (slotKey === speakerKey) return true;
    const isSlotTom = slotKey === "tom" || slotKey === "tom_cold";
    const isSpkTom = speakerKey === "tom" || speakerKey === "tom_cold";
    return isSlotTom && isSpkTom;
  }

  // Fallback-only emotion inference on current spoken line (bilingual RU + EN, no calm false positives)
  function resolveEmotionImg(charKey, rawChunk) {
    const t = (rawChunk || "").toLowerCase().replace(/ё/g, "е");
    let cand = "";

    if (charKey === "pelei") {
      if (/(слез|плач|рыда|умоля|всхлип|ради бога|пощад|tears|sob|weep|beg|for god's sake|mercy)/.test(t)) cand = "pelei_tears";
      else if (/(убили|боюсь|страш|тряс|помоги|умр|мины|гранат|окруж|собаки|killed|scared|afraid|trembl|help me|die|mines|grenade|surround|dogs)/.test(t)) cand = "pelei_panic";
      else if (/(выбрал|улыб|спасиб|передохн|рад слышать|made it out|smil|thank|catch our breath|glad to hear)/.test(t)) cand = "pelei_relief";
    } else if (charKey === "kampo") {
      if (/(ха-ха|хохоч|разделоч|ирони|безум|скальпел|солень|ha-ha|chuckle|butcher|ironic|scalpel|pickled)/.test(t)) cand = "kampo_manic";
      else if (/(злит|раздраж|дурак|идиот|сорв|угрож|жалк|idiot|fool|pathetic|threaten|snap)/.test(t)) cand = "kampo_angry";
      else if (/(серьез|сухо|холодн|осмотр|швы|диагноз|coldly|dryly|stitches|diagnosis|examine)/.test(t)) cand = "kampo_cold";
    } else if (charKey === "tom" || charKey === "tom_cold") {
      if (/(заткни|мраз|твар|предал|сученыш|убью|сдох|ненавиж|издеваеш|shut up|scum|bastard|betray|kill you|mocking me|fucking)/.test(t)) cand = "tom_rage";
      else if (/(мари|не сберег|скуча|груст|прости, парень|mari\b|couldn't save|miss her|sorry, kid)/.test(t)) cand = "tom_sad";
      else if (/(усмех|ухмыл|попалс|хитр|капитулянт|smirk|grin|gotcha|clever|surrender)/.test(t)) cand = "tom_smirk";
      else if (charKey === "tom_cold") return NPC_META.tom_cold.img;
    } else if (charKey === "seryi") {
      if (/(ложись|бегом|в укрыт|воздух!|тревог|get down|take cover|incoming|move it!)/.test(t)) cand = "seryi_shout";
      else if (/(ха-ха|ржет|хохоч|скалит|шутк|байк|laughs|barks a laugh|grins|ha-ha)/.test(t)) cand = "seryi_laugh";
      else if (/(нахмур|мрачн|двухсот|потер|карател|грязь не подписывал|удавка|frowns|grim|body bag|kia|noose|didn't sign up)/.test(t)) cand = "seryi_grim";
    } else if (charKey === "fara") {
      if (/(осколк|ранен|не успеваю|ногу свело|я бы там остался|убьет|shrapnel|wounded|won't make it|cramped|kill us)/.test(t)) cand = "fara_terror";
      else if (/(вздрог|испуг|шарах|дрож|flinch|startl|shiver)/.test(t)) cand = "fara_shock";
      else if (/(улыб|невест|девчонк|домой верн|smil|fiancee|girl back home|get home)/.test(t)) cand = "fara_smile";
    } else if (charKey === "filin") {
      if (/(зацепило|взрыв|гранат|шарах|осек|hit!|blast|grenade|flinch)/.test(t)) cand = "filin_shock";
      else if (/(усмех|уголк|хмык|smirk|snort|half-smile)/.test(t)) cand = "filin_smirk";
      else if (/(тише|враг|засад|прищур|сбежались|quiet|ambush|squint|enemy)/.test(t)) cand = "filin_tense";
    } else if (charKey === "lieutenant") {
      if (/(расстрел|трибунал|казн|предател|огонь!|выполнять!|отставить панику|firing squad|court-martial|traitor|fire!|carry it out|belay that)/.test(t)) cand = "lieutenant_shout";
      else if (/(усмех|ухмыл|похваль|smirk|commend)/.test(t)) cand = "lieutenant_smirk";
      else if (/(отрезал|снабжен|устал|потер|вздыха|не спал|sighs|exhausted|supplies|haven't slept)/.test(t)) cand = "lieutenant_tired";
    }

    if (cand && INSTALLED_EMOTIONS.has(cand)) {
      return `assets/chars/${cand}.png?v=${ASSET_VER}`;
    }
    return NPC_META[charKey] ? NPC_META[charKey].img : "";
  }

  function freshState() {
    return {
      nodeId: DATA.startNode,
      lastHubId: "fe814eb47b1125e4",
      name: "Оператор",
      knownTomName: false,
      knownPeleiName: false,
      sanity: 80,
      hp: 0.0,
      rep: 0,
      deaths: 0,
      shift: 1,
      witnessedDeaths: 0,
      cruelty: 0,
      drugsTaken: 0,
      ptsd: false,
      addicted: false,
      sadism: false,
      mentalShield: false,
      painShield: false,
      bandage: 0,
      sedative: 0,
      painkiller: 0,
      hasKampoDose: false,
      role: "hospital",
      hqVisits: 0,
      metKampo: false,
      metPelei: false,
      faraDead: false,
      liedToTom: false,
      evadedTomWho: false,
      stabbedOnWho: false,
      basementRefusals: 0,
      diedToTom: false,
      diedBelongings: false,
      diedPipeGrenade: false,
      reportedPelei: false,
      reportedKampo: false,
      lastDeathCause: "",
      lastDeathType: "",
      loopedAtHub: "",
      checkpoints: {},
      backlog: [],
    };
  }

  function snapshotTimeline(s) {
    return {
      hp: s.hp,
      rep: s.rep,
      bandage: s.bandage,
      sedative: s.sedative,
      painkiller: s.painkiller,
      hasKampoDose: s.hasKampoDose,
      role: s.role,
      metKampo: s.metKampo,
      metPelei: s.metPelei,
      faraDead: s.faraDead,
      liedToTom: s.liedToTom,
      evadedTomWho: s.evadedTomWho,
      stabbedOnWho: s.stabbedOnWho,
      basementRefusals: 0,
      reportedPelei: s.reportedPelei,
      reportedKampo: s.reportedKampo,
    };
  }

  function restoreTimelineOnLoop(targetHubId) {
    const snap = state.checkpoints[targetHubId];
    if (snap) {
      Object.assign(state, JSON.parse(JSON.stringify(snap)));
    } else {
      state.hp = Math.max(state.hp, -0.5);
      state.liedToTom = false;
      state.evadedTomWho = false;
      state.stabbedOnWho = false;
      state.basementRefusals = 0;
    }
    // Reset current shift's read backlog on shift loop
    state.backlog = [];
  }

  function hasValidSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.nodeId || !DATA.nodes[parsed.nodeId]) return false;
      const n = DATA.nodes[parsed.nodeId];
      if (n.ending) return false;
      return true;
    } catch (_) {
      return false;
    }
  }

  function saveGame() {
    if (!state) return;
    const n = DATA.nodes[state.nodeId];
    if (n && n.ending) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    }
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seenNodes)));
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function unlockEnding(endingObj) {
    if (!endingObj) return;
    unlockedEndings[endingObj.code] = endingObj.title;
    localStorage.setItem(ENDINGS_KEY, JSON.stringify(unlockedEndings));
    updateEndingsCounters();
  }

  function updateEndingsCounters() {
    const cnt = Object.keys(unlockedEndings).length;
    const elCnt = document.getElementById("title-endings-count");
    if (elCnt) elCnt.textContent = `${cnt}/${DATA.totalEndings}`;
  }

  function triggerFlash(cls) {
    elFlash.className = cls;
    setTimeout(() => {
      elFlash.className = "";
    }, 180);
  }

  function triggerCameraShake(tier = "medium") {
    const cls = tier === "heavy" ? "shake-heavy" : "shake-medium";
    elApp.classList.remove("shake-medium", "shake-heavy");
    void elApp.offsetWidth;
    elApp.classList.add(cls);
    setTimeout(() => elApp.classList.remove(cls), tier === "heavy" ? 540 : 360);
  }

  // Live 2D Atmospheric Particle Layer
  let currentAtmoKind = "snow";
  (function initAtmosphereCanvas() {
    const cvs = document.getElementById("atmo-canvas");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    let w = 0, h = 0;
    const particles = [];
    const COUNT = 54;

    function resize() {
      w = cvs.width = window.innerWidth;
      h = cvs.height = window.innerHeight;
    }
    window.addEventListener("resize", resize);
    resize();

    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2.4,
        vx: -0.3 + Math.random() * 0.6,
        vy: 0.25 + Math.random() * 0.85,
        a: 0.15 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function step(ts) {
      ctx.clearRect(0, 0, w, h);
      const t = ts * 0.001;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (currentAtmoKind === "embers") {
          p.y -= p.vy * 1.45 + 0.35;
          p.x += Math.sin(t * 1.8 + p.phase) * 0.75 + 0.25;
          if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
          if (p.x > w + 10) p.x = -10;
          ctx.fillStyle = i % 3 === 0
            ? `rgba(235, 125, 45, ${p.a * 0.85})`
            : `rgba(180, 175, 168, ${p.a * 0.42})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, i % 3 === 0 ? p.r * 0.95 : p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (currentAtmoKind === "steam") {
          p.y -= p.vy * 0.55;
          p.x += Math.sin(t * 0.7 + p.phase) * 0.45;
          if (p.y < -30) { p.y = h + 30; p.x = Math.random() * w; }
          ctx.fillStyle = `rgba(215, 220, 222, ${p.a * 0.14})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 8.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (currentAtmoKind === "dust") {
          p.y += Math.sin(t * 0.6 + p.phase) * 0.18;
          p.x += Math.cos(t * 0.45 + p.phase) * 0.18;
          ctx.fillStyle = `rgba(222, 210, 185, ${p.a * 0.24})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.68, 0, Math.PI * 2);
          ctx.fill();
        } else {
          p.y += p.vy * 0.72;
          p.x += Math.sin(t * 0.9 + p.phase) * 0.48 - 0.22;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          if (p.x < -10) p.x = w + 10;
          ctx.fillStyle = `rgba(226, 228, 232, ${p.a * 0.42})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  })();

  // Section 4: 100% solid opaque shift transition card — defers revealing new scene until solid phase completes!
  function flushPendingShiftRender() {
    if (pendingShiftRenderFn) {
      const fn = pendingShiftRenderFn;
      pendingShiftRenderFn = null;
      fn();
    }
    elApp.classList.remove("shift-blackout");
  }

  function showShiftBanner(shiftNum, subtitle, onReadyBehindCurtain) {
    if (shiftBannerTimer1) clearTimeout(shiftBannerTimer1);
    if (shiftBannerTimer2) clearTimeout(shiftBannerTimer2);
    flushPendingShiftRender();

    elShiftTitle.textContent = isEn() ? `SHIFT ${shiftNum}` : `СМЕНА ${shiftNum}`;
    elShiftSub.textContent = subtitle || "";
    elApp.classList.add("shift-blackout");
    elShiftCard.classList.remove("hidden", "fade-out");

    if (typeof onReadyBehindCurtain === "function") {
      pendingShiftRenderFn = onReadyBehindCurtain;
    }

    shiftBannerTimer1 = setTimeout(() => {
      flushPendingShiftRender();
      elShiftCard.classList.add("fade-out");
      shiftBannerTimer2 = setTimeout(() => {
        elShiftCard.classList.add("hidden");
      }, 500);
    }, 760);
  }

  // Section 4 & 5.2: Clean zero-double-exposure background swap + automatic onerror fallback for 6 new backgrounds!
  function resolveBgAssetUrl(bgName, cgName, cb) {
    const cacheKey = cgName ? `cg:${cgName}` : `bg:${bgName}`;
    if (resolvedBgCache.has(cacheKey)) {
      cb(resolvedBgCache.get(cacheKey));
      return;
    }
    if (cgName) {
      const primaryCg = `assets/cg/${cgName}.jpg?v=${ASSET_VER}`;
      const im = new Image();
      im.onload = () => {
        resolvedBgCache.set(cacheKey, primaryCg);
        cb(primaryCg);
      };
      im.onerror = () => {
        const fbName = BG_FALLBACKS[bgName] || bgName || "camp_day";
        const fbUrl = `assets/bg/${fbName}.jpg?v=${ASSET_VER}`;
        resolvedBgCache.set(cacheKey, fbUrl);
        cb(fbUrl);
      };
      im.src = primaryCg;
      return;
    }

    const primaryBg = `assets/bg/${bgName}.jpg?v=${ASSET_VER}`;
    const fbBgName = BG_FALLBACKS[bgName];
    if (!fbBgName) {
      resolvedBgCache.set(cacheKey, primaryBg);
      preloadSpriteUrl(primaryBg);
      cb(primaryBg);
      return;
    }

    const probe = new Image();
    probe.onload = () => {
      resolvedBgCache.set(cacheKey, primaryBg);
      cb(primaryBg);
    };
    probe.onerror = () => {
      const fallbackUrl = `assets/bg/${fbBgName}.jpg?v=${ASSET_VER}`;
      resolvedBgCache.set(cacheKey, fallbackUrl);
      cb(fallbackUrl);
    };
    probe.src = primaryBg;
  }

  function setBackground(bgName, cgName, immediate = false) {
    const key = cgName ? `cg:${cgName}` : `bg:${bgName}`;
    if (!bgName && !cgName) return;

    if (bgName === "camp_attack") currentAtmoKind = "embers";
    else if (bgName === "banya") currentAtmoKind = "steam";
    else if ([
      "barracks", "barracks_night", "hq", "armory", "medbay", "psych_ward",
      "cabin", "village_interior", "basement", "canteen", "pipe", "sewer",
    ].includes(bgName)) currentAtmoKind = "dust";
    else currentAtmoKind = "snow";

    window.SFX.setMood(bgName);

    const curr = activeBgSlot === "a" ? elBgA : elBgB;
    if (curr.dataset.bg === key) return;

    const myToken = ++bgSwapToken;
    resolveBgAssetUrl(bgName, cgName, (resolvedPath) => {
      if (myToken !== bgSwapToken) return;
      const prevSlot = activeBgSlot === "a" ? elBgA : elBgB;
      const nextSlot = activeBgSlot === "a" ? elBgB : elBgA;
      if (prevSlot.dataset.bg === key) return;

      if (bgClearTimer) {
        clearTimeout(bgClearTimer);
        bgClearTimer = null;
      }

      nextSlot.style.backgroundImage = `url("${resolvedPath}")`;
      nextSlot.dataset.bg = key;
      nextSlot.classList.toggle("cg-mode", Boolean(cgName));
      nextSlot.classList.add("active");
      prevSlot.classList.remove("active");
      activeBgSlot = activeBgSlot === "a" ? "b" : "a";

      const clearOld = () => {
        if (myToken !== bgSwapToken) return;
        prevSlot.style.backgroundImage = "none";
        prevSlot.dataset.bg = "";
      };

      if (immediate || !elShiftCard.classList.contains("hidden")) {
        clearOld();
      } else {
        bgClearTimer = setTimeout(clearOld, 410);
      }
    });
  }

  // Section 2 & 3.1: Unified Display Names (bilingual RU + EN)
  function getCharDisplayName(charKey) {
    if (!charKey) return "";
    if (charKey === "gg") return getPlayerCallsign();
    if (charKey === "hq_radio") return L("Голос в рации", "Voice on Radio");
    if (charKey === "tom_phone") {
      return state && state.knownTomName
        ? L("Том (в трубке)", "Tom (on phone)")
        : L("Голос в трубке", "Voice on Phone");
    }
    if (charKey === "tom_recorder") {
      return state && state.knownTomName
        ? L("Том (запись)", "Tom (recording)")
        : L("Голос на записи", "Voice on Tape");
    }
    if (charKey === "tom" || charKey.startsWith("tom_")) {
      return state && state.knownTomName ? L("Том", "Tom") : L("Незнакомец", "Stranger");
    }
    if (charKey === "pelei" || charKey.startsWith("pelei_")) {
      return state && state.knownPeleiName ? L("Пелей", "Pelei") : L("Бледный парень", "Pale Guy");
    }
    if (!NPC_META[charKey]) return "";
    return isEn() ? NPC_META[charKey].nameEn : NPC_META[charKey].name;
  }

  // Section 1: Explicit emotion priority + speaker-only fallback + narrator emotion persistence + synced img.alt!
  function renderStageCast(castList, activeSpeaker, rawChunk, explicitEmotion) {
    const validCast = (castList || []).filter((c) => NPC_META[c]);
    elVnStage.dataset.count = String(validCast.length);

    const pickSpriteForSlot = (charKey) => {
      const baseImg = NPC_META[charKey] ? NPC_META[charKey].img : "";

      // 1. Explicit beat emotion ALWAYS has highest priority!
      if (explicitEmotion && samePerson(charKey, activeSpeaker)) {
        let chosen = "";
        if (INSTALLED_EMOTIONS.has(explicitEmotion)) {
          chosen = `assets/chars/${explicitEmotion}.png?v=${ASSET_VER}`;
        } else if (NPC_META[explicitEmotion]) {
          chosen = NPC_META[explicitEmotion].img;
        }
        if (chosen) {
          sceneCharEmotion[charKey] = chosen;
          return chosen;
        }
      }

      // 2. Regex fallback ONLY when this character is actively speaking and no explicit emotion was set
      if (activeSpeaker && samePerson(charKey, activeSpeaker)) {
        const inferred = resolveEmotionImg(charKey, rawChunk);
        const chosen = inferred || sceneCharEmotion[charKey] || baseImg;
        sceneCharEmotion[charKey] = chosen;
        return chosen;
      }

      // 3. Narrator remarks / listening: preserve character's last active emotion in this scene!
      if (sceneCharEmotion[charKey]) {
        return sceneCharEmotion[charKey];
      }
      sceneCharEmotion[charKey] = baseImg;
      return baseImg;
    };

    const existingSlots = Array.from(elVnStage.querySelectorAll(".vn-char-slot"));
    const existingKeys = existingSlots.map((el) => el.dataset.char);
    const sameCastOrder =
      existingKeys.length === validCast.length &&
      existingKeys.every((k, i) => k === validCast[i]);

    if (!sameCastOrder) {
      elVnStage.innerHTML = "";
      validCast.forEach((charKey) => {
        const meta = NPC_META[charKey];
        const slot = document.createElement("div");
        slot.className = "vn-char-slot is-neutral";
        slot.dataset.char = charKey;

        const img = document.createElement("img");
        img.src = pickSpriteForSlot(charKey);
        img.onerror = () => { img.src = meta.img; };
        img.alt = getCharDisplayName(charKey);
        slot.appendChild(img);

        const censor = document.createElement("div");
        censor.className = "eye-censor" + (state && state.sanity < 45 ? "" : " hidden");
        slot.appendChild(censor);

        elVnStage.appendChild(slot);
      });
    } else {
      existingSlots.forEach((slot) => {
        const charKey = slot.dataset.char;
        const img = slot.querySelector("img");
        const targetSrc = pickSpriteForSlot(charKey);
        if (img) {
          img.alt = getCharDisplayName(charKey);
          if (targetSrc && img.getAttribute("src") !== targetSrc) {
            img.src = targetSrc;
          }
        }
      });
    }

    const slots = Array.from(elVnStage.querySelectorAll(".vn-char-slot"));
    const hasNpcSpeaker = Boolean(activeSpeaker && validCast.some((c) => samePerson(c, activeSpeaker)));

    slots.forEach((slot) => {
      const key = slot.dataset.char;
      const wasSpeaking = slot.classList.contains("is-speaking");
      slot.classList.remove("is-speaking", "is-listening", "is-neutral", "talk-impulse");
      if (hasNpcSpeaker) {
        if (samePerson(key, activeSpeaker)) {
          slot.classList.add("is-speaking");
          void slot.offsetWidth;
          slot.classList.add("talk-impulse");
        } else {
          slot.classList.add("is-listening");
        }
      } else if (validCast.length === 1) {
        slot.classList.add("is-speaking");
        if (!wasSpeaking) slot.classList.add("talk-impulse");
      } else {
        slot.classList.add("is-neutral");
      }

      const censor = slot.querySelector(".eye-censor");
      if (censor) {
        censor.classList.toggle("hidden", !(state && state.sanity < 45));
      }
    });

    const dispName = getCharDisplayName(activeSpeaker);
    if (dispName) {
      elNpcName.textContent = dispName;
      elNpcName.classList.remove("hidden");
    } else {
      elNpcName.classList.add("hidden");
    }
  }

  // Block 2.2: PTSD immediately shifts GG portrait to hollow direct-gaze stages (gg_06..10)!
  function computeGgStage() {
    const sanityLossSteps = Math.max(0, Math.floor((80 - state.sanity) / 14));
    let raw = 1 + state.deaths + Math.floor(sanityLossSteps * 0.75);
    if (state.ptsd) {
      raw = Math.max(6, raw + 1);
    }
    return Math.max(1, Math.min(10, raw));
  }

  function refreshTraits() {
    if (!state) return;
    if (state.witnessedDeaths + state.deaths >= 4) {
      state.ptsd = true;
    }
    if (state.drugsTaken >= 3) {
      state.addicted = true;
    }
    if (state.faraDead && state.cruelty >= 1 && state.sanity <= 65) {
      state.sadism = true;
    }
  }

  function updateHudShootButtonState() {
    if (!state) return;
    if (gunDrawn) return;
    if (state.deaths === 0) {
      btnShootSelf.disabled = true;
      btnShootSelf.classList.add("pre-loop");
      btnShootSelf.title = L(
        "До первой пережитой смерти мысль выстрелить в себя кажется дикой",
        "Before experiencing death at least once, shooting yourself feels unthinkable"
      );
    } else {
      btnShootSelf.disabled = false;
      btnShootSelf.classList.remove("pre-loop");
      btnShootSelf.title = L(
        "Оборвать безнадёжную смену выстрелом (удар по рассудку, возврат в петлю)",
        "Abort a hopeless shift with one shot (sanity hit, resets to checkpoint)"
      );
    }
  }

  function renderInventoryCards() {
    const invEl = document.getElementById("self-inv-list");
    if (!invEl || !state) return;
    invEl.innerHTML = "";

    const items = [
      {
        key: "bandage",
        title: L("Армейский бинт", "Field Bandage"),
        count: state.bandage,
        effect: L(
          "Восстанавливает +0.5 здоровья и стягивает свежие раны.",
          "Restores +0.5 health and binds fresh bleeding wounds."
        ),
        canUse: state.bandage > 0 && state.hp < 0.5,
        onUse: () => {
          state.bandage -= 1;
          state.hp = Math.min(1.0, state.hp + 0.5);
          window.SFX.bandage();
        },
      },
      {
        key: "sedative",
        title: L("Успокоительное", "Sedative"),
        count: state.sedative,
        effect: L(
          "Снижает следующий удар по рассудку в 2 раза. (Частый приём вызывает зависимость).",
          "Halves the next sanity hit. (Frequent use causes addiction)."
        ),
        canUse: state.sedative > 0 && !state.mentalShield,
        onUse: () => {
          state.sedative -= 1;
          state.mentalShield = true;
          state.drugsTaken += 1;
          refreshTraits();
          window.SFX.pill();
        },
      },
      {
        key: "painkiller",
        title: L("Обезболивающее", "Painkiller"),
        count: state.painkiller,
        effect: L(
          "Вдвое гасит урон от ранений и шок рассудка при следующем возврате из смерти.",
          "Halves wound damage and sanity shock upon your next Return by Death."
        ),
        canUse: state.painkiller > 0 && !state.painShield,
        onUse: () => {
          state.painkiller -= 1;
          state.painShield = true;
          state.drugsTaken += 1;
          refreshTraits();
          window.SFX.pill();
        },
      },
    ];

    items.forEach((it) => {
      const row = document.createElement("div");
      row.className = "inv-item-card" + (it.count <= 0 ? " empty" : "");
      const unitLbl = L("шт.", "pcs.");
      row.innerHTML = `
        <div>
          <div class="inv-item-title">${it.title} — <span>${it.count} ${unitLbl}</span></div>
          <div class="inv-item-effect">${it.effect}</div>
        </div>
      `;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "inv-use-btn";
      btn.textContent = L("Использовать", "Use");
      btn.disabled = !it.canUse;
      btn.onclick = () => {
        if (!it.canUse) return;
        it.onUse();
        updateVisualSanityAndSelfModal();
        saveGame();
      };
      row.appendChild(btn);
      invEl.appendChild(row);
    });
  }

  function updateVisualSanityAndSelfModal() {
    if (!state) return;
    refreshTraits();
    updateHudShootButtonState();

    const san = Math.round(Math.max(0, Math.min(100, state.sanity)));
    const elSanVal = document.getElementById("self-sanity-val");
    const elSanFill = document.getElementById("self-sanity-fill");
    if (elSanVal) elSanVal.textContent = `${san} / 100`;
    if (elSanFill) {
      elSanFill.style.width = `${san}%`;
      elSanFill.style.backgroundColor = san <= 30 ? "#b53b34" : san <= 55 ? "#c89b54" : "#7b9387";
    }

    if (san <= 30) elApp.dataset.sanity = "low";
    else if (san <= 55) elApp.dataset.sanity = "mid";
    else elApp.dataset.sanity = "high";

    const stg = computeGgStage();
    const stgStr = String(stg).padStart(2, "0");
    const ggImg = document.getElementById("gg-portrait");
    if (ggImg && !ggImg.getAttribute("src").endsWith(`gg_${stgStr}.jpg`)) {
      ggImg.src = `assets/chars/gg_stages/gg_${stgStr}.jpg`;
    }

    document.getElementById("self-callsign").textContent = getPlayerCallsign();
    document.getElementById("self-shift-meta").textContent = isEn()
      ? `Shift ${state.shift} · Deaths: ${state.deaths}`
      : `Смена ${state.shift} · Смертей: ${state.deaths}`;

    const lines = [];
    if (state.ptsd) {
      lines.push(L(
        "С прежней кривой полуулыбки всё стёрто подчистую: из мутного стекла прямо в упор смотрит неподвижное лицо с потухшим, абсолютно пустым взглядом.",
        "Every trace of that old wry half-smile has been wiped clean: a motionless face stares straight back out of the murky glass with extinguished, utterly hollow eyes."
      ));
    } else if (stg <= 2) {
      lines.push(L(
        "Из тусклого стекла на меня ещё смотрит моё прежнее, спокойное лицо — уставшее с дороги, но живое.",
        "My old, steady face still looks back from the dim glass — road-weary, yet alive."
      ));
    } else if (stg <= 5) {
      lines.push(L(
        "На висках пробилась ранняя седина, под глазами легли свинцовые тени. Собственный взгляд невольно уходит в сторону.",
        "Premature grey streaks my temples, and leaden shadows sag beneath my eyes. My own gaze instinctively drifts away."
      ));
    } else {
      lines.push(L(
        "Чужое, высушенное лицо смотрит прямо в упор, не мигая. Седины в волосах всё больше.",
        "A stranger's gaunt, hollowed-out face stares straight through me without blinking. More of my hair has turned ash-white."
      ));
    }

    if (state.hp <= -2.5) {
      lines.push(L(
        "Едва держусь на ногах — под бушлатом липко от крови, каждый вдох режет рёбра.",
        "Barely standing — my shirt is sticky with blood under the field coat, and every breath slices through my ribs."
      ));
    } else if (state.hp < 0) {
      lines.push(L(
        "Ноют ссадины и раны, пальцы мелко дрожат.",
        "Bruises and cuts throb dully; my fingers tremble."
      ));
    } else {
      lines.push(L(
        "Крови нет, руки целы.",
        "No fresh blood. Hands intact."
      ));
    }

    if (state.sadism) {
      lines.push(L(
        "К чужой боли и хрипам внутри больше не осталось ни жалости, ни тошноты — только ледяное, глухое безразличие.",
        "Other people's pain and dying rattles no longer stir pity or nausea inside me — only cold, deadened indifference."
      ));
    } else if (san <= 25) {
      lines.push(L(
        "В ушах стоит тонкий металлический звон, чужие глаза расплываются чёрной рябью.",
        "A thin metallic ringing fills my ears, and everyone else's eyes blur into jagged black static."
      ));
    } else if (san <= 50) {
      lines.push(L(
        "Мысли вязнут, внутри ворочается глухая тревога.",
        "My thoughts drag through mire; a dull dread coils in my chest."
      ));
    }

    document.getElementById("self-desc").textContent = lines.join(" ");

    const elHint = document.getElementById("self-loop-hint");
    if (state.deaths >= 1) {
      elHint.textContent = L(
        "Холодная тяжесть ствола напоминает: один выстрел позволяет оборвать безнадёжную смену и откатиться к началу петли — ценой удара по рассудку и новой смерти в памяти.",
        "The cold weight in my holster is a constant reminder: one bullet can sever a hopeless shift and throw me back to the checkpoint — at the cost of shattered sanity and another death etched into memory."
      );
      elHint.classList.remove("hidden");
    } else {
      elHint.classList.add("hidden");
    }

    const traumasEl = document.getElementById("self-traumas");
    traumasEl.innerHTML = "";
    if (state.ptsd) traumasEl.innerHTML += `<span class="t-tag">${L("ПТСР (Пустой взгляд)", "PTSD (Hollow Gaze)")}</span>`;
    if (state.addicted) traumasEl.innerHTML += `<span class="t-tag">${L("Ломка / Зависимость", "Withdrawal / Addiction")}</span>`;
    if (state.sadism) traumasEl.innerHTML += `<span class="t-tag">${L("Очерствение / Садизм", "Callousness / Sadism")}</span>`;
    if (state.mentalShield) traumasEl.innerHTML += `<span class="t-tag shield">${L("Действует успокоительное", "Sedative Active")}</span>`;
    if (state.painShield) traumasEl.innerHTML += `<span class="t-tag shield">${L("Действует обезболивающее", "Painkiller Active")}</span>`;

    renderInventoryCards();
  }

  function applyEffects(eff) {
    if (!eff) return;

    if (typeof eff.sanity === "number" && eff.sanity !== 0) {
      let delta = eff.sanity;
      if (delta < 0 && state.mentalShield) {
        delta = Math.ceil(delta / 2);
        state.mentalShield = false;
      }
      if (delta < 0 && state.painShield && (eff.is_death || eff.hp < 0)) {
        delta = Math.ceil(delta / 2);
        state.painShield = false;
      }
      state.sanity = Math.max(0, Math.min(100, state.sanity + delta));
    }

    if (typeof eff.hp === "number" && eff.hp !== 0) {
      let delta = eff.hp;
      if (delta < 0 && state.painShield) {
        delta = delta * 0.5;
        state.painShield = false;
      }
      state.hp = Math.max(-5, Math.min(1.0, state.hp + delta));
    }

    if (typeof eff.rep === "number" && eff.rep !== 0) {
      state.rep += eff.rep;
    }

    if (eff.bandage) state.bandage += eff.bandage;
    if (eff.sedative) state.sedative += eff.sedative;
    if (eff.painkiller) state.painkiller += eff.painkiller;
    if (typeof eff.has_kampo_dose === "boolean") state.hasKampoDose = eff.has_kampo_dose;

    if (eff.role) state.role = eff.role;
    if (eff.met_kampo) state.metKampo = true;
    if (eff.met_pelei) state.metPelei = true;
    if (eff.fara_dead) state.faraDead = true;
    if (eff.mental_shield) state.mentalShield = true;
    if (eff.lied_to_tom) state.liedToTom = true;
    if (eff.evaded_tom_who) state.evadedTomWho = true;
    if (eff.stabbed_on_who) state.stabbedOnWho = true;
    if (eff.died_to_tom) state.diedToTom = true;
    if (eff.died_belongings) state.diedBelongings = true;
    if (eff.died_pipe_grenade) state.diedPipeGrenade = true;
    if (eff.reported_pelei) state.reportedPelei = true;
    if (eff.reported_kampo) state.reportedKampo = true;
    if (eff.known_tom_name) state.knownTomName = true;
    if (eff.known_pelei_name) state.knownPeleiName = true;

    if (eff.witnessed_death) state.witnessedDeaths += eff.witnessed_death;
    if (eff.cruelty) state.cruelty += eff.cruelty;
    if (eff.drugs_taken) state.drugsTaken += eff.drugs_taken;
    if (eff.addicted) state.addicted = true;

    if (eff.death_cause) {
      state.lastDeathCause = eff.death_cause;
      state.lastDeathType = eff.death_cause;
    }

    if (eff.is_death) {
      state.deaths += 1;
    }

    refreshTraits();
  }

  function checkCondition(cond) {
    if (!cond) return true;
    switch (cond) {
      case "first_hq_visit": return state.hqVisits <= 1;
      case "second_hq_visit": return state.hqVisits >= 2;
      case "can_run_for_belongings": return !state.diedBelongings || state.sanity <= 15;
      case "rep_at_least_1": return state.rep >= 1;
      case "hp_injured_or_looped": return state.hp <= -1.5 || state.deaths >= 1;
      case "role_500": return state.role === "500";
      case "role_hospital": return state.role !== "500";
      case "not_met_kampo": return !state.metKampo;
      case "rep_less_than_3": return state.rep < 3;
      case "hp_not_critical": return state.hp > -2.5;
      case "hp_critical": return state.hp <= -2.5;
      case "hp_high": return state.hp >= -0.5;
      case "hp_low_for_strangle": return state.hp < -0.5;
      case "sanity_above_20": return state.sanity > 20;
      case "sanity_below_55": return state.sanity < 55;
      case "sanity_below_65": return state.sanity < 65;
      case "can_inform": return state.rep >= -1 && (state.metPelei || state.metKampo);
      case "met_pelei": return state.metPelei;
      case "not_met_pelei": return !state.metPelei;
      case "met_pelei_not_reported": return state.metPelei && !state.reportedPelei;
      case "met_kampo": return state.metKampo;
      case "reported_pelei": return state.reportedPelei;
      case "not_reported_pelei": return !state.reportedPelei;
      case "reported_kampo": return state.reportedKampo;
      case "rep_not_bad": return state.rep >= 0;
      case "rep_bad": return state.rep < 0;
      case "pass_withdrawal": return state.sanity >= 45 && state.hp >= -1.5;
      case "fail_withdrawal": return state.sanity < 45 || state.hp < -1.5;
      case "has_kampo_dose": return Boolean(state.hasKampoDose);
      case "died_to_tom": return state.diedToTom;
      case "never_lied_to_tom": return !state.liedToTom;
      case "has_lied_to_tom": return Boolean(state.liedToTom);
      case "not_evaded_tom_who": return !state.evadedTomWho && !state.stabbedOnWho;
      case "evaded_tom_who_once": return Boolean(state.evadedTomWho) && !state.stabbedOnWho;
      case "not_stabbed_on_who": return !state.stabbedOnWho;
      case "not_died_pipe_grenade": return !state.diedPipeGrenade;
      case "hp_above_minus_3": return state.hp > -3.0;
      case "fara_dead": return state.faraDead;
      case "fara_alive": return !state.faraDead;
      default: return true;
    }
  }

  function escapeAndBold(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  // Block 4.3: Dynamic Phantom Trauma & Death-Count Awakening (Bilingual RU + EN)
  function getPhantomTraumaText(cause) {
    switch (cause) {
      case "burn":
        return L(
          "Кожу на икрах, предплечьях и скулах всё ещё невыносимо печёт фантомным жаром: я судорожно хлопаю себя ладонями по целым коленям и запястьям, не веря, что кости на месте, а к горлу подкатывает сухая тошнота от чудящегося запаха собственной палёной плоти и гари.",
          "My calves, forearms, and cheekbones still sear with unbearable phantom heat: I frantically slap my intact knees and wrists, unable to believe the bone is whole, dry nausea rising in my throat from the phantom stench of my own charred flesh."
        );
      case "explosion":
        return L(
          "Грудную клетку выгибает фантомной ударной волной — я лихорадочно, вслепую шарю трясущимися пальцами по животу, паху и рёбрам, проверяя, не вывалилось ли нутро наружу, пока в ушах медленно оседает тонкий осколочный звон.",
          "A phantom blast wave arches my ribcage — my shaking fingers grope blindly across my stomach, groin, and ribs, checking whether my insides are spilled open as a thin shrapnel whine slowly fades in my ears."
        );
      case "blade_throat":
        return L(
          "Обе ладони судорожно впиваются в собственное горло, ожидая нащупать скользкую горячую щель под кадыком, — но кожа сухая и целая, только ледяной липкий пот ручьями течёт за воротник.",
          "Both hands clutch convulsively at my own throat, expecting to find a slick hot gash beneath my Adam's apple — yet the skin is dry and unbroken, only icy sweat trickling down inside my collar."
        );
      case "axe":
        return L(
          "Шею и лобную кость сводит резкой судорогой: пальцы до белых костяшек сжимают целый затылок и переносицу, а зубы мелко клацают друг о друга, всё ещё помня глухой хруст проломленной стали в черепе.",
          "A violent spasm locks my neck and brow: white-knuckled fingers grip my intact skull and bridge of my nose while my teeth chatter uncontrollably, still remembering the wet crunch of steel splitting bone."
        );
      case "stab_wound":
        return L(
          "Ладонь рефлекторно зажимает целое подреберье — мышцы под курткой каменным узлом сведены вокруг клинка, которого там больше нет, а спину прошибает ледяной испариной.",
          "My palm slams reflexively over my intact ribs — the muscles beneath my coat knotted like stone around a blade that is no longer there, icy sweat drenching my spine."
        );
      case "drowning":
        return L(
          "Лёгкие раздирает резким спазмом: меня сгибает пополам в сухом надсадном кашле, будто трахея и носоглотка до сих пор забиты ледяной речной тиной и чёрной водой.",
          "A violent spasm tears through my lungs: I double over in a dry, wrenching cough, as if my windpipe and sinuses were still choked with freezing river silt and black water."
        );
      case "bear_trap":
        return L(
          "Изуродованную голень сводит дикой судорогой: челюсти стального капкана снова впиваются в живую кость, а под рёбрами и в плече всё ещё печёт фантомный жар только что вошедшего свинца.",
          "A ferocious cramp seizes my shin as phantom steel jaws bite straight into living bone all over again, while phantom lead still burns beneath my ribs and shoulder."
        );
      case "strangle":
        return L(
          "Я с хриплым свистом втягиваю воздух сквозь неповреждённую гортань и судорожно оттягиваю воротник двумя пальцами — на кадыке всё ещё отчётливо горит фантомная мёртвая хватка.",
          "I suck air with a rasping whistle through an unbroken windpipe, two trembling fingers yanking at my collar — a phantom death-grip still burning distinctly around my throat."
        );
      case "withdrawal":
      case "torture":
        return L(
          "Выкрученные суставы бьёт крупная неудержимая дрожь, а во рту стоит густой медный привкус только что прокушенного в судорогах языка и разодранной шеи.",
          "Violent tremors wrack my wrenched joints, and my mouth is thick with the coppery taste of a tongue bitten through in convulsions."
        );
      case "suicide":
        return L(
          "В правом виске и под самой челюстью тонко, противно звенит натянутая струна, а указательный палец правой руки всё ещё мелко, предательски подёргивается сам по себе — мышечная память помнит сухой срыв спускового крючка.",
          "A taut wire hums sickeningly inside my right temple and under my jaw, while my right index finger twitches on its own — muscle memory still feeling the dry break of the trigger."
        );
      case "gunshot":
      default:
        return L(
          "Под грудиной и во лбу тупо пульсирует фантомная свинцовая дыра: я судорожно вожу онемевшими ладонями по рёбрам и лицу, хватая ртом сырой воздух и не находя на ткани ни капли крови.",
          "A phantom bullet hole throbs dully beneath my sternum and forehead: I drag numb palms frantically across my ribs and face, gulping damp air and finding not a single drop of blood on the fabric."
        );
    }
  }

  function getLoopCountReactionText(deaths, node) {
    const cast = node.cast || [];
    const isLoneCabinWake = node.id === "2c0e88e012f95a28";
    const hasSquad = cast.includes("seryi") || cast.includes("filin") || node.id === "fe814eb47b1125e4";
    const hasPelei = cast.includes("pelei");
    const hasTom = !isLoneCabinWake && (cast.includes("tom") || cast.includes("tom_cold"));

    if (deaths <= 1) {
      return L(
        "Дыхание рвётся короткими всхлипами, сердце колотится где-то в самом горле: «Погоди… я же умер. Только что всё оборвалось — какого чёрта я снова здесь, живой и целый?!»",
        "My breath tears out in ragged gasps, my heart hammering right in my throat: 'Wait… I died. Everything just cut off — how the hell am I back here, alive and in one piece?!'"
      );
    }
    if (deaths <= 4) {
      if (isLoneCabinWake) {
        return L(
          "Я тяжело, со свистом перевожу дух на жёсткой лежанке под бревенчатым потолком избы: во рту горчит желчью, а за деревянной дверью в сенях уже знакомо поскрипывают чужие шаги.",
          "I drag in a heavy, wheezing breath on the hard cot beneath the log ceiling of the cabin: bile stings my mouth, and beyond the wooden door, familiar footsteps are already creaking across the entryway."
        );
      }
      if (hasSquad) {
        return L(
          "Тяжёлая одышка никак не унимается, во рту горчит желчью — и страшнее всего видеть, как парни рядом буднично переговариваются и возятся со снаряжением, даже не подозревая, как секунду назад я захлёбывался собственной кровью.",
          "My ragged panting refuses to subside, bile bitter on my tongue — and worst of all is watching the guys casually chatting and fussing with their gear right beside me, completely oblivious that a second ago I was choking on my own blood."
        );
      }
      if (hasPelei) {
        return L(
          "Грудь тяжело вздымается, к горлу подступает горькая дурнота: Пелей рядом моргает как ни в чём не бывало и ничего не помнит, пока у меня перед глазами всё ещё стоит наша предыдущая смерть.",
          "My chest heaves and bitter nausea rises in my throat: beside me, Pelei blinks as if nothing happened, remembering none of it while our previous death still burns behind my eyelids."
        );
      }
      if (hasTom) {
        return L(
          "Сквозь глухую одышку и горечь во рту пробивает ледяная жуть: человек, который только что буднично забрал мою жизнь, снова смотрит на меня чистыми, ничего не помнящими глазами.",
          "Icy dread cuts through my gasping breath and the bile in my mouth: the man who just casually took my life is looking at me again with clean, unremembering eyes."
        );
      }
      return L(
        "Я тяжело, со свистом перевожу дух, сглатывая горькую слюну: мир вокруг равнодушно откатился на исходную отметку, стерев мою агонию без следа для всех, кроме моей собственной памяти.",
        "I struggle to catch my breath, swallowing bitter saliva: the world has indifferently rewound to the mark, erasing every trace of my agony from everyone except my own memory."
      );
    }
    if (hasSquad || hasPelei || hasTom) {
      return L(
        "Ни паники, ни крика больше нет — только глухое ледяное оцепенение. За три секунды механически выравниваю дыхание и фиксирую расстановку: они ничего не помнят, руки целы, время пошло заново.",
        "No panic, no scream left — only a dead, glacial numbness. In three seconds I mechanically steady my breathing and log the board: they remember nothing, my hands are whole, the clock is running again."
      );
    }
    return L(
      "Внутри стоит глухое ледяное оцепенение человека, которого убили слишком много раз: я механически разжимаю пальцы, сверяю точку отката и не трачу на страх ни одного лишнего вдоха.",
      "Inside sits the glacial numbness of a man who has been killed too many times: I mechanically unclench my fingers, verify the reset point, and waste not a single breath on fear."
    );
  }

  function makeSynthBeat(rawText, speaker = "", emotion = "", bg = "") {
    return {
      html: `<p>${escapeAndBold(rawText)}</p>`,
      raw: rawText,
      speaker,
      emotion,
      bg,
      cg: null,
      cast: null,
      fx: "",
      cutoff: false,
    };
  }

  function buildBeatsForNode(node) {
    const isLoopReturnHere = (node.id === "474f1cd1757fee6d") ||
      (CHECKPOINT_HUBS.has(node.id) && state.loopedAtHub === node.id && state.deaths >= 1);

    let beatsSrc = Array.isArray(node.beats) && node.beats.length > 0
      ? node.beats.slice()
      : [{ speaker: node.char || "", emotion: "", text: node.text || "…" }];

    // On loop return into Tom's cabin (2c0e88e012f95a28), skip the river-drowning + first-wake beats
    // so the player wakes directly on the cabin cot with phantom trauma before Tom opens the door!
    if (isLoopReturnHere && node.id === "2c0e88e012f95a28" && beatsSrc.length >= 5) {
      beatsSrc = beatsSrc.slice(3);
    }

    // On 474f1cd1757fee6d, replace the 2 generic static intro beats with our dynamic cause + death-count beats
    if (node.id === "474f1cd1757fee6d") {
      beatsSrc = [];
    }

    const out = beatsSrc.map((b, i) => {
      const rawBeatText = (isEn() && b.text_en) ? b.text_en : (b.text || "");
      let txt = rawBeatText.replace(/\*{5,}/g, getPlayerCallsign()).trim();

      // Escalating willpower suppression in b5e3483758baee06 (Block 3.1)
      if (node.id === "b5e3483758baee06" && state.basementRefusals >= 2 && i === 1) {
        txt = L(
          "Сустав хрустит от спазма — пальцы больше не слушают приказов мозга и сами сгребают рассыпанные по железу белые колёса.",
          "My knuckle pops with a spasm — my fingers stop obeying my brain altogether and scoop up the white pills scattered across the cold metal on their own."
        );
      }

      const clsAttr = b.cutoff ? ` class="agony-cutoff"` : "";
      let html = `<p${clsAttr}>${escapeAndBold(txt)}</p>`;
      if (i === 0 && node.ending) {
        const endTitle = (isEn() && node.ending.title_en) ? node.ending.title_en : node.ending.title;
        const endPrefix = L("Финал", "Ending");
        html = `<div class="ending-header">${endPrefix} [${node.ending.code}] — ${endTitle}</div>` + html;
      }
      return {
        html,
        raw: txt,
        speaker: b.speaker || "",
        emotion: b.emotion || "",
        bg: b.bg || "",
        cg: typeof b.cg === "string" ? b.cg : null,
        cast: Array.isArray(b.cast) ? b.cast : null,
        fx: b.fx || "",
        cutoff: Boolean(b.cutoff),
        revealTom: Boolean(b.reveal_tom),
        revealPelei: Boolean(b.reveal_pelei),
      };
    });

    if (isLoopReturnHere) {
      const hubBg = node.id === "2c0e88e012f95a28" ? "cabin" : (node.bg || "");
      const traumaBeat = makeSynthBeat(getPhantomTraumaText(state.lastDeathCause || "burn"), "", "", hubBg);
      const countBeat = makeSynthBeat(getLoopCountReactionText(state.deaths || 1, node), "", "", hubBg);
      if (node.id === "2c0e88e012f95a28") {
        traumaBeat.cast = [];
        countBeat.cast = [];
      }
      out.unshift(traumaBeat, countBeat);

      if (node.id === "2c0e88e012f95a28" && (state.diedToTom || state.deaths >= 2)) {
        out.push(
          makeSynthBeat(
            L(
              "При виде его знакомого лица меня непроизвольно бьёт такая крупная дрожь, что я вжимаюсь спиной в деревянную стенку у лежанки — прямо на меня чистыми, ничего не помнящими глазами смотрит человек, который только что забрал мою жизнь.",
              "At the sight of his familiar face, a violent shudder slams my back against the log wall beside the cot — staring straight at me with clear, unremembering eyes is the man who just took my life."
            ),
            "",
            "",
            "cabin"
          ),
          makeSynthBeat(
            L(
              "— Эй, тише-тише, чего так шарахнулся? Вон как тебя колотит после ледяной воды — это речной озноб выходит, не бойся, свои здесь…",
              "\"Hey, easy, easy — why'd you flinch like that? Look how hard you're shaking from that icy water — it's just the river chill coming out. Don't be scared, you're among friends here…\""
            ),
            "tom",
            "tom",
            "cabin"
          )
        );
      }
    }

    // Block 2.2: Sadism / Callousness inner-monologue flavor on brutal nodes
    if (state.sadism && (node.id === "8afa36774f5b56de" || node.id === "6f2754a3cf4fa0e8")) {
      out.push(makeSynthBeat(L(
        "Пульс даже не частит. Странно, как быстро чужие судороги перестают вызывать хоть какое-то отвращение.",
        "My pulse doesn't even quicken. Funny how fast another person's death spasms stop stirring even a flicker of revulsion."
      )));
    }

    // Diegetic awakening thought on first loop return (474f1cd1757fee6d)
    if (node.id === "474f1cd1757fee6d" && state.deaths === 1) {
      out.push(
        makeSynthBeat(
          L(
            "Ладонь сама касается кобуры: если смерть возвращает меня назад, значит в безвыходном углу всегда можно оборвать смену одним выстрелом — пусть даже крыша от этого поедет быстрее.",
            "My palm brushes my holster on its own: if death throws me back, then in a dead-end corner I can always cut a shift short with a single bullet — even if it fractures my mind faster."
          )
        )
      );
    }

    return out;
  }

  function appendToBacklog(speakerKey, rawText) {
    if (!state || !rawText) return;
    if (!Array.isArray(state.backlog)) state.backlog = [];
    const spName = getCharDisplayName(speakerKey);
    const last = state.backlog[state.backlog.length - 1];
    if (last && last.text === rawText && last.speaker === spName) return;
    state.backlog.push({ shift: state.shift, speaker: spName, text: rawText });
    if (state.backlog.length > 50) state.backlog.shift();
  }

  function stopTypingTimer() {
    if (typingTimer) {
      clearInterval(typingTimer);
      clearTimeout(typingTimer);
      typingTimer = null;
    }
  }

  function finishTyping() {
    if (!isTyping) return;
    stopTypingTimer();
    isTyping = false;
    elStory.innerHTML = fullCurrentHtml;
    updateAdvanceIndicator();
  }

  function updateAdvanceIndicator() {
    if (!currentNode || choiceOverlayOpen || isTyping || gunDrawn) {
      elNextInd.classList.add("hidden");
      return;
    }
    elNextInd.classList.remove("hidden");
  }

  function getTypewriterParams() {
    switch (settings.textSpeed) {
      case "slow": return { step: 1, ms: 26 };
      case "fast": return { step: 5, ms: 11 };
      case "instant": return { step: 9999, ms: 0 };
      default: return { step: 2, ms: 15 };
    }
  }

  function renderHtmlSlice(fullHtml, visibleCount) {
    let vis = 0;
    let out = "";
    let inTag = false;
    for (let i = 0; i < fullHtml.length; i++) {
      const ch = fullHtml[i];
      if (ch === "<") inTag = true;
      out += ch;
      if (!inTag) {
        vis++;
        if (vis >= visibleCount) break;
      }
      if (ch === ">") inTag = false;
    }
    return out;
  }

  function triggerBeatSceneFoley(node, beat, index, targetCg) {
    if (!node || !window.SFX || typeof window.SFX.cue !== "function") return;
    const nid = node.id;
    const isDeath = Boolean(node.effects && node.effects.is_death);
    const targetBg = (beat && beat.bg) || node.bg;

    if (nid === "7a0612c86f00f110" && index === 0) {
      window.SFX.cue("ural_brake", 0.72);
    } else if (nid === "d14440b8d03fd8f3" && index === 0) {
      window.SFX.cue("cards_deal", 0.78);
    } else if (targetCg === "cg_10_sewer_grenade" && index === 1) {
      window.SFX.cue("grenade_pin", 0.88);
    } else if ((nid === "b47f227e93a6030a" || nid === "353132611b7c8c26" || nid === "188281e866d07f55" || nid === "135a341d20c99097") && index === 0) {
      window.SFX.cue("pipe_crawl", 0.68);
    } else if (beat.speaker === "hq_radio" || (nid === "efb1224ff3909185" && index === 1) || (nid === "7644b8ce9e76bf7c" && index === 2)) {
      window.SFX.cue("radio_squelch", 0.72);
    } else if ((nid === "2a1927e210ac8791" || nid === "3bf5481671ad2bee") && index === 0) {
      window.SFX.cue("dictaphone_click", 0.80);
    } else if (nid === "12c4784454f44098" && index === 5) {
      window.SFX.cue("gunshot", 0.44, 0.92);
      setTimeout(() => window.SFX.cue("phone_tone", 0.82), 280);
    } else if (!isDeath && targetCg === "cg_09_tom_knife_torture" && index === 0) {
      window.SFX.cue("blade_slash", 0.84);
      setTimeout(() => window.SFX.cue("blood_splatter", 0.74), 120);
      triggerCameraShake("medium");
    } else if (!isDeath && targetCg === "cg_07_kampo_surgery" && index === 0) {
      window.SFX.cue("blade_slash", 0.78);
      setTimeout(() => window.SFX.cue("blood_splatter", 0.72), 140);
    } else if (!isDeath && targetCg === "cg_08_pelei_strangle" && index === 0) {
      window.SFX.cue("strangle_grip", 0.84);
    } else if (!isDeath && targetCg === "cg_02_fara_blast" && index === 0) {
      window.SFX.cue("explosion", 0.86);
      setTimeout(() => window.SFX.cue("fire_roar", 0.72), 180);
      triggerCameraShake("heavy");
    } else if (!isDeath && targetCg === "cg_01_charred_corpse" && index === 0) {
      window.SFX.cue("fire_roar", 0.48, 0.88);
      setTimeout(() => window.SFX.cue("crows_wind", 0.62), 300);
    } else if (!isDeath && (targetCg === "cg_12_execution_poles" || targetBg === "square_pole") && index === 0) {
      window.SFX.cue("crows_wind", 0.76);
    } else if (!isDeath && targetCg === "cg_05_beartrap_impaled" && index === 0) {
      window.SFX.cue("beartrap", 0.85);
      setTimeout(() => window.SFX.cue("blood_splatter", 0.72), 140);
    } else if (!isDeath && targetCg === "cg_06_banya_horror" && index === 0) {
      window.SFX.cue("blood_drip", 0.74);
      window.SFX.cue("ear_rush", 0.55, 0.92);
    } else if (!isDeath && targetCg === "cg_11_latrine_lynch" && index === 0) {
      window.SFX.cue("strangle_grip", 0.78);
      setTimeout(() => window.SFX.cue("underwater_sink", 0.65), 220);
    } else if ((nid === "8afa36774f5b56de" && index === 1) || (nid === "7007fefef98a9e7d" && index === 0)) {
      window.SFX.cue("blade_slash", 0.85);
      setTimeout(() => window.SFX.cue("blood_splatter", 0.74), 120);
      triggerCameraShake("medium");
    } else if ((nid === "32007bf07b4f11ca" && index === 1) || (nid === "e277c8a3880ac78e" && index === 0) || (!isDeath && targetCg === "cg_03_drone_agony" && index === 0)) {
      window.SFX.cue("drone_dive", 0.76);
    } else if (!isDeath && index === 0 && (targetCg === "cg_04_mine_forest" || targetBg === "forest" || targetBg === "border_dawn" || targetBg === "swamp")) {
      window.SFX.cue("snow_steps", 0.50);
    } else if (!isDeath && index === 0 && targetBg === "camp_attack") {
      window.SFX.cue("fire_roar", 0.56);
    }
  }

  function showBeat(index) {
    beatIdx = index;
    const beat = currentBeats[beatIdx];
    if (!beat) return;

    // Reveal Tom/Pelei name at the exact beat where they introduce themselves!
    if (beat.revealTom && state) {
      state.knownTomName = true;
      saveGame();
    }
    if (beat.revealPelei && state) {
      state.knownPeleiName = true;
      saveGame();
    }

    // Per-beat background/CG/cast override (e.g. waking up in Tom's cabin or banya vision)
    const targetBg = beat.bg || currentNode.bg;
    const targetCg = beat.cg !== null ? beat.cg : currentNode.cg;
    setBackground(targetBg, targetCg);

    const activeCast = targetCg
      ? []
      : (beat.cast !== null ? beat.cast : (currentNode.cast || []));

    renderStageCast(activeCast, beat.speaker, beat.raw, beat.emotion);
    appendToBacklog(beat.speaker, beat.raw);
    triggerBeatSceneFoley(currentNode, beat, index, targetCg);

    // Block 4.2: Step-by-step Audiovisual Dying Direction ([СМЕРТЬ])
    const isDeathNode = Boolean(currentNode && currentNode.effects && currentNode.effects.is_death);
    let currentAgony = 0;
    if (isDeathNode) {
      const firstImpact = currentBeats.findIndex((b) => b.fx === "impact");
      const impactIdx = firstImpact >= 0 ? firstImpact : 0;
      const deathCause = (currentNode.effects && currentNode.effects.death_cause) || state.lastDeathCause || "gunshot";

      if (beat.fx === "impact" || (firstImpact < 0 && index === 0)) {
        triggerFlash("death-flash");
        triggerCameraShake("heavy");
        window.SFX.impact(deathCause);
      }

      if (index < impactIdx) {
        currentAgony = 0;
      } else if (index >= currentBeats.length - 1) {
        currentAgony = 4;
      } else if (index === currentBeats.length - 2 && index > impactIdx) {
        currentAgony = 3;
      } else if (index > impactIdx) {
        currentAgony = 2;
      } else {
        currentAgony = 1;
      }

      if (currentAgony > 0) {
        elApp.dataset.agony = String(currentAgony);
      } else {
        delete elApp.dataset.agony;
      }
      window.SFX.setAgonyStage(currentAgony, deathCause);
    } else {
      delete elApp.dataset.agony;
      window.SFX.stopAgonyAudio(false);
    }

    stopTypingTimer();
    fullCurrentHtml = beat.html;
    elNextInd.classList.add("hidden");

    const baseParams = getTypewriterParams();
    const plainCheck = beat.html.replace(/<[^>]+>/g, "");

    // Final cutoff agony line: decelerating typewriter that snaps off mid-word!
    if (isDeathNode && beat.cutoff) {
      let charIdx = 0;
      isTyping = true;
      elStory.innerHTML = "";
      const totalChars = plainCheck.length;

      const stepCutoff = () => {
        charIdx += 1;
        if (charIdx >= totalChars) {
          finishTyping();
          return;
        }
        elStory.innerHTML = renderHtmlSlice(beat.html, charIdx);
        const remaining = totalChars - charIdx;
        if (remaining > 4 && charIdx % 7 === 0) window.SFX.tick();
        const nextDelay = remaining <= 16
          ? Math.round(42 + (16 - remaining) * 3.0)
          : 36;
        typingTimer = setTimeout(stepCutoff, nextDelay);
      };
      typingTimer = setTimeout(stepCutoff, 36);
      return;
    }

    let step = baseParams.step;
    let ms = baseParams.ms;
    if (isDeathNode && currentAgony >= 2 && step < 9999) {
      if (currentAgony >= 3) {
        step = 1;
        ms = Math.max(30, Math.round(ms * 2.1));
      } else {
        step = Math.max(1, Math.floor(step * 0.7));
        ms = Math.max(20, Math.round(ms * 1.35));
      }
    }

    if (step >= 9999) {
      isTyping = false;
      elStory.innerHTML = fullCurrentHtml;
      updateAdvanceIndicator();
      return;
    }

    let charIdx = 0;
    isTyping = true;
    elStory.innerHTML = "";

    typingTimer = setInterval(() => {
      charIdx += step;
      if (charIdx >= plainCheck.length) {
        finishTyping();
        return;
      }
      elStory.innerHTML = renderHtmlSlice(beat.html, charIdx);
      if (charIdx % 8 < step) window.SFX.tick();
    }, ms);
  }

  function advanceDialogueOrOpenChoices() {
    if (!currentNode || choiceOverlayOpen || gunDrawn) return;

    if (pendingShiftRenderFn) {
      flushPendingShiftRender();
      elShiftCard.classList.add("fade-out");
      return;
    }

    if (isTyping) {
      finishTyping();
      return;
    }

    if (beatIdx < currentBeats.length - 1) {
      window.SFX.tick();
      showBeat(beatIdx + 1);
      return;
    }

    const eff = currentNode.effects || {};
    if (!eff.prompt_name && !eff.card_game && !eff.pill_mnoska && !currentNode.ending) {
      const validChoices = currentNode.choices.filter((ch) => checkCondition(ch.cond));
      const list = validChoices.length > 0 ? validChoices : currentNode.choices.slice(0, 1);
      if (list.length === 1 && (list[0].label === "Далее" || list[0].label_en === "Continue") && !eff.is_death) {
        goToNode(list[0].to, list[0].effects);
        return;
      }
    }

    openNodeChoices(currentNode);
  }

  function hideChoiceOverlay() {
    choiceOverlayOpen = false;
    elApp.classList.remove("choices-open");
    elChoiceLayer.classList.add("hidden");
    elChoices.innerHTML = "";
    elWidget.classList.add("hidden");
    elWidget.innerHTML = "";
    elMnoska.classList.add("hidden");
  }

  function goToNode(nodeId, choiceEffects, deferUnderShiftBanner = false) {
    hideChoiceOverlay();
    if (gunDrawn) lowerGun(false);

    const prevNode = state.nodeId ? DATA.nodes[state.nodeId] : null;
    const wasDeath = prevNode && prevNode.effects && prevNode.effects.is_death;

    if (choiceEffects) applyEffects(choiceEffects);

    const targetNode = DATA.nodes[nodeId];
    let shiftBannerTriggered = Boolean(deferUnderShiftBanner);
    if (wasDeath && !(targetNode && targetNode.ending)) {
      state.shift += 1;
      state.loopedAtHub = nodeId;
      restoreTimelineOnLoop(nodeId);
      delete elApp.dataset.agony;
      window.SFX.returnByDeath(state.deaths);
      triggerFlash("return-shock-flash");
      triggerCameraShake("medium");
      shiftBannerTriggered = true;
    } else if (state.loopedAtHub && state.loopedAtHub !== nodeId) {
      state.loopedAtHub = "";
    }

    if (nodeId === "5e11dc0e33e18b0a") {
      state.hqVisits += 1;
    }
    if (nodeId === "b5e3483758baee06") {
      state.basementRefusals = (state.basementRefusals || 0) + 1;
    }

    if (CHECKPOINT_HUBS.has(nodeId)) {
      state.lastHubId = nodeId;
      if (!wasDeath) {
        state.checkpoints[nodeId] = snapshotTimeline(state);
      }
    }

    state.nodeId = nodeId;
    const node = DATA.nodes[nodeId];
    if (!node) return;
    currentNode = node;
    seenNodes.add(nodeId);
    sceneCharEmotion = {};
    preloadNodeSprites(node);

    // Block 2.3: On d14440b8d03fd8f3, rep is earned interactively inside renderCardGameWidget (avoid static +3 double-add!)
    if (nodeId === "d14440b8d03fd8f3") {
      const filteredEff = Object.assign({}, node.effects);
      delete filteredEff.rep;
      applyEffects(filteredEff);
    } else {
      applyEffects(node.effects);
    }

    // Block 1.3: Completely hide top HUD on all endings (END_01-END_15) and death screens!
    const hideHud = Boolean(node.ending) || Boolean(node.effects && node.effects.is_death);
    elCornerActions.classList.toggle("hidden", hideHud);

    if (node.ending) {
      unlockEnding(node.ending);
    }

    updateVisualSanityAndSelfModal();
    saveGame();

    currentBeats = buildBeatsForNode(node);
    const b0 = currentBeats[0];
    const initBg = (b0 && b0.bg) || node.bg;
    const initCg = b0 && b0.cg !== null ? b0.cg : node.cg;

    if (wasDeath && !(targetNode && targetNode.ending)) {
      elVnStage.innerHTML = "";
      elVnStage.dataset.count = "0";
      elStory.innerHTML = "";
      elNpcName.classList.add("hidden");
      setBackground(initBg, initCg, true);
      showShiftBanner(state.shift, L("Возврат через смерть", "Return by Death"), () => {
        showBeat(0);
      });
      return;
    }

    if (deferUnderShiftBanner) {
      setBackground(initBg, initCg, true);
      pendingShiftRenderFn = () => {
        showBeat(0);
      };
      return;
    }

    showBeat(0);
  }

  // Block 1.5: Keep dialogue box prompt & speaker 100% synced when choice overlay opens!
  function syncFinalBeatBeforeChoices() {
    if (!currentBeats.length) return;
    const lastIdx = currentBeats.length - 1;
    if (beatIdx !== lastIdx) {
      beatIdx = lastIdx;
    }
    const lastBeat = currentBeats[lastIdx];
    if (lastBeat.revealTom && state) state.knownTomName = true;
    if (lastBeat.revealPelei && state) state.knownPeleiName = true;
    stopTypingTimer();
    isTyping = false;
    fullCurrentHtml = lastBeat.html;
    elStory.innerHTML = lastBeat.html;
    const targetCg = lastBeat.cg !== null ? lastBeat.cg : currentNode.cg;
    const activeCast = targetCg
      ? []
      : (lastBeat.cast !== null ? lastBeat.cast : (currentNode.cast || []));
    renderStageCast(activeCast, lastBeat.speaker, lastBeat.raw, lastBeat.emotion);
    elNextInd.classList.add("hidden");
  }

  function openNodeChoices(node) {
    syncFinalBeatBeforeChoices();
    choiceOverlayOpen = true;
    elApp.classList.add("choices-open");
    elChoiceLayer.classList.remove("hidden");
    elChoices.innerHTML = "";
    elWidget.classList.add("hidden");
    elWidget.innerHTML = "";
    elMnoska.classList.add("hidden");

    // 1. Callsign input prompt
    if (node.effects && node.effects.prompt_name) {
      elWidget.classList.remove("hidden");
      const isDefaultName = !state.name || state.name === "Оператор" || state.name === "Operator";
      elWidget.innerHTML = `
        <div class="widget-caption">${L("Журнал учёта личного состава — назови имя или позывной:", "Personnel Roster — state your name or callsign:")}</div>
        <div class="name-input-row">
          <input id="callsign-input" type="text" maxlength="18" placeholder="${L("Оператор", "Operator")}" value="${isDefaultName ? "" : state.name}" />
          <button id="callsign-ok" class="choice-btn" type="button">${L("Расписаться в журнале", "Sign the Roster")}</button>
        </div>
      `;
      const inp = document.getElementById("callsign-input");
      const btn = document.getElementById("callsign-ok");
      setTimeout(() => inp.focus(), 30);
      const submit = () => {
        const v = inp.value.trim();
        state.name = v || "Оператор";
        inp.blur();
        updateVisualSanityAndSelfModal();
        window.SFX.choice();
        goToNode(node.choices[0].to);
      };
      btn.onclick = submit;
      inp.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          submit();
        }
      };
      return;
    }

    // 2. Interactive Barracks Card Game (Block 2.3)
    if (node.effects && node.effects.card_game) {
      renderCardGameWidget(node);
      return;
    }

    // 3. Kampo's Pill Trip «Мини-мноска»
    if (node.effects && node.effects.pill_mnoska) {
      renderPillMnoskaWidget();
      return;
    }

    const validChoices = node.choices.filter((ch) => checkCondition(ch.cond));

    // Final Ending buttons
    if (node.ending && validChoices.length === 0) {
      const restartBtn = document.createElement("button");
      restartBtn.type = "button";
      restartBtn.className = "choice-btn loop-choice";
      restartBtn.textContent = L("Начать новую смену", "Start a New Shift");
      restartBtn.onclick = () => {
        window.SFX.loopShift();
        startNewGame();
      };

      const archiveBtn = document.createElement("button");
      archiveBtn.type = "button";
      archiveBtn.className = "choice-btn";
      archiveBtn.textContent = L("Открытые концовки", "Unlocked Endings");
      archiveBtn.onclick = () => openEndingsModal();

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "choice-btn";
      titleBtn.textContent = L("В главное меню", "Main Menu");
      titleBtn.onclick = () => showTitleScreen();

      elChoices.appendChild(restartBtn);
      elChoices.appendChild(archiveBtn);
      elChoices.appendChild(titleBtn);
      return;
    }

    const listToShow = validChoices.length > 0 ? validChoices : node.choices.slice(0, 1);

    listToShow.forEach((ch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isLoopJump =
        (node.effects && node.effects.is_death) ||
        (CHECKPOINT_HUBS.has(ch.to) && (ch.label.includes("смен") || (ch.label_en && /shift/i.test(ch.label_en))));
      btn.className = "choice-btn" + (isLoopJump ? " loop-choice" : "");
      const rawChoiceLabel = (isEn() && ch.label_en) ? ch.label_en : ch.label;
      btn.textContent = rawChoiceLabel.replace(/\s*\[(?:ПЕТЛЯ|LOOP)\]/gi, "");

      // Block 3.1: Willpower suppression degradation on refusing Kampo's post-surgery pills
      if (node.id === "d58f4384f0bec32d" && ch.to === "b5e3483758baee06") {
        const refs = state.basementRefusals || 0;
        if (refs === 1) {
          btn.textContent = L("Не… не принимать… [пальцы сводит]", "Don't… don't take them… [fingers cramping]");
          btn.classList.add("degraded-1");
        } else if (refs >= 2) {
          btn.textContent = L("Не принимать [ТЕЛО НЕ СЛУШАЕТСЯ]", "Refuse [BODY WON'T OBEY]");
          btn.classList.add("degraded-locked");
          btn.disabled = true;
        }
      }

      btn.onmouseenter = () => {
        if (!btn.disabled) window.SFX.hover();
      };
      btn.onclick = () => {
        if (btn.disabled) return;
        window.SFX.choice();
        goToNode(ch.to, ch.effects);
      };
      elChoices.appendChild(btn);
    });
  }

  // Block 2.3: Multi-step Barracks Card Game with live spoken replies & interactive card play (Bilingual)
  function renderCardGameWidget(node) {
    const setTableLine = (speaker, emo, line) => {
      renderStageCast(["filin", "seryi", "fara"], speaker, line, emo);
      elStory.innerHTML = `<p>${escapeAndBold(line)}</p>`;
      appendToBacklog(speaker, line);
    };

    setTableLine("seryi", "seryi", L(
      "— Ну, а тебя каким ветром сюда прибило, малой? Тоже за длинным рублём или от кого бежишь?",
      "\"So what wind blew you out here, kid? Chasing the fat payout too, or running from somebody?\""
    ));
    elChoices.innerHTML = "";

    const startCardRound = () => {
      elChoices.innerHTML = "";
      const plays = [
        {
          lbl: L("Пойти с козырного туза прямо под Серого", "Lead with the trump ace straight at Seryi"),
          place: 1,
          bonus: 2,
          speaker: "seryi",
          emo: "seryi_laugh",
          reply: L(
            "— Ах ты ж жук! Чисто срезал! — Серый с хохотом хлопает ладонью по ящику: я выхожу из кона первым, обходя и его, и Филина, а растерянный Фара снова остаётся с полной горстью погон.",
            "\"You slick bastard! Cut me clean!\" Seryi barks a laugh and slaps his palm down on the ammo crate: I clear my hand first ahead of both him and Filin, leaving a flustered Fara stuck holding the deck again."
          ),
        },
        {
          lbl: L("Придержать старшую масть и сыграть осторожно", "Hold your high suit back and play cautiously"),
          place: 2,
          bonus: 1,
          speaker: "filin",
          emo: "filin_smirk",
          reply: L(
            "— Башка варит, не жадничаешь, — коротко роняет Филин. Серый закрывает кон первым, я сбрасываю карты вторым, а Фара опять безнадёжно путает бубны с червями.",
            "\"Got a head on your shoulders — you don't get greedy,\" Filin mutters. Seryi goes out first, I shed my last cards second, and Fara hopelessly mixes up diamonds and hearts again."
          ),
        },
        {
          lbl: L("Сбросить мелкую пару наугад под Фару", "Toss a low pair blindly toward Fara"),
          place: 3,
          bonus: 0,
          speaker: "fara",
          emo: "fara_smile",
          reply: L(
            "— Эх, опять все карты мне в руки ушли! — виновато улыбается Фара, собирая колоду. Я еле отбиваюсь третьим — от дураков спас только он.",
            "\"Aw man, stuck with the whole pile again!\" Fara grins sheepishly as he gathers the deck. I barely scrape out in third — he's the only reason I didn't lose."
          ),
        },
      ];

      plays.forEach((pl) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "choice-btn";
        b.textContent = pl.lbl;
        b.onmouseenter = () => window.SFX.hover();
        b.onclick = () => {
          window.SFX.choice();
          if (pl.bonus > 0) applyEffects({ rep: pl.bonus });
          updateVisualSanityAndSelfModal();
          saveGame();
          setTableLine(pl.speaker, pl.emo, pl.reply);
          elChoices.innerHTML = "";
          const finishBtn = document.createElement("button");
          finishBtn.type = "button";
          finishBtn.className = "choice-btn";
          finishBtn.textContent = L(
            "Подняться из-за стола и заступить в ночной наряд",
            "Step away from the crate and report for night watch"
          );
          finishBtn.onmouseenter = () => window.SFX.hover();
          finishBtn.onclick = () => {
            window.SFX.choice();
            goToNode(node.choices[0].to);
          };
          elChoices.appendChild(finishBtn);
        };
        elChoices.appendChild(b);
      });
    };

    [
      {
        lbl: L(
          "Рассказать честно про долги стариков и выбитые двери",
          "Tell the truth about your parents' debts and kicked-in doors"
        ),
        openUp: true,
        speaker: "seryi",
        emo: "seryi_grim",
        reply: L(
          "— Паршивая петля, малой… — мрачнеет Серый, а Филин молча кивает из тени: «Тут полвзвода за чужие долги расплачивается. Держись своих — целее будешь. Ладно, разбирай карты».",
          "\"Rotten noose, kid…\" Seryi's face darkens while Filin gives a quiet nod from the shadows: \"Half the platoon's here paying off someone else's blood money. Stick close to your own and you'll stay in one piece. Come on, pick up your cards.\""
        ),
      },
      {
        lbl: L(
          "Пожать плечами: «За деньгами приехал, как и все»",
          "Shrug: \"Came for the pay, same as everyone\""
        ),
        openUp: false,
        speaker: "seryi",
        emo: "seryi",
        reply: L(
          "— Ну, дело хозяйское, в душу лезть не стану, — хмыкает Серый, раскидывая по ящику по шесть засаленных карт. — Гляди в козыри.",
          "\"Fair enough, none of my business,\" Seryi grunts, dealing six greasy cards apiece across the crate. \"Watch the trump suit.\""
        ),
      },
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice-btn";
      b.textContent = opt.lbl;
      b.onmouseenter = () => window.SFX.hover();
      b.onclick = () => {
        window.SFX.choice();
        if (opt.openUp) applyEffects({ rep: 1 });
        updateVisualSanityAndSelfModal();
        saveGame();
        setTableLine(opt.speaker, opt.emo, opt.reply);
        startCardRound();
      };
      elChoices.appendChild(b);
    });
  }

  function renderPillMnoskaWidget() {
    const OVERRIDES = isEn()
      ? [
          "YOU DON'T GET TO CHOOSE",
          "WHO ASKED YOU?",
          "YOUR HANDS AREN'T YOURS ANYMORE",
          "THE DOSE ALREADY DECIDED FOR YOU",
          "THERE IS NO 'I'",
        ]
      : [
          "ТЫ НЕ ДОСТОИН ВЫБИРАТЬ",
          "КТО ТЕБЯ СПРАШИВАЛ?",
          "РУКИ БОЛЬШЕ НЕ ТВОИ",
          "ДОЗА УЖЕ РЕШИЛА ЗА ТЕБЯ",
          "НЕТ НИКАКОГО «Я»",
        ];
    const FAKE_ROUNDS = isEn()
      ? [
          ["Spit the pills into the sink", "Call for help", "Breathe deeper and fall asleep"],
          ["Remember your mother's face", "Step out into the fresh air", "Rip the stitches on your stomach"],
          ["Stop", "Do not open the bathhouse door", "Wake up"],
        ]
      : [
          ["Выплюнуть таблетки в раковину", "Позвать на помощь", "Вдохнуть глубже и уснуть"],
          ["Вспомнить лицо матери", "Выйти на свежий воздух", "Сорвать швы на животе"],
          ["Остановиться", "Не открывать дверь в баню", "Проснуться"],
        ];
    let round = 0;

    const showRound = () => {
      elChoices.innerHTML = "";
      if (round >= FAKE_ROUNDS.length) {
        const nextTarget = state.rep < 0 ? "ac4d75fded07af0d" : "634e6a5a1610a2c9";
        goToNode(nextTarget);
        return;
      }
      FAKE_ROUNDS[round].forEach((txt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "choice-btn loop-choice";
        b.textContent = txt;
        b.onclick = () => {
          window.SFX.pill();
          triggerFlash("death-flash");
          triggerCameraShake("medium");
          elMnoska.classList.remove("hidden");
          elMnoska.textContent = OVERRIDES[Math.floor(Math.random() * OVERRIDES.length)];
          round += 1;
          setTimeout(showRound, 680);
        };
        elChoices.appendChild(b);
      });
    };
    showRound();
  }

  // Interactive Mid-Conversation «Shoot Yourself / Застрелиться» NPC Reaction & Interruption (Bilingual)
  const GUN_AIM_REACTIONS = {
    seryi: {
      emo: "seryi_shout",
      blastEmo: "seryi_shout",
      lines: [
        "— Эй, малой, ты чего творишь?! А ну убери ствол от башки, слышишь меня?!",
        "— Ты совсем тронулся?! Опусти железо, дурень, не смей дурить!",
      ],
      linesEn: [
        "\"Hey, kid, what the hell are you doing?! Get that barrel away from your head, you hear me?!\"",
        "\"Have you lost your goddamn mind?! Lower the iron, you idiot, don't do anything stupid!\"",
      ],
      relief: "— Твою мать… Убрал? Ещё раз так дёрнешься — сам затвор скручу.",
      reliefEn: "\"Jesus Christ… Lowered it? Twitch like that one more time and I'll strip the bolt myself.\"",
    },
    fara: {
      emo: "fara_shock",
      blastEmo: "fara_terror",
      lines: [
        "— Брат, стой, ты что делаешь?! Не надо, убери пистолет, прошу тебя!",
        "— Эй, постой! Ты чего задумал?! Опусти руку, не делай этого!",
      ],
      linesEn: [
        "\"Man, stop — what are you doing?! Please don't, take the gun away from your head!\"",
        "\"Hey, wait! What are you thinking?! Lower your hand, please don't do this!\"",
      ],
      relief: "— Господи… Не пугай так, у меня аж руки затряслись…",
      reliefEn: "\"Oh God… Don't scare me like that, my whole hands are shaking…\"",
    },
    filin: {
      emo: "filin_shock",
      blastEmo: "filin_shock",
      lines: [
        "— Стой. Ты чего делаешь? Медленно убери ствол от виска.",
        "— Не дури. Палец со скобы убери — прямо сейчас.",
      ],
      linesEn: [
        "\"Freeze. What are you doing? Take the barrel away from your temple. Slowly.\"",
        "\"Don't be an idiot. Finger off the trigger guard — right now.\"",
      ],
      relief: "— Выдохни. Живым отсюда ещё успеешь не выйти.",
      reliefEn: "\"Exhale. You'll have plenty of chances to die out here without rushing it.\"",
    },
    pelei: {
      emo: "pelei_panic",
      blastEmo: "pelei_tears",
      lines: [
        "— Ты что… ты что делаешь?! Стой, не смей! Не оставляй меня тут одного!",
        "— Господи, убери пистолет от головы! Ты с ума сошёл?! Что ты творишь?!",
      ],
      linesEn: [
        "\"What… what are you doing?! Stop, don't you dare! Don't leave me out here alone!\"",
        "\"Oh God, get that gun away from your head! Have you gone insane?! What are you doing?!\"",
      ],
      relief: "— Блядь… не делай так больше, я чуть не поседел…",
      reliefEn: "\"Fuck… never do that again, my heart nearly stopped…\"",
    },
    kampo: {
      emo: "kampo_manic",
      blastEmo: "kampo_manic",
      lines: [
        "— О как… Что ты делаешь? Решил проверить, что там за порогом, без моей анестезии?",
        "— Надо же, какая спешка. Ну же — или палец на спуске всё-таки дрогнет?",
      ],
      linesEn: [
        "\"Well now… What's this? Decided to peek beyond the threshold without my anesthesia?\"",
        "\"My, what a hurry. Go on then — or is that finger on the trigger going to flinch after all?\"",
      ],
      relief: "— Передумал? Жаль. А глаза на секунду стали совсем живые.",
      reliefEn: "\"Changed your mind? Pity. For a second there, your eyes looked genuinely alive.\"",
    },
    tom: {
      emo: "tom_sad",
      blastEmo: "tom_rage",
      lines: [
        "— Эй, постой, приятель, ты что делаешь?! Опусти ствол, мы же просто разговариваем!",
        "— Тише, тише! Убери железо от виска — зачем же так сразу?",
      ],
      linesEn: [
        "\"Hey, easy there, pal — what are you doing?! Lower the gun, we're just talking!\"",
        "\"Whoa, steady! Take the iron off your temple — why rush like that?\"",
      ],
      relief: "— Вот и славно. Оружием махать — последнее дело.",
      reliefEn: "\"There we go. Waving iron around is the last thing anybody needs.\"",
    },
    tom_cold: {
      emo: "tom_smirk",
      blastEmo: "tom_smirk",
      lines: [
        "— Что ты делаешь? Сам себе трибунал решил выписать? Валяй, казённый патрон сэкономишь.",
        "— Ну давай, не тяни. Одним дезертиром меньше возиться.",
      ],
      linesEn: [
        "\"What's that? Writing your own court-martial? Go right ahead — you'll save me a bullet.\"",
        "\"Well, don't drag it out. One less deserter on my hands.\"",
      ],
      relief: "— Кишка тонка. Я так и думал.",
      reliefEn: "\"No guts. Just what I thought.\"",
    },
    lieutenant: {
      emo: "lieutenant_shout",
      blastEmo: "lieutenant_shout",
      lines: [
        "— Солдат, ты что творишь?! Отставить! Немедленно убрать оружие от головы!",
        "— С ума сошёл?! Оружие к осмотру на стол — это приказ!",
      ],
      linesEn: [
        "\"Soldier, what the hell are you doing?! Belay that! Weapon away from your head immediately!\"",
        "\"Out of your mind?! Sidearm on the table for inspection — that's an order!\"",
      ],
      relief: "— Предохранитель на место. Ещё одна такая выходка — пойдёшь под арест.",
      reliefEn: "\"Safety on. Pull one more stunt like that and you're going straight to the stockade.\"",
    },
  };

  function getSceneWitnesses() {
    if (!currentNode || currentNode.cg) return [];
    const beat = currentBeats[Math.max(0, beatIdx)];
    if (beat && beat.cg) return [];
    const rawCast = (beat && beat.cast !== null)
      ? beat.cast
      : (currentNode.cast || (currentNode.char ? [currentNode.char] : []));
    return rawCast.filter((c) => NPC_META[c]);
  }

  function pickReactingNpc(witnesses) {
    const beat = currentBeats[Math.max(0, beatIdx)];
    if (beat && beat.speaker && witnesses.includes(beat.speaker)) {
      return beat.speaker;
    }
    if (currentNode && currentNode.char && witnesses.includes(currentNode.char)) {
      return currentNode.char;
    }
    return witnesses[0] || "";
  }

  function lowerGun(showReliefBeat = false) {
    if (!gunDrawn) return;
    gunDrawn = false;
    elApp.classList.remove("gun-drawn");
    window.SFX.duck(false);
    if (typeof window.SFX.stopGunBreath === "function") window.SFX.stopGunBreath();
    btnShootSelf.classList.remove("armed");
    btnShootSelf.textContent = L("Застрелиться", "Shoot Yourself");
    btnLookSelf.textContent = L("Посмотреть на себя", "Look at Yourself");
    updateHudShootButtonState();

    const witnesses = getSceneWitnesses();
    const reactor = pickReactingNpc(witnesses);

    if (showReliefBeat && reactor && GUN_AIM_REACTIONS[reactor] && !wasChoiceOpenBeforeGun) {
      const rInfo = GUN_AIM_REACTIONS[reactor];
      const reliefTxt = isEn() ? rInfo.reliefEn : rInfo.relief;
      renderStageCast(witnesses, reactor, "", "");
      elNpcName.textContent = getCharDisplayName(reactor);
      elNpcName.classList.remove("hidden");
      isTyping = false;
      fullCurrentHtml = `<p>${escapeAndBold(reliefTxt)}</p>`;
      elStory.innerHTML = fullCurrentHtml;
      elNextInd.classList.remove("hidden");
      beatIdx = Math.max(-1, beatIdx - 1);
      return;
    }

    const restoreIdx = Math.max(0, beatIdx);
    if (currentBeats[restoreIdx]) {
      showBeat(restoreIdx);
      finishTyping();
    }
    if (wasChoiceOpenBeforeGun && currentNode) {
      wasChoiceOpenBeforeGun = false;
      openNodeChoices(currentNode);
    }
  }

  function closeSelfModal() {
    elSelfOverlay.classList.add("hidden");
    btnLookSelf.classList.remove("active", "armed");
    btnLookSelf.blur();
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
  }

  // HUD Button 1: «Посмотреть на себя» (or «Опустить ствол»)
  btnLookSelf.addEventListener("click", (e) => {
    e.stopPropagation();
    if (gunDrawn) {
      window.SFX.choice();
      lowerGun(true);
      return;
    }
    updateVisualSanityAndSelfModal();
    elSelfOverlay.classList.remove("hidden");
    btnLookSelf.blur();
  });

  document.getElementById("self-close").addEventListener("click", () => {
    closeSelfModal();
  });

  elSelfOverlay.addEventListener("click", (e) => {
    if (e.target === elSelfOverlay) closeSelfModal();
  });

  // HUD Button 2: «Застрелиться»
  btnShootSelf.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!state || btnShootSelf.disabled) return;

    if (!gunDrawn) {
      gunDrawn = true;
      wasChoiceOpenBeforeGun = choiceOverlayOpen;
      if (choiceOverlayOpen) {
        elChoiceLayer.classList.add("hidden");
        elApp.classList.remove("choices-open");
        choiceOverlayOpen = false;
      }
      closeAllModals();
      stopTypingTimer();
      isTyping = false;

      elApp.classList.add("gun-drawn");
      triggerCameraShake("medium");
      window.SFX.duck(true);
      window.SFX.gunAim();

      btnShootSelf.classList.add("armed");
      btnShootSelf.textContent = L("Спустить курок", "Pull Trigger");
      btnLookSelf.textContent = L("Опустить ствол", "Lower Gun");

      const witnesses = getSceneWitnesses();
      const reactor = pickReactingNpc(witnesses);

      const slots = Array.from(elVnStage.querySelectorAll(".vn-char-slot"));
      slots.forEach((slot) => {
        const cKey = slot.dataset.char;
        const rCfg = GUN_AIM_REACTIONS[cKey];
        const img = slot.querySelector("img");
        if (img && rCfg && INSTALLED_EMOTIONS.has(rCfg.emo)) {
          img.src = `assets/chars/${rCfg.emo}.png?v=${ASSET_VER}`;
        }
        slot.classList.remove("is-listening", "is-neutral", "npc-flinch");
        void slot.offsetWidth;
        slot.classList.add(cKey === reactor ? "is-speaking" : "is-neutral", "npc-flinch");
      });

      if (reactor && GUN_AIM_REACTIONS[reactor]) {
        const rCfg = GUN_AIM_REACTIONS[reactor];
        const pool = isEn() ? rCfg.linesEn : rCfg.lines;
        const line = pool[Math.floor(Math.random() * pool.length)];
        elNpcName.textContent = getCharDisplayName(reactor);
        elNpcName.classList.remove("hidden");
        elStory.innerHTML = `<p>${escapeAndBold(line)}</p>`;
      } else {
        elNpcName.classList.add("hidden");
        elStory.innerHTML = `<p>${L(
          "Холодный дульный срез упирается под челюсть. В ушах глухо бухает собственная кровь — остаётся только дожать спуск.",
          "The freezing muzzle presses hard beneath my jaw. My own blood hammers dully in my ears — all that's left is to squeeze the trigger."
        )}</p>`;
      }
      elNextInd.classList.add("hidden");
      return;
    }

    // 2nd Click: Pull Trigger -> loop rewind
    gunDrawn = false;
    wasChoiceOpenBeforeGun = false;
    elApp.classList.remove("gun-drawn");
    window.SFX.duck(false);
    btnShootSelf.classList.remove("armed");
    btnShootSelf.textContent = L("Застрелиться", "Shoot Yourself");
    btnLookSelf.textContent = L("Посмотреть на себя", "Look at Yourself");
    hideChoiceOverlay();
    closeAllModals();

    Array.from(elVnStage.querySelectorAll(".vn-char-slot")).forEach((slot) => {
      const rCfg = GUN_AIM_REACTIONS[slot.dataset.char];
      const img = slot.querySelector("img");
      if (img && rCfg && INSTALLED_EMOTIONS.has(rCfg.blastEmo)) {
        img.src = `assets/chars/${rCfg.blastEmo}.png?v=${ASSET_VER}`;
      }
    });

    window.SFX.impact("suicide");
    triggerFlash("death-flash");
    triggerCameraShake("heavy");
    state.deaths += 1;
    state.shift += 1;
    state.lastDeathCause = "suicide";
    state.lastDeathType = "suicide";
    const shootSanityHit = state.painShield ? 6 : 12;
    state.painShield = false;
    state.sanity = Math.max(0, state.sanity - shootSanityHit);
    refreshTraits();

    const targetHub = state.lastHubId && DATA.nodes[state.lastHubId] ? state.lastHubId : "fe814eb47b1125e4";
    state.loopedAtHub = targetHub;
    restoreTimelineOnLoop(targetHub);

    if (loopTransitionTimer) clearTimeout(loopTransitionTimer);
    loopTransitionTimer = setTimeout(() => {
      delete elApp.dataset.agony;
      window.SFX.returnByDeath(state.deaths);
      triggerFlash("return-shock-flash");
      triggerCameraShake("medium");
      state.nodeId = targetHub;
      const hubNode = DATA.nodes[targetHub];
      currentNode = hubNode;
      sceneCharEmotion = {};
      preloadNodeSprites(hubNode);
      elCornerActions.classList.remove("hidden");
      elVnStage.innerHTML = "";
      elVnStage.dataset.count = "0";
      elStory.innerHTML = "";
      elNpcName.classList.add("hidden");
      setBackground(hubNode.bg, hubNode.cg, true);
      updateVisualSanityAndSelfModal();
      saveGame();
      currentBeats = buildBeatsForNode(hubNode);
      showShiftBanner(state.shift, L("Выстрел оборвал смену", "Shot Cut the Shift Short"), () => {
        showBeat(0);
      });
    }, 460);
  });

  // Modals: Backlog, Settings, Pause, Endings
  let subModalReturnToPause = false;

  function closeAllModals() {
    subModalReturnToPause = false;
    closeSelfModal();
    elPauseOverlay.classList.add("hidden");
    elLogOverlay.classList.add("hidden");
    elSettingsOverlay.classList.add("hidden");
    elModal.classList.add("hidden");
  }

  function closeSubModal(el) {
    el.classList.add("hidden");
    if (subModalReturnToPause && elTitle.classList.contains("hidden")) {
      subModalReturnToPause = false;
      elPauseOverlay.classList.remove("hidden");
    } else {
      subModalReturnToPause = false;
    }
  }

  function isAnyModalOpen() {
    return (
      !elSelfOverlay.classList.contains("hidden") ||
      !elPauseOverlay.classList.contains("hidden") ||
      !elLogOverlay.classList.contains("hidden") ||
      !elSettingsOverlay.classList.contains("hidden") ||
      !elModal.classList.contains("hidden")
    );
  }

  function openBacklogModal(fromPause = false) {
    if (!state) return;
    subModalReturnToPause = Boolean(fromPause);
    const body = document.getElementById("log-body");
    body.innerHTML = "";
    const list = state.backlog || [];
    if (list.length === 0) {
      body.innerHTML = `<div class="ending-item locked">${L("История этой смены пока пуста.", "Dialogue history for this shift is empty.")}</div>`;
    } else {
      list.forEach((item) => {
        const div = document.createElement("div");
        div.className = "backlog-entry";
        div.innerHTML =
          (item.speaker ? `<div class="backlog-speaker">${escapeAndBold(item.speaker)}</div>` : "") +
          `<div class="backlog-text">${escapeAndBold(item.text)}</div>`;
        body.appendChild(div);
      });
    }
    elPauseOverlay.classList.add("hidden");
    elLogOverlay.classList.remove("hidden");
    setTimeout(() => { body.scrollTop = body.scrollHeight; }, 10);
  }

  function openSettingsModal(fromPause = false) {
    subModalReturnToPause = Boolean(fromPause);
    elPauseOverlay.classList.add("hidden");
    const rngBgm = document.getElementById("rng-bgm");
    const rngSfx = document.getElementById("rng-sfx");
    rngBgm.value = String(Math.round(settings.bgmVol * 100));
    rngSfx.value = String(Math.round(settings.sfxVol * 100));
    document.getElementById("lbl-bgm-vol").textContent = `${rngBgm.value}%`;
    document.getElementById("lbl-sfx-vol").textContent = `${rngSfx.value}%`;

    document.querySelectorAll("#speed-btns .speed-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.speed === settings.textSpeed);
    });
    elSettingsOverlay.classList.remove("hidden");
  }

  function openPauseModal() {
    if (!elTitle.classList.contains("hidden")) return;
    elPauseOverlay.classList.remove("hidden");
  }

  function openEndingsModal() {
    elModalTitle.textContent = isEn()
      ? `Unlocked Endings (${Object.keys(unlockedEndings).length} / ${DATA.totalEndings})`
      : `Открытые концовки (${Object.keys(unlockedEndings).length} / ${DATA.totalEndings})`;
    elModalBody.innerHTML = "";
    const entries = Object.values(DATA.endingsCatalog).sort((a, b) => a.code.localeCompare(b.code));
    entries.forEach((item) => {
      const isUnl = Boolean(unlockedEndings[item.code]);
      const d = document.createElement("div");
      d.className = `ending-item ${isUnl ? "unlocked" : "locked"}`;
      const endTitle = (isEn() && item.title_en) ? item.title_en : item.title;
      d.innerHTML = `<strong>[${item.code}]</strong> — ${isUnl ? endTitle : L("Не открыто", "Locked")}`;
      elModalBody.appendChild(d);
    });
    elModal.classList.remove("hidden");
  }

  function applyUiLanguage() {
    document.documentElement.lang = settings.lang;
    document.title = isEn() ? "OPERATOR // SHIFT" : "ОПЕРАТОР // SHIFT";

    const langPillText = isEn() ? "EN · RU" : "RU · EN";
    if (btnHudLang) btnHudLang.textContent = langPillText;
    if (btnTitleLang) btnTitleLang.textContent = langPillText;

    const setTxt = (id, ru, en) => {
      const el = document.getElementById(id);
      if (el) el.textContent = isEn() ? en : ru;
    };

    if (!gunDrawn) {
      btnLookSelf.textContent = L("Посмотреть на себя", "Look at Yourself");
      btnShootSelf.textContent = L("Застрелиться", "Shoot Yourself");
    } else {
      btnLookSelf.textContent = L("Опустить ствол", "Lower Gun");
      btnShootSelf.textContent = L("Спустить курок", "Pull Trigger");
    }
    btnHudLog.textContent = L("История", "History");
    btnHudLog.title = L("История реплик (Колесо вверх)", "Dialogue History (Scroll Up)");
    btnHudMenu.textContent = L("Меню [Esc]", "Menu [Esc]");

    setTxt("lbl-main-title", "ОПЕРАТОР", "OPERATOR");
    setTxt("lbl-main-subtitle", "Визуальная новелла // SHIFT", "Visual Novel // SHIFT");
    setTxt("btn-continue", "Продолжить", "Continue");
    setTxt("btn-new-game", "Новая игра", "New Game");
    setTxt("btn-title-settings", "Настройки", "Settings");
    setTxt("lbl-title-endings", "Открытые концовки", "Unlocked Endings");
    setTxt("btn-reset-all", "Сбросить память", "Reset Memory");
    setTxt(
      "lbl-cw-note",
      "18+ // Военный хоррор, жестокость, психологическое давление",
      "18+ // War horror, graphic violence, psychological distress"
    );

    setTxt("lbl-self-sanity", "Рассудок", "Sanity");
    setTxt("lbl-inv-title", "Снаряжение в карманах", "Items in Pockets");
    setTxt("self-close", "Отвести взгляд", "Look Away");

    setTxt("lbl-pause-title", "Пауза", "Paused");
    setTxt("btn-pause-resume", "Продолжить", "Resume");
    setTxt("btn-pause-log", "История реплик", "Dialogue History");
    setTxt("btn-pause-settings", "Настройки", "Settings");
    setTxt("btn-pause-title", "В главное меню", "Main Menu");

    setTxt("lbl-log-title", "История реплик", "Dialogue History");
    setTxt("log-close", "Закрыть [Esc]", "Close [Esc]");

    setTxt("lbl-settings-title", "Настройки", "Settings");
    setTxt("settings-close", "Закрыть [Esc]", "Close [Esc]");
    setTxt("lbl-bgm-caption", "Громкость музыки и эмбиента:", "Music & Ambience Volume:");
    setTxt("lbl-sfx-caption", "Громкость звуковых эффектов:", "Sound Effects Volume:");
    setTxt("lbl-speed-caption", "Скорость печати текста:", "Text Speed:");
    setTxt("modal-close", "Закрыть [Esc]", "Close [Esc]");

    const speedLabels = {
      slow: L("Медленно", "Slow"),
      normal: L("Обычная", "Normal"),
      fast: L("Быстро", "Fast"),
      instant: L("Мгновенно", "Instant"),
    };
    document.querySelectorAll("#speed-btns .speed-btn").forEach((b) => {
      if (speedLabels[b.dataset.speed]) b.textContent = speedLabels[b.dataset.speed];
    });
    document.querySelectorAll("#lang-btns .speed-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === settings.lang);
    });

    if (state) {
      updateVisualSanityAndSelfModal();
    } else {
      updateHudShootButtonState();
    }

    if (!elModal.classList.contains("hidden")) {
      openEndingsModal();
    }

    // Re-render live beat & open choices on the fly if mid-game!
    if (state && currentNode && elTitle.classList.contains("hidden") && !gunDrawn) {
      const savedIdx = Math.max(0, beatIdx);
      const wasChoices = choiceOverlayOpen;
      currentBeats = buildBeatsForNode(currentNode);
      const clampedIdx = Math.min(savedIdx, Math.max(0, currentBeats.length - 1));
      if (wasChoices) {
        openNodeChoices(currentNode);
      } else if (currentBeats[clampedIdx]) {
        showBeat(clampedIdx);
        finishTyping();
      }
    }
  }

  function setLanguage(newLang) {
    if (newLang !== "en" && newLang !== "ru") return;
    settings.lang = newLang;
    saveSettings();
    applyUiLanguage();
  }

  function toggleLanguage() {
    window.SFX.choice();
    setLanguage(settings.lang === "en" ? "ru" : "en");
  }

  if (btnHudLang) {
    btnHudLang.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleLanguage();
    });
  }
  if (btnTitleLang) {
    btnTitleLang.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleLanguage();
    });
  }
  document.querySelectorAll("#lang-btns .speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.SFX.choice();
      setLanguage(btn.dataset.lang);
    });
  });

  // Wire HUD & Pause / Settings / Backlog controls
  btnHudLog.addEventListener("click", (e) => {
    e.stopPropagation();
    openBacklogModal(false);
  });

  btnHudMenu.addEventListener("click", (e) => {
    e.stopPropagation();
    openPauseModal();
  });

  document.getElementById("btn-pause-resume").onclick = () => elPauseOverlay.classList.add("hidden");
  document.getElementById("btn-pause-log").onclick = () => openBacklogModal(true);
  document.getElementById("btn-pause-settings").onclick = () => openSettingsModal(true);
  document.getElementById("btn-pause-title").onclick = () => showTitleScreen();

  document.getElementById("log-close").onclick = () => closeSubModal(elLogOverlay);
  document.getElementById("settings-close").onclick = () => closeSubModal(elSettingsOverlay);
  document.getElementById("modal-close").onclick = () => elModal.classList.add("hidden");

  [elPauseOverlay, elModal].forEach((ov) => {
    ov.addEventListener("click", (e) => {
      if (e.target === ov) ov.classList.add("hidden");
    });
  });
  [elLogOverlay, elSettingsOverlay].forEach((ov) => {
    ov.addEventListener("click", (e) => {
      if (e.target === ov) closeSubModal(ov);
    });
  });

  document.getElementById("rng-bgm").addEventListener("input", (e) => {
    const val = parseInt(e.target.value, 10);
    settings.bgmVol = val / 100;
    document.getElementById("lbl-bgm-vol").textContent = `${val}%`;
    window.SFX.setVolumes(settings.bgmVol, settings.sfxVol);
    saveSettings();
  });

  document.getElementById("rng-sfx").addEventListener("input", (e) => {
    const val = parseInt(e.target.value, 10);
    settings.sfxVol = val / 100;
    document.getElementById("lbl-sfx-vol").textContent = `${val}%`;
    window.SFX.setVolumes(settings.bgmVol, settings.sfxVol);
    saveSettings();
  });

  document.querySelectorAll("#speed-btns .speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      settings.textSpeed = btn.dataset.speed;
      document.querySelectorAll("#speed-btns .speed-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      saveSettings();
    });
  });

  // Mouse wheel up opens Backlog during gameplay (Block 1.6)
  window.addEventListener("wheel", (e) => {
    if (!elTitle.classList.contains("hidden") || isAnyModalOpen() || choiceOverlayOpen || gunDrawn) return;
    if (e.deltaY < -18) {
      openBacklogModal();
    }
  }, { passive: true });

  // Block 1.2: Guaranteed clean New Game at startNode (7a0612c86f00f110) + СМЕНА 1!
  function clearPendingTimers() {
    stopTypingTimer();
    if (loopTransitionTimer) { clearTimeout(loopTransitionTimer); loopTransitionTimer = null; }
    if (shiftBannerTimer1) { clearTimeout(shiftBannerTimer1); shiftBannerTimer1 = null; }
    if (shiftBannerTimer2) { clearTimeout(shiftBannerTimer2); shiftBannerTimer2 = null; }
    pendingShiftRenderFn = null;
    elApp.classList.remove("shift-blackout");
    isTyping = false;
  }

  function startNewGame() {
    clearPendingTimers();
    if (gunDrawn) lowerGun(false);
    delete elApp.dataset.agony;
    window.SFX.stopAgonyAudio(true);
    closeAllModals();
    hideChoiceOverlay();
    window.SFX.init();

    state = freshState();
    elVnStage.innerHTML = "";
    elVnStage.dataset.count = "0";
    elStory.innerHTML = "";
    elNpcName.classList.add("hidden");
    elTitle.classList.add("hidden");
    elStage.classList.remove("hidden");
    showShiftBanner(1, L("Начало смены", "Shift Begins"));
    goToNode("7a0612c86f00f110", null, true);
  }

  function continueGame() {
    if (!hasValidSave()) return;
    clearPendingTimers();
    closeAllModals();
    window.SFX.init();

    state = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!state.lastHubId) state.lastHubId = "fe814eb47b1125e4";
    if (!Array.isArray(state.backlog)) state.backlog = [];
    elTitle.classList.add("hidden");
    elStage.classList.remove("hidden");
    goToNode(state.nodeId);
  }

  // Block 1.2 & 1.4: Opaque Title Screen + Disabled «Продолжить» when no valid save exists
  function showTitleScreen() {
    clearPendingTimers();
    if (gunDrawn) lowerGun(false);
    delete elApp.dataset.agony;
    window.SFX.stopAgonyAudio(true);
    hideChoiceOverlay();
    closeAllModals();

    elVnStage.innerHTML = "";
    elVnStage.dataset.count = "0";
    elStage.classList.add("hidden");
    elTitle.classList.remove("hidden");

    setBackground("camp_day", "");
    window.SFX.setMood("title");

    const btnCont = document.getElementById("btn-continue");
    btnCont.disabled = !hasValidSave();
    updateEndingsCounters();
  }

  document.getElementById("btn-new-game").onclick = startNewGame;
  document.getElementById("btn-continue").onclick = continueGame;
  document.getElementById("btn-title-settings").onclick = () => openSettingsModal(false);
  document.getElementById("btn-title-endings").onclick = openEndingsModal;

  document.getElementById("btn-reset-all").onclick = () => {
    const msg = L(
      "Сбросить текущее сохранение и все открытые концовки?",
      "Reset your current save and all unlocked endings?"
    );
    if (confirm(msg)) {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(ENDINGS_KEY);
      localStorage.removeItem(SEEN_KEY);
      unlockedEndings = {};
      seenNodes = new Set();
      showTitleScreen();
    }
  };

  // Click on gameplay stage / dialogue box to advance
  elStage.addEventListener("click", (e) => {
    if (
      e.target.closest("#vn-corner-actions") ||
      e.target.closest("#vn-choice-layer")
    ) {
      return;
    }
    if (gunDrawn) {
      window.SFX.choice();
      lowerGun(true);
      return;
    }
    advanceDialogueOrOpenChoices();
  });

  // Block 1.1 & 1.4: Capture-phase keyboard handler — Space/Enter NEVER activates focused HUD buttons!
  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.tagName === "INPUT" && e.target.type === "text") {
      if (e.key === "Escape") e.target.blur();
      return;
    }

    if (e.key === " " || e.key === "Enter") {
      // Prevent default button activation whenever inside gameplay without open modals/choices!
      if (elTitle.classList.contains("hidden") && !isAnyModalOpen() && !choiceOverlayOpen) {
        e.preventDefault();
        e.stopPropagation();
        if (!gunDrawn) {
          advanceDialogueOrOpenChoices();
        }
        return;
      }
    }

    if (e.key === "Escape") {
      e.preventDefault();
      if (gunDrawn) {
        lowerGun(true);
      } else if (!elSelfOverlay.classList.contains("hidden")) {
        closeSelfModal();
      } else if (!elLogOverlay.classList.contains("hidden")) {
        closeSubModal(elLogOverlay);
      } else if (!elSettingsOverlay.classList.contains("hidden")) {
        closeSubModal(elSettingsOverlay);
      } else if (!elModal.classList.contains("hidden")) {
        elModal.classList.add("hidden");
      } else if (!elPauseOverlay.classList.contains("hidden")) {
        elPauseOverlay.classList.add("hidden");
      } else if (elTitle.classList.contains("hidden")) {
        openPauseModal();
      }
    }
  }, true);

  applyUiLanguage();
  showTitleScreen();
})();
