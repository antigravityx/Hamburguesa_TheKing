/**
 * 🛸 DRON KING 3D — Operación Corrientes
 * js/dronking.js
 *
 * Vuelo 3D sobre satélite real de Corrientes Capital (MapLibre GL JS + Esri World Imagery)
 * - 100% gratis, sin API keys
 * - Sensores de gravedad/inclinación (DeviceOrientation + DeviceMotion fallback + Joystick + Teclado)
 * - Híbrido: Bombardeo táctico de Torres Oscuras + Burger-Drops en paracaídas a Castillos reales
 *
 * Trinidad R1CH0N · VERIX · ARKH
 */
(function (window, document) {
    'use strict';

    // Coordenadas reales de despegue en Corrientes Capital
    const SPAWN_ZONES = {
        matriz:    { lat: -27.4611, lon: -58.7817, bearing: 260, label: 'Matriz Río Chico' },
        costanera: { lat: -27.4678, lon: -58.8475, bearing: 15,  label: 'Costanera & Puente' },
        centro:    { lat: -27.4685, lon: -58.8335, bearing: 320, label: 'Centro / Cambá Cuá' },
        laguna:    { lat: -27.4865, lon: -58.8095, bearing: 295, label: 'Laguna Seca / 1000 Viv' }
    };

    const BARRIO_TOWER_SEEDS = [
        { name: 'Torre Costanera Norte', lat: -27.4615, lon: -58.8435 },
        { name: 'Antena Puente Belgrano', lat: -27.4748, lon: -58.8535 },
        { name: 'Bunker Cambá Cuá', lat: -27.4712, lon: -58.8405 },
        { name: 'Torre Plaza 25 de Mayo', lat: -27.4648, lon: -58.8385 },
        { name: 'Baliza Laguna Seca', lat: -27.4848, lon: -58.8058 },
        { name: 'Vigía 1000 Viviendas', lat: -27.4905, lon: -58.8235 },
        { name: 'Torreón San Jerónimo', lat: -27.4668, lon: -58.7985 },
        { name: 'Antena Molina Punta', lat: -27.4385, lon: -58.7960 },
        { name: 'Fortín Barrio Popular', lat: -27.4582, lon: -58.8062 },
        { name: 'Obelisco Campus UNNE', lat: -27.4555, lon: -58.8245 },
        { name: 'Torre San Marcelo', lat: -27.4792, lon: -58.7918 },
        { name: 'Atalaya 17 de Agosto', lat: -27.4935, lon: -58.8015 },
        { name: 'Baliza Av. Río Chico', lat: -27.4602, lon: -58.7865 },
        { name: 'Nexo Ferré & Independencia', lat: -27.4730, lon: -58.8140 }
    ];

    const METERS_PER_DEG_LAT = 111320;
    const COS_CORRIENTES = Math.cos((-27.47 * Math.PI) / 180);
    const METERS_PER_DEG_LON = METERS_PER_DEG_LAT * COS_CORRIENTES;

    // Límites geográficos del Gran Corrientes para no perderse en el mapa
    const BOUNDS = {
        minLat: -27.535, maxLat: -27.415,
        minLon: -58.875, maxLon: -58.745
    };

    // Estado principal
    const state = {
        running: false,
        mode: 'hybrid',      // 'hybrid' | 'bomber'
        spawnKey: 'matriz',
        map: null,
        mapReady: false,
        mapFailed: false,
        canvas: null,
        ctx: null,
        width: window.innerWidth,
        height: window.innerHeight,
        dpr: Math.min(window.devicePixelRatio || 1, 2),

        // Posición y física del dron
        lat: SPAWN_ZONES.matriz.lat,
        lon: SPAWN_ZONES.matriz.lon,
        bearing: SPAWN_ZONES.matriz.bearing,
        zoom: 16.35,         // 15.2 (alto) <-> 17.3 (rasante)
        altitudeM: 140,
        speedMs: 32,         // velocidad crucero inicial
        turnRate: 0,
        rollAngle: 0,        // visual tilt (-1..1)
        pitchAngle: 0,       // visual forward/back (-1..1)
        rotorPhase: 0,

        // Controles: sensores + touch + teclado
        sensorsEnabled: false,
        sensorType: 'ESPERANDO',
        rawBeta: 0,
        rawGamma: 0,
        zeroBeta: 35,
        zeroGamma: 0,
        needCalibrateZero: false,
        smoothPitch: 0,
        smoothRoll: 0,
        accelX: 0,
        accelY: 0,
        hasOrientationData: false,

        stickActive: false,
        stickX: 0,           // -1..1
        stickY: 0,           // -1..1
        keys: { up: false, down: false, left: false, right: false },

        // Juego
        score: 0,
        bestScore: Number(localStorage.getItem('theking_dron_best') || 0),
        towersDestroyed: 0,
        burgersDelivered: 0,
        combo: 0,
        lastHitTime: 0,
        soundOn: true,
        audioCtx: null,

        targets: [],         // { id, kind:'tower'|'castle', name, barrio, lat, lon, hp, maxHp, radiusM, pulseOffset, respawnAt }
        projectiles: [],     // { kind:'bomb'|'burger', startX, startY, targetX, targetY, targetLat, targetLon, progress, duration }
        explosions: [],      // { lat, lon, kind, age, maxAge, label }
        particles: [],       // partículas pantalla rápida
        lockedTarget: null,
        lastFrameTime: 0
    };

    // Referencias DOM
    const el = {};

    function initDomRefs() {
        el.canvas = document.getElementById('hudCanvas');
        el.topHud = document.getElementById('topHud');
        el.telemetryBar = document.getElementById('telemetryBar');
        el.bottomControls = document.getElementById('bottomControls');
        el.startOverlay = document.getElementById('startOverlay');
        el.scoreVal = document.getElementById('scoreVal');
        el.comboVal = document.getElementById('comboVal');
        el.hudHdg = document.getElementById('hudHdg');
        el.hudSpd = document.getElementById('hudSpd');
        el.hudAlt = document.getElementById('hudAlt');
        el.hudSensor = document.getElementById('hudSensor');
        el.hudZone = document.getElementById('hudZone');
        el.missionToast = document.getElementById('missionToast');
        el.btnBomb = document.getElementById('btnBomb');
        el.btnDrop = document.getElementById('btnDrop');
        el.btnSound = document.getElementById('btnSound');
        el.stickZone = document.getElementById('stickZone');
        el.stickKnob = document.getElementById('stickKnob');
        el.stickLabel = document.getElementById('stickLabel');
    }

    // ---------------- AUDIO SINTÉTICO (CERO ARCHIVOS EXTERNOS) ----------------
    function ensureAudio() {
        if (!state.soundOn) return null;
        if (!state.audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) state.audioCtx = new Ctx();
        }
        if (state.audioCtx && state.audioCtx.state === 'suspended') {
            state.audioCtx.resume().catch(() => {});
        }
        return state.audioCtx;
    }

    function playWhistle() {
        const ctx = ensureAudio();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.42);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.43);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.44);
    }

    function playExplosion(isBurger) {
        const ctx = ensureAudio();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (isBurger) {
            // Acorde positivo tipo entrega exitosa
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + i * 0.045);
                g.gain.setValueAtTime(0.09, now + i * 0.045);
                g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.28);
                osc.connect(g); g.connect(ctx.destination);
                osc.start(now + i * 0.045); osc.stop(now + i * 0.045 + 0.3);
            });
            return;
        }
        // Impacto grave + ruido filtrado
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.38);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.44);

        const bufLen = Math.floor(ctx.sampleRate * 0.35);
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.18, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        noise.connect(filter); filter.connect(ng); ng.connect(ctx.destination);
        noise.start(now);
    }

    // ---------------- MAPA MAPLIBRE GL JS + SATÉLITE ESRI ----------------
    function initMap(spawn) {
        if (!window.maplibregl) {
            state.mapFailed = true;
            return;
        }
        try {
            state.map = new window.maplibregl.Map({
                container: 'map',
                style: {
                    version: 8,
                    sources: {
                        'esri-sat': {
                            type: 'raster',
                            tiles: [
                                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                            ],
                            tileSize: 256,
                            maxzoom: 18,
                            attribution: 'Esri Satellite'
                        }
                    },
                    layers: [
                        { id: 'esri-sat-layer', type: 'raster', source: 'esri-sat' }
                    ]
                },
                center: [spawn.lon, spawn.lat],
                zoom: state.zoom,
                pitch: 64,
                bearing: spawn.bearing,
                interactive: false,
                attributionControl: true
            });

            state.map.on('load', () => {
                state.mapReady = true;
            });
            state.map.on('error', () => {
                // No bloquear el juego si un tile falla
            });
        } catch (err) {
            state.mapFailed = true;
        }
    }

    // ---------------- POBLACIÓN DE OBJETIVOS REALES ----------------
    function generateTargets(spawn) {
        const list = [];
        let idx = 1;

        // 1. Torres Oscuras alrededor del punto de despegue inmediato para acción instantánea (<400m)
        const nearAngles = [0, 72, 144, 216, 288];
        nearAngles.forEach((deg, k) => {
            const rad = ((spawn.bearing + deg) * Math.PI) / 180;
            const dist = 260 + k * 55;
            list.push({
                id: 'tower-near-' + (idx++),
                kind: 'tower',
                name: 'Torre Invasora #' + (k + 1),
                barrio: spawn.label,
                lat: spawn.lat + (Math.cos(rad) * dist) / METERS_PER_DEG_LAT,
                lon: spawn.lon + (Math.sin(rad) * dist) / METERS_PER_DEG_LON,
                hp: 1,
                maxHp: 1,
                radiusM: 68,
                pulseOffset: Math.random() * Math.PI * 2,
                respawnAt: 0
            });
        });

        // 2. Torres estratégicas por toda Corrientes
        BARRIO_TOWER_SEEDS.forEach((seed, k) => {
            list.push({
                id: 'tower-seed-' + k,
                kind: 'tower',
                name: seed.name,
                barrio: 'Corrientes',
                lat: seed.lat,
                lon: seed.lon,
                hp: k % 4 === 0 ? 2 : 1,
                maxHp: k % 4 === 0 ? 2 : 1,
                radiusM: 72,
                pulseOffset: Math.random() * Math.PI * 2,
                respawnAt: 0
            });
        });

        // 3. Castillos Aliados reales (desde castillos-clientes-data.js) en modo Híbrido
        if (state.mode === 'hybrid') {
            const rawCastillos = Array.isArray(window.CASTILLOS_CLIENTES_CORRIENTES)
                ? window.CASTILLOS_CLIENTES_CORRIENTES
                : [];
            // Tomar muestra bien distribuida (hasta 45 castillos activos para HUD ultralimpio)
            const step = Math.max(1, Math.floor(rawCastillos.length / 45));
            for (let i = 0; i < rawCastillos.length && list.length < 72; i += step) {
                const c = rawCastillos[i];
                if (!c || typeof c.lat !== 'number' || typeof c.lon !== 'number') continue;
                list.push({
                    id: 'castle-' + (c.id || i),
                    kind: 'castle',
                    name: c.nombre || c.soberano || 'Castillo Aliado',
                    barrio: c.barrio || 'Corrientes',
                    lat: c.lat,
                    lon: c.lon,
                    hp: 1,
                    maxHp: 1,
                    radiusM: 72,
                    pulseOffset: Math.random() * Math.PI * 2,
                    respawnAt: 0
                });
            }
        }

        state.targets = list;
    }

    // ---------------- SENSORES DE GRAVEDAD / INCLINACIÓN ----------------
    function handleOrientation(e) {
        if (e.beta === null || e.gamma === null) return;
        state.hasOrientationData = true;
        state.rawBeta = e.beta;
        state.rawGamma = e.gamma;
        if (state.needCalibrateZero) {
            state.zeroBeta = e.beta;
            state.zeroGamma = e.gamma;
            state.needCalibrateZero = false;
            showToast('🎯 Punto cero calibrado');
        }
    }

    function handleMotion(e) {
        if (state.hasOrientationData) return; // Preferir giroscopio si existe
        const acc = e.accelerationIncludingGravity;
        if (!acc || acc.x === null || acc.y === null) return;
        state.accelX = acc.x;
        state.accelY = acc.y;
        if (state.sensorsEnabled && state.sensorType !== 'ACELERÓMETRO') {
            state.sensorType = 'ACELERÓMETRO';
            el.hudSensor.textContent = 'ACELERÓMETRO';
        }
    }

    async function enableMotionSensors() {
        try {
            if (typeof DeviceOrientationEvent !== 'undefined' &&
                typeof DeviceOrientationEvent.requestPermission === 'function') {
                const res = await DeviceOrientationEvent.requestPermission();
                if (res !== 'granted') {
                    showToast('⚠️ Permiso denegado — usando Joystick');
                    return false;
                }
            }
            if (typeof DeviceMotionEvent !== 'undefined' &&
                typeof DeviceMotionEvent.requestPermission === 'function') {
                await DeviceMotionEvent.requestPermission().catch(() => {});
            }

            window.addEventListener('deviceorientation', handleOrientation, true);
            window.addEventListener('devicemotion', handleMotion, true);
            state.sensorsEnabled = true;
            state.needCalibrateZero = true;
            state.sensorType = 'GIROSCOPIO ACTIVO';
            el.hudSensor.textContent = 'GIROSCÓPIO + TOUCH';
            el.stickLabel.textContent = 'TILT + TOUCH';

            // Verificar tras 1.2s si el dispositivo realmente emite datos
            setTimeout(() => {
                if (!state.hasOrientationData && state.accelX === 0 && state.accelY === 0) {
                    state.sensorType = 'JOYSTICK / TECLAS';
                    el.hudSensor.textContent = 'SOLO TOUCH / PC';
                    el.stickLabel.textContent = 'JOYSTICK VUELO';
                }
            }, 1200);
            return true;
        } catch (err) {
            state.sensorsEnabled = false;
            el.hudSensor.textContent = 'TOUCH / TECLAS';
            return false;
        }
    }

    function recalibrateSensors() {
        state.needCalibrateZero = true;
        if (state.hasOrientationData) {
            state.zeroBeta = state.rawBeta;
            state.zeroGamma = state.rawGamma;
            state.needCalibrateZero = false;
            showToast('🎯 Sensores recalibrados a tu postura');
        } else {
            showToast('🕹️ Joystick centrado (sin giroscopio)');
        }
    }

    // ---------------- CONTROLES TOUCH JOYSTICK & TECLADO ----------------
    function setupControls() {
        // Joystick táctil izquierdo
        const zone = el.stickZone;
        const knob = el.stickKnob;
        const maxDist = 40;
        let activePointerId = null;

        function updateStick(clientX, clientY) {
            const rect = zone.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            let dx = clientX - cx;
            let dy = clientY - cy;
            const dist = Math.hypot(dx, dy);
            if (dist > maxDist) {
                dx = (dx / dist) * maxDist;
                dy = (dy / dist) * maxDist;
            }
            knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
            state.stickX = dx / maxDist;
            state.stickY = dy / maxDist; // negativo = arriba = acelerar
        }

        function resetStick() {
            activePointerId = null;
            state.stickActive = false;
            state.stickX = 0;
            state.stickY = 0;
            knob.style.transform = 'translate(-50%, -50%)';
        }

        zone.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            activePointerId = e.pointerId;
            state.stickActive = true;
            zone.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
        });
        zone.addEventListener('pointermove', (e) => {
            if (!state.stickActive || e.pointerId !== activePointerId) return;
            updateStick(e.clientX, e.clientY);
        });
        zone.addEventListener('pointerup', (e) => {
            if (e.pointerId === activePointerId) resetStick();
        });
        zone.addEventListener('pointercancel', resetStick);

        // Botones de acción
        el.btnBomb.addEventListener('click', () => fireProjectile('bomb'));
        el.btnDrop.addEventListener('click', () => fireProjectile('burger'));

        document.getElementById('btnZoomIn').addEventListener('click', () => {
            state.zoom = Math.min(17.35, state.zoom + 0.35);
        });
        document.getElementById('btnZoomOut').addEventListener('click', () => {
            state.zoom = Math.max(15.25, state.zoom - 0.35);
        });
        document.getElementById('btnRecalibrate').addEventListener('click', recalibrateSensors);
        el.btnSound.addEventListener('click', () => {
            state.soundOn = !state.soundOn;
            el.btnSound.textContent = state.soundOn ? '🔊' : '🔇';
        });

        // Teclado PC
        window.addEventListener('keydown', (e) => {
            if (!state.running) return;
            const k = e.key.toLowerCase();
            if (k === 'arrowup' || k === 'w') state.keys.up = true;
            if (k === 'arrowdown' || k === 's') state.keys.down = true;
            if (k === 'arrowleft' || k === 'a') state.keys.left = true;
            if (k === 'arrowright' || k === 'd') state.keys.right = true;
            if (k === ' ' || k === 'b') { e.preventDefault(); fireProjectile('bomb'); }
            if (k === 'e' || k === 'enter') {
                e.preventDefault();
                fireProjectile(state.mode === 'hybrid' ? 'burger' : 'bomb');
            }
        });
        window.addEventListener('keyup', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'arrowup' || k === 'w') state.keys.up = false;
            if (k === 'arrowdown' || k === 's') state.keys.down = false;
            if (k === 'arrowleft' || k === 'a') state.keys.left = false;
            if (k === 'arrowright' || k === 'd') state.keys.right = false;
        });
    }

    // ---------------- LÓGICA DE DISPARO / IMPACTO ----------------
    function getReticleScreenPos() {
        return { x: state.width * 0.5, y: state.height * 0.46 };
    }

    function getDroneScreenPos() {
        return { x: state.width * 0.5, y: state.height * 0.72 };
    }

    function getAimGeoCoords() {
        const ret = getReticleScreenPos();
        if (state.map && !state.mapFailed) {
            try {
                const ll = state.map.unproject([ret.x, ret.y]);
                return { lat: ll.lat, lon: ll.lng };
            } catch (_) {}
        }
        // Fallback geométrico si no hay WebGL
        const rad = (state.bearing * Math.PI) / 180;
        const ahead = 55;
        return {
            lat: state.lat + (Math.cos(rad) * ahead) / METERS_PER_DEG_LAT,
            lon: state.lon + (Math.sin(rad) * ahead) / METERS_PER_DEG_LON
        };
    }

    function distMeters(lat1, lon1, lat2, lon2) {
        const dLat = (lat2 - lat1) * METERS_PER_DEG_LAT;
        const dLon = (lon2 - lon1) * METERS_PER_DEG_LON;
        return Math.hypot(dLat, dLon);
    }

    function fireProjectile(kind) {
        if (!state.running) return;
        if (kind === 'burger' && state.mode !== 'hybrid') return;

        const dronePt = getDroneScreenPos();
        const aimPt = getReticleScreenPos();
        const aimGeo = getAimGeoCoords();

        playWhistle();
        if (navigator.vibrate) navigator.vibrate(20);

        state.projectiles.push({
            kind,
            startX: dronePt.x,
            startY: dronePt.y,
            targetX: aimPt.x,
            targetY: aimPt.y,
            targetLat: aimGeo.lat,
            targetLon: aimGeo.lon,
            progress: 0,
            duration: kind === 'burger' ? 0.52 : 0.38
        });
    }

    function resolveImpact(proj) {
        const now = performance.now();
        let hitAny = false;
        const splashRadiusM = proj.kind === 'bomb' ? 78 : 85;

        for (const t of state.targets) {
            if (t.respawnAt > now) continue;
            const d = distMeters(proj.targetLat, proj.targetLon, t.lat, t.lon);
            if (d <= Math.max(t.radiusM, splashRadiusM)) {
                if (proj.kind === 'bomb' && t.kind === 'tower') {
                    t.hp -= 1;
                    hitAny = true;
                    if (t.hp <= 0) {
                        t.respawnAt = now + 22000;
                        t.hp = t.maxHp;
                        state.towersDestroyed += 1;
                        bumpScore(150, `💥 ¡${t.name} DESTRUIDA!`);
                    } else {
                        bumpScore(60, `⚡ ¡Impacto en ${t.name}! (1 toque más)`);
                    }
                    break;
                } else if (proj.kind === 'burger' && t.kind === 'castle') {
                    t.respawnAt = now + 18000;
                    hitAny = true;
                    state.burgersDelivered += 1;
                    bumpScore(200, `🍔 ¡Combo entregado en ${t.barrio}!`);
                    break;
                }
            }
        }

        if (!hitAny && proj.kind === 'bomb') {
            // Verificar si bombardeó un castillo aliado por accidente (aviso sin penalización dura)
            for (const t of state.targets) {
                if (t.respawnAt > now || t.kind !== 'castle') continue;
                if (distMeters(proj.targetLat, proj.targetLon, t.lat, t.lon) <= 60) {
                    showToast('🏰 ¡Cuidado! Ese es un Castillo Aliado — tirale 🍔 DROP');
                    break;
                }
            }
        }

        playExplosion(proj.kind === 'burger');
        if (navigator.vibrate) navigator.vibrate(hitAny ? [45, 30, 70] : 25);

        state.explosions.push({
            lat: proj.targetLat,
            lon: proj.targetLon,
            kind: proj.kind,
            hit: hitAny,
            age: 0,
            maxAge: 0.72
        });

        // Partículas en pantalla en el punto de impacto
        let sx = state.width * 0.5;
        let sy = state.height * 0.46;
        if (state.map && !state.mapFailed) {
            const p = state.map.project([proj.targetLon, proj.targetLat]);
            sx = p.x; sy = p.y;
        }
        const count = hitAny ? 26 : 12;
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
            const spd = (hitAny ? 120 : 65) + Math.random() * 140;
            state.particles.push({
                x: sx, y: sy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 35,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.35,
                size: 2.5 + Math.random() * 3.5,
                color: proj.kind === 'burger'
                    ? (i % 2 === 0 ? '#fbbf24' : '#4ade80')
                    : (i % 2 === 0 ? '#f97316' : '#fef08a')
            });
        }
    }

    function bumpScore(basePts, toastMsg) {
        const now = performance.now();
        if (now - state.lastHitTime < 12000) {
            state.combo = Math.min(8, state.combo + 1);
        } else {
            state.combo = 1;
        }
        state.lastHitTime = now;
        const pts = basePts * state.combo;
        state.score += pts;

        if (state.score > state.bestScore) {
            state.bestScore = state.score;
            localStorage.setItem('theking_dron_best', String(state.bestScore));
        }

        el.scoreVal.textContent = state.score.toLocaleString('es-AR');
        el.comboVal.textContent = `TORRES: ${state.towersDestroyed} · DROP: ${state.burgersDelivered}${state.combo > 1 ? ` (x${state.combo})` : ''}`;
        showToast(`${toastMsg} +${pts}`);
    }

    let toastTimer = null;
    function showToast(msg) {
        el.missionToast.textContent = msg;
        el.missionToast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.missionToast.classList.remove('show'), 2200);
    }

    // ---------------- BUCLE DE FÍSICA Y RENDER 60 FPS ----------------
    function updatePhysics(dt) {
        // 1. Combinar entradas: Sensores + Joystick + Teclado
        let inputRoll = 0;   // -1 izq, +1 der
        let inputPitch = 0;  // -1 acelerar adelante, +1 frenar/reversa

        if (state.sensorsEnabled && state.hasOrientationData) {
            const dGamma = clamp(state.rawGamma - state.zeroGamma, -42, 42);
            const dBeta  = clamp(state.rawBeta  - state.zeroBeta,  -40, 40);
            const dzRoll  = Math.abs(dGamma) < 2.8 ? 0 : (dGamma - Math.sign(dGamma) * 2.8) / 34;
            const dzPitch = Math.abs(dBeta)  < 3.0 ? 0 : (dBeta  - Math.sign(dBeta)  * 3.0) / 32;
            // Inclinar hacia adelante hace beta menor en muchos equipos o mayor según ángulo;
            // En mano natural inclinada (~35°): bajar la punta reduce beta -> negativo = adelante
            inputRoll += clamp(dzRoll, -1, 1);
            inputPitch += clamp(dzPitch, -1, 1);
        } else if (state.sensorsEnabled && state.sensorType === 'ACELERÓMETRO') {
            const gx = clamp(-state.accelX / 6.5, -1, 1);
            inputRoll += Math.abs(gx) < 0.12 ? 0 : gx;
        }

        if (state.stickActive) {
            inputRoll += state.stickX;
            inputPitch += state.stickY;
        }
        if (state.keys.left) inputRoll -= 1;
        if (state.keys.right) inputRoll += 1;
        if (state.keys.up) inputPitch -= 1;
        if (state.keys.down) inputPitch += 1;

        inputRoll = clamp(inputRoll, -1, 1);
        inputPitch = clamp(inputPitch, -1, 1);

        state.smoothRoll += (inputRoll - state.smoothRoll) * Math.min(1, dt * 10);
        state.smoothPitch += (inputPitch - state.smoothPitch) * Math.min(1, dt * 10);

        // 2. Actualizar rumbo, velocidad y posición GPS
        const turnSpeed = 95; // grados por segundo al máximo giro
        state.bearing = (state.bearing + state.smoothRoll * turnSpeed * dt + 360) % 360;
        state.rollAngle = state.smoothRoll;
        state.pitchAngle = state.smoothPitch;

        // Velocidad base de planeo 34 m/s (~122 km/h en escala juego), acelerable hasta 85 m/s o frenable a 6 m/s
        const targetSpeed = clamp(34 - state.smoothPitch * 48, 6, 85);
        state.speedMs += (targetSpeed - state.speedMs) * Math.min(1, dt * 6);

        const rad = (state.bearing * Math.PI) / 180;
        state.lat += (Math.cos(rad) * state.speedMs * dt) / METERS_PER_DEG_LAT;
        state.lon += (Math.sin(rad) * state.speedMs * dt) / METERS_PER_DEG_LON;

        // Rebote suave si sale del Gran Corrientes
        if (state.lat < BOUNDS.minLat) { state.lat = BOUNDS.minLat; state.bearing = 0; showToast('↩️ Límite Sur del Reino'); }
        if (state.lat > BOUNDS.maxLat) { state.lat = BOUNDS.maxLat; state.bearing = 180; showToast('↩️ Límite Norte (Río Paraná)'); }
        if (state.lon < BOUNDS.minLon) { state.lon = BOUNDS.minLon; state.bearing = 90; showToast('↩️ Límite Costanera Oeste'); }
        if (state.lon > BOUNDS.maxLon) { state.lon = BOUNDS.maxLon; state.bearing = 270; showToast('↩️ Límite Este'); }

        state.altitudeM = Math.round(140 + (16.35 - state.zoom) * 110);
        state.rotorPhase += dt * (24 + state.speedMs * 0.25);

        // Sincronizar cámara MapLibre GL JS (sin easing = 60 FPS instantáneo)
        if (state.map && !state.mapFailed) {
            state.map.jumpTo({
                center: [state.lon, state.lat],
                bearing: state.bearing,
                pitch: 64,
                zoom: state.zoom
            });
        }

        // 3. Actualizar proyectiles cayendo
        for (let i = state.projectiles.length - 1; i >= 0; i--) {
            const p = state.projectiles[i];
            p.progress += dt / p.duration;
            if (p.progress >= 1) {
                resolveImpact(p);
                state.projectiles.splice(i, 1);
            }
        }

        // 4. Explosiones y partículas
        for (let i = state.explosions.length - 1; i >= 0; i--) {
            state.explosions[i].age += dt;
            if (state.explosions[i].age >= state.explosions[i].maxAge) {
                state.explosions.splice(i, 1);
            }
        }
        for (let i = state.particles.length - 1; i >= 0; i--) {
            const pt = state.particles[i];
            pt.life += dt;
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vy += 180 * dt;
            if (pt.life >= pt.maxLife) state.particles.splice(i, 1);
        }

        // 5. Detección de objetivo en mira
        const now = performance.now();
        const aimGeo = getAimGeoCoords();
        let bestLock = null;
        let bestDist = Infinity;
        for (const t of state.targets) {
            if (t.respawnAt > now) continue;
            const d = distMeters(aimGeo.lat, aimGeo.lon, t.lat, t.lon);
            if (d <= t.radiusM && d < bestDist) {
                bestDist = d;
                bestLock = t;
            }
        }
        state.lockedTarget = bestLock;
        el.btnBomb.classList.toggle('locked', !!(bestLock && bestLock.kind === 'tower'));

        // Actualizar texto de telemetría
        el.hudHdg.textContent = String(Math.round(state.bearing)).padStart(3, '0') + '°';
        el.hudSpd.textContent = String(Math.round(state.speedMs * 2.2));
        el.hudAlt.textContent = String(state.altitudeM);
        if (bestLock) {
            el.hudZone.textContent = `${bestLock.kind === 'tower' ? '🎯 FIJADA' : '🍔 ALIADO'}: ${bestLock.name}`;
        } else {
            el.hudZone.textContent = `Torres activas: ${state.targets.filter(t => t.kind === 'tower' && t.respawnAt <= now).length}`;
        }
    }

    function projectTarget(lat, lon) {
        if (state.map && !state.mapFailed) {
            const p = state.map.project([lon, lat]);
            return { x: p.x, y: p.y };
        }
        // Fallback geométrico si WebGL fallara
        const rad = (-state.bearing * Math.PI) / 180;
        const dx = (lon - state.lon) * METERS_PER_DEG_LON;
        const dy = (lat - state.lat) * METERS_PER_DEG_LAT;
        const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
        return {
            x: state.width * 0.5 + rx * 0.85,
            y: state.height * 0.5 - ry * 0.65
        };
    }

    function drawHud() {
        const ctx = state.ctx;
        const w = state.width;
        const h = state.height;
        ctx.clearRect(0, 0, w, h);

        // Fallback táctico si no hubiera MapLibre
        if (state.mapFailed) {
            ctx.fillStyle = '#06101a';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = 'rgba(56,189,248,0.16)';
            ctx.lineWidth = 1;
            const step = 48;
            const ox = ((-state.lon * 40000) % step);
            const oy = ((state.lat * 40000) % step);
            for (let x = ox; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
            for (let y = oy; y < h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        }

        const now = performance.now();
        const dronePt = getDroneScreenPos();
        const aimPt = getReticleScreenPos();

        // 1. Dibujar Torres Oscuras y Castillos Aliados proyectados sobre el mapa 3D
        let nearestRadar = [];
        for (const t of state.targets) {
            if (t.respawnAt > now) continue;
            const d = distMeters(state.lat, state.lon, t.lat, t.lon);
            if (d < 2200) nearestRadar.push({ t, d });
            if (d > 2600) continue;

            const pt = projectTarget(t.lat, t.lon);
            if (pt.x < -80 || pt.x > w + 80 || pt.y < -80 || pt.y > h + 80) continue;

            const isLocked = state.lockedTarget && state.lockedTarget.id === t.id;
            const pulse = 0.65 + 0.35 * Math.sin(now * 0.005 + t.pulseOffset);

            if (t.kind === 'tower') {
                // Anillo de zona de impacto en el suelo
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(pt.x, pt.y, isLocked ? 30 : 22, isLocked ? 14 : 10, 0, 0, Math.PI * 2);
                ctx.strokeStyle = isLocked ? '#22c55e' : `rgba(239, 68, 68, ${0.45 + pulse * 0.45})`;
                ctx.lineWidth = isLocked ? 3 : 2;
                ctx.stroke();

                // Torre 3D vertical sobre la coordenada
                const towerH = clamp(38 - d * 0.012, 16, 40);
                const grad = ctx.createLinearGradient(pt.x, pt.y - towerH, pt.x, pt.y);
                grad.addColorStop(0, isLocked ? '#4ade80' : '#f43f5e');
                grad.addColorStop(1, '#3b0764');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(pt.x - 8, pt.y);
                ctx.lineTo(pt.x - 4, pt.y - towerH);
                ctx.lineTo(pt.x + 4, pt.y - towerH);
                ctx.lineTo(pt.x + 8, pt.y);
                ctx.closePath();
                ctx.fill();

                // Baliza luminosa arriba
                ctx.beginPath();
                ctx.arc(pt.x, pt.y - towerH, isLocked ? 6 : 4 * pulse + 1.5, 0, Math.PI * 2);
                ctx.fillStyle = isLocked ? '#bbf7d0' : '#fda4af';
                ctx.fill();

                if (d < 850 || isLocked) {
                    ctx.font = 'bold 11px system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = isLocked ? '#4ade80' : '#fecaca';
                    ctx.fillText(t.name + (t.hp > 1 ? ' 🛡️' : ''), pt.x, pt.y - towerH - 10);
                }
                ctx.restore();
            } else {
                // Castillo Aliado The King
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(pt.x, pt.y, isLocked ? 28 : 19, isLocked ? 13 : 9, 0, 0, Math.PI * 2);
                ctx.strokeStyle = isLocked ? '#fde047' : `rgba(255, 183, 3, ${0.38 + pulse * 0.35})`;
                ctx.lineWidth = isLocked ? 2.8 : 1.5;
                ctx.stroke();

                ctx.font = isLocked ? '24px serif' : '18px serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                ctx.fillText('🏰', pt.x, pt.y + 2);
                if (d < 450 || isLocked) {
                    ctx.font = 'bold 10px system-ui, sans-serif';
                    ctx.fillStyle = '#fde047';
                    ctx.fillText(t.barrio, pt.x, pt.y - 22);
                }
                ctx.restore();
            }
        }

        // 2. Explosiones y ondas expansivas en suelo
        for (const ex of state.explosions) {
            const p = projectTarget(ex.lat, ex.lon);
            const k = ex.age / ex.maxAge;
            const r = 16 + k * (ex.hit ? 78 : 42);
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, r, r * 0.52, 0, 0, Math.PI * 2);
            ctx.strokeStyle = ex.kind === 'burger'
                ? `rgba(251, 191, 36, ${1 - k})`
                : `rgba(249, 115, 22, ${1 - k})`;
            ctx.lineWidth = 4 * (1 - k) + 1;
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(p.x, p.y, r * 0.48, r * 0.25, 0, 0, Math.PI * 2);
            ctx.fillStyle = ex.kind === 'burger'
                ? `rgba(74, 222, 128, ${(1 - k) * 0.45})`
                : `rgba(254, 240, 138, ${(1 - k) * 0.55})`;
            ctx.fill();
            ctx.restore();
        }

        // 3. Línea láser sutil desde Dron hasta retícula de impacto
        ctx.save();
        const lockColor = state.lockedTarget
            ? (state.lockedTarget.kind === 'tower' ? '#22c55e' : '#fbbf24')
            : 'rgba(56, 189, 248, 0.55)';
        ctx.beginPath();
        ctx.setLineDash([5, 6]);
        ctx.moveTo(dronePt.x, dronePt.y - 4);
        ctx.lineTo(aimPt.x, aimPt.y);
        ctx.strokeStyle = lockColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);

        // Retícula de puntería en el suelo (perspectiva elíptica)
        const reticleR = state.lockedTarget ? 30 : 24;
        ctx.beginPath();
        ctx.ellipse(aimPt.x, aimPt.y, reticleR, reticleR * 0.52, 0, 0, Math.PI * 2);
        ctx.strokeStyle = lockColor;
        ctx.lineWidth = state.lockedTarget ? 3 : 2;
        ctx.stroke();

        // Cruz central de mira
        ctx.beginPath();
        ctx.moveTo(aimPt.x - 10, aimPt.y); ctx.lineTo(aimPt.x + 10, aimPt.y);
        ctx.moveTo(aimPt.x, aimPt.y - 6); ctx.lineTo(aimPt.x, aimPt.y + 6);
        ctx.stroke();

        if (state.lockedTarget) {
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = lockColor;
            ctx.fillText(
                state.lockedTarget.kind === 'tower' ? '▼ ¡BOMBA AHORA! ▼' : '▼ ¡DROP BURGER! ▼',
                aimPt.x,
                aimPt.y - 22
            );
        }
        ctx.restore();

        // 4. Proyectiles en vuelo (Bomba o Burger en paracaídas)
        for (const p of state.projectiles) {
            const t = p.progress;
            const ease = t * t; // gravedad acelerada para bomba, más suave para paracaídas
            const factor = p.kind === 'burger' ? t : ease;
            const curX = p.startX + (p.targetX - p.startX) * factor;
            const curY = p.startY + (p.targetY - p.startY) * factor;
            const scale = 1.3 - 0.65 * factor;

            ctx.save();
            ctx.translate(curX, curY);
            ctx.scale(scale, scale);
            ctx.font = '26px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (p.kind === 'burger') {
                // Paracaídas simple sobre la burger
                ctx.beginPath();
                ctx.arc(0, -14, 13, Math.PI, 0);
                ctx.fillStyle = 'rgba(255, 183, 3, 0.85)';
                ctx.fill();
                ctx.fillText('🍔', 0, 4);
            } else {
                ctx.fillText('💣', 0, 0);
            }
            ctx.restore();
        }

        // 5. Partículas
        for (const pt of state.particles) {
            const alpha = 1 - pt.life / pt.maxLife;
            ctx.globalAlpha = Math.max(0, alpha);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 6. Sombra del Dron proyectada en el suelo + Dron 3D animado
        drawDroneSprite(ctx, dronePt.x, dronePt.y);

        // 7. Mini-Brújula / Horizonte artificial superior
        drawCompassAndHorizon(ctx, w, nearestRadar);
    }

    function drawDroneSprite(ctx, x, y) {
        // Sombra proyectada un poco abajo y desplazada
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x + 10, y + 36, 26, 11, state.rollAngle * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.fill();
        ctx.restore();

        // Cuerpo del Quadricóptero The King con alabeo (roll)
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(state.rollAngle * 0.36);
        const squeezeY = 1 - Math.abs(state.pitchAngle) * 0.12;
        ctx.scale(1, squeezeY);

        // Brazos en X
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-26, -18); ctx.lineTo(26, 18);
        ctx.moveTo(26, -18); ctx.lineTo(-26, 18);
        ctx.stroke();

        // 4 Hélices girando + LEDs
        const rotors = [
            { rx: -27, ry: -19, led: '#ef4444' },
            { rx: 27,  ry: -19, led: '#ef4444' },
            { rx: -27, ry: 19,  led: '#22c55e' },
            { rx: 27,  ry: 19,  led: '#22c55e' }
        ];
        rotors.forEach((r, idx) => {
            // Disco de hélice difuminado
            ctx.beginPath();
            ctx.arc(r.rx, r.ry, 14, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Aspa giratoria
            const a = state.rotorPhase + idx * 1.1;
            ctx.beginPath();
            ctx.moveTo(r.rx + Math.cos(a) * 13, r.ry + Math.sin(a) * 13);
            ctx.lineTo(r.rx - Math.cos(a) * 13, r.ry - Math.sin(a) * 13);
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Luz LED en motor
            ctx.beginPath();
            ctx.arc(r.rx, r.ry, 3, 0, Math.PI * 2);
            ctx.fillStyle = r.led;
            ctx.fill();
        });

        // Fuselaje central The King dorado/negro
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#ffb703';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-12, -16, 24, 32, 8);
        ctx.fill();
        ctx.stroke();

        // Emblema corona en el lomo del dron
        ctx.font = '14px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', 0, 1);

        ctx.restore();
    }

    function drawCompassAndHorizon(ctx, w, nearestRadar) {
        // Indicador horizontal de inclinación (Horizonte artificial suave detrás de la retícula)
        const cx = w * 0.5;
        const cy = state.height * 0.46;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-state.rollAngle * 0.35);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-90, state.pitchAngle * 18); ctx.lineTo(-42, state.pitchAngle * 18);
        ctx.moveTo(42, state.pitchAngle * 18); ctx.lineTo(90, state.pitchAngle * 18);
        ctx.stroke();
        ctx.restore();

        // Mini-Radar circular arriba a la derecha (debajo del score) para orientarse hacia torres cercanas
        const rx = w - 46;
        const ry = 104;
        const rr = 30;
        ctx.save();
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Cono de visión del dron hacia arriba en el radar
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.arc(rx, ry, rr, -Math.PI * 0.68, -Math.PI * 0.32);
        ctx.closePath();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fill();

        const bRad = (-state.bearing * Math.PI) / 180;
        for (const item of nearestRadar) {
            const dx = (item.t.lon - state.lon) * METERS_PER_DEG_LON;
            const dy = (item.t.lat - state.lat) * METERS_PER_DEG_LAT;
            const px = dx * Math.cos(bRad) - dy * Math.sin(bRad);
            const py = dx * Math.sin(bRad) + dy * Math.cos(bRad);
            const scale = rr / 1800;
            const bx = rx + px * scale;
            const by = ry - py * scale;
            if (Math.hypot(bx - rx, by - ry) <= rr - 3) {
                ctx.beginPath();
                ctx.arc(bx, by, item.t.kind === 'tower' ? 2.8 : 2, 0, Math.PI * 2);
                ctx.fillStyle = item.t.kind === 'tower' ? '#f43f5e' : '#fbbf24';
                ctx.fill();
            }
        }
        ctx.restore();
    }

    function gameLoop(now) {
        if (!state.running) return;
        const dt = Math.min(0.05, (now - state.lastFrameTime) / 1000 || 0.016);
        state.lastFrameTime = now;

        updatePhysics(dt);
        drawHud();
        requestAnimationFrame(gameLoop);
    }

    // ---------------- ARRANQUE Y RESIZE ----------------
    function resizeCanvas() {
        state.width = window.innerWidth;
        state.height = window.innerHeight;
        state.dpr = Math.min(window.devicePixelRatio || 1, 2);
        el.canvas.width = Math.floor(state.width * state.dpr);
        el.canvas.height = Math.floor(state.height * state.dpr);
        el.canvas.style.width = state.width + 'px';
        el.canvas.style.height = state.height + 'px';
        state.ctx = el.canvas.getContext('2d');
        state.ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
        if (state.map && !state.mapFailed) state.map.resize();
    }

    async function launchGame(useSensors) {
        ensureAudio();
        const spawn = SPAWN_ZONES[state.spawnKey] || SPAWN_ZONES.matriz;
        state.lat = spawn.lat;
        state.lon = spawn.lon;
        state.bearing = spawn.bearing;

        if (!state.map && !state.mapFailed) {
            initMap(spawn);
        } else if (state.map && !state.mapFailed) {
            state.map.jumpTo({ center: [spawn.lon, spawn.lat], bearing: spawn.bearing, pitch: 64, zoom: state.zoom });
        }

        if (useSensors) {
            await enableMotionSensors();
        } else {
            state.sensorsEnabled = false;
            el.hudSensor.textContent = 'JOYSTICK / TECLAS';
            el.stickLabel.textContent = 'JOYSTICK VUELO';
        }

        el.btnDrop.style.display = state.mode === 'hybrid' ? 'flex' : 'none';
        generateTargets(spawn);

        el.startOverlay.style.display = 'none';
        el.topHud.style.display = 'flex';
        el.telemetryBar.style.display = 'block';
        el.bottomControls.style.display = 'flex';
        el.scoreVal.textContent = '0';
        el.comboVal.textContent = state.bestScore > 0 ? `RÉCORD: ${state.bestScore.toLocaleString('es-AR')}` : 'TORRES: 0 · DROP: 0';

        state.running = true;
        state.lastFrameTime = performance.now();
        showToast(state.mode === 'hybrid' ? '🛸 ¡A volar! 💣 Torres | 🍔 Castillos' : '🛸 ¡Operación Bombardero iniciada!');
        requestAnimationFrame(gameLoop);
    }

    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function boot() {
        initDomRefs();
        resizeCanvas();
        setupControls();

        // Selectores de modo y zona en pantalla inicial
        document.querySelectorAll('#modePicker .spawn-chip').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#modePicker .spawn-chip').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.mode = btn.dataset.mode || 'hybrid';
            });
        });

        document.querySelectorAll('#spawnPicker .spawn-chip').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#spawnPicker .spawn-chip').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.spawnKey = btn.dataset.zone || 'matriz';
            });
        });

        document.getElementById('btnStartSensors').addEventListener('click', () => launchGame(true));
        document.getElementById('btnStartTouch').addEventListener('click', () => launchGame(false));
        window.addEventListener('resize', resizeCanvas);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})(window, document);
