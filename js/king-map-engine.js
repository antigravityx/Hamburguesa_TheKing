/**
 * 👑 THE KING BURGER — MOTOR GLOBAL DE MAPAS, CASTILLOS Y GPS VELOZ
 * js/king-map-engine.js
 *
 * - Ilustración de castillos cacheada en SVG Data-URI (GPU-acelerado, cero lag)
 * - Viewport culling inteligente (nunca congela móviles ni PCs con 559+ pines)
 * - Mundo The King unificado (tiles oscuros cyber-medievales en toda la web)
 * - GPS en 2 etapas + geocoder local instantáneo de Corrientes Capital
 *
 * Trinidad R1CH0N · VERIX · ARKH
 */
(function (window, document) {
    'use strict';

    const MATRIZ_COORDS = { lat: -27.4611, lon: -58.7817, label: 'Gran Fortaleza Matriz The King (Av. Río Chico 5410)' };

    const BARRIOS_COORDS = [
        { keys: ['molina punta', 'tomas mazzanti'], lat: -27.4360, lon: -58.7950, barrio: 'Molina Punta' },
        { keys: ['laguna seca', 'medrano'], lat: -27.4855, lon: -58.8055, barrio: 'Laguna Seca' },
        { keys: ['1000 viv', 'mil viv', '1000 viviendas'], lat: -27.4910, lon: -58.8245, barrio: '1000 Viviendas' },
        { keys: ['camba cua', 'cambá cuá', 'parque camba'], lat: -27.4715, lon: -58.8400, barrio: 'Cambá Cuá' },
        { keys: ['centro', '25 de mayo', 'junin', 'peatonal'], lat: -27.4680, lon: -58.8340, barrio: 'Centro' },
        { keys: ['costanera', 'arazaty', 'puente belgrano'], lat: -27.4690, lon: -58.8465, barrio: 'Costanera' },
        { keys: ['san jeronimo', 'san jerónimo', 'eucaliptal'], lat: -27.4660, lon: -58.7990, barrio: 'San Jerónimo' },
        { keys: ['san marcelo'], lat: -27.4790, lon: -58.7910, barrio: 'San Marcelo' },
        { keys: ['17 de agosto', 'rotonda'], lat: -27.4940, lon: -58.8010, barrio: '17 de Agosto' },
        { keys: ['popular'], lat: -27.4580, lon: -58.8050, barrio: 'Barrio Popular' },
        { keys: ['aldana', 'unne', 'campus'], lat: -27.4550, lon: -58.8250, barrio: 'Aldana' },
        { keys: ['ponce'], lat: -27.5010, lon: -58.7650, barrio: 'Barrio Ponce' },
        { keys: ['pirayui', 'pirayuí'], lat: -27.5110, lon: -58.7890, barrio: 'Pirayuí' },
        { keys: ['ferre', 'ferré'], lat: -27.4640, lon: -58.8220, barrio: 'Ferré' },
        { keys: ['bañado norte', 'banado norte'], lat: -27.4510, lon: -58.8150, barrio: 'Bañado Norte' },
        { keys: ['yapeyu', 'yapeyú'], lat: -27.4600, lon: -58.8170, barrio: 'Yapeyú' },
        { keys: ['libertad'], lat: -27.4750, lon: -58.8310, barrio: 'Libertad' },
        { keys: ['lomas del mirador', 'lomas'], lat: -27.4580, lon: -58.7780, barrio: 'Lomas del Mirador' },
        { keys: ['industrial'], lat: -27.4560, lon: -58.7890, barrio: 'Industrial' },
        { keys: ['santa rita'], lat: -27.4680, lon: -58.7840, barrio: 'Santa Rita' },
        { keys: ['santa teresita'], lat: -27.4820, lon: -58.8160, barrio: 'Santa Teresita' },
        { keys: ['beron de astrada', 'berón de astrada'], lat: -27.4780, lon: -58.8250, barrio: 'Berón de Astrada' },
        { keys: ['rio chico', 'río chico'], lat: -27.4611, lon: -58.7817, barrio: 'Río Chico / Matriz' }
    ];

    // 1. ESTILOS GLOBALES UNIFICADOS PARA EL MUNDO THE KING
    function ensureGlobalMapStyles() {
        if (document.getElementById('king-global-map-styles')) return;
        const style = document.createElement('style');
        style.id = 'king-global-map-styles';
        style.textContent = `
            .theking-world-map {
                background: #07050d !important;
            }
            .theking-world-map .leaflet-tile-pane {
                filter: brightness(0.68) invert(1) contrast(3.1) hue-rotate(200deg) saturate(0.38);
            }
            .theking-world-map .leaflet-popup-content-wrapper {
                background: rgba(13, 15, 28, 0.96) !important;
                border: 1px solid rgba(255, 215, 0, 0.45) !important;
                border-radius: 14px !important;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.85) !important;
                color: #fff !important;
            }
            .theking-world-map .leaflet-popup-tip {
                background: rgba(13, 15, 28, 0.96) !important;
            }
            .theking-world-map .leaflet-popup-close-button {
                color: #ffd700 !important;
            }
            .king-castle-label-div {
                background: rgba(10, 12, 22, 0.92);
                border: 1px solid #ffd700;
                color: #ffd700;
                font-family: 'Outfit', sans-serif;
                font-size: 10px;
                font-weight: 800;
                padding: 1px 6px;
                border-radius: 6px;
                white-space: nowrap;
                box-shadow: 0 2px 6px rgba(0,0,0,0.7);
            }
        `;
        document.head.appendChild(style);
    }

    // 2. ICONOS SVG DATA-URI CACHEADO POR NIVEL (cero overhead DOM)
    const ICON_CACHE = {};

    function buildCastleSvgDataUri(nivel, variant) {
        const palettes = {
            1: { ring: '#38bdf8', bg: '#0c162b', wall: '#38bdf8', roof: '#0ea5e9', badge: '#bae6fd' },
            2: { ring: '#34d399', bg: '#0b1e1c', wall: '#6ee7b7', roof: '#10b981', badge: '#a7f3d0' },
            3: { ring: '#f59e0b', bg: '#1e132b', wall: '#c084fc', roof: '#f59e0b', badge: '#fde68a' },
            4: { ring: '#ffd700', bg: '#261708', wall: '#fbbf24', roof: '#ef4444', badge: '#fef08a' },
            matriz: { ring: '#ffd700', bg: '#2b0912', wall: '#ffd700', roof: '#ef233c', badge: '#ffffff' },
            palacio: { ring: '#ffd700', bg: '#1a1230', wall: '#fde047', roof: '#f97316', badge: '#ffffff' }
        };
        const key = variant === 'matriz' ? 'matriz' : variant === 'palacio' ? 'palacio' : (Number(nivel) || 1);
        const p = palettes[key] || palettes[1];

        const crownExtra = (key === 4 || key === 'matriz' || key === 'palacio')
            ? `<path d="M11 9 L13 4 L16 7 L19 4 L21 9 Z" fill="#ffd700" stroke="#000" stroke-width="0.6"/>`
            : '';

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">`
            + `<circle cx="16" cy="16" r="14.5" fill="${p.bg}" stroke="${p.ring}" stroke-width="2"/>`
            + crownExtra
            + `<path d="M8 13 H10 V10 H12 V13 H14.5 V10 H17.5 V13 H20 V10 H22 V13 H24 V24 H8 Z" fill="${p.wall}"/>`
            + `<path d="M13 24 V18.5 C13 17 19 17 19 18.5 V24 Z" fill="${p.bg}"/>`
            + `<rect x="10.5" y="15" width="2" height="2.5" rx="0.5" fill="${p.badge}"/>`
            + `<rect x="19.5" y="15" width="2" height="2.5" rx="0.5" fill="${p.badge}"/>`
            + `<path d="M15.5 7 L16 4.5 L16.5 7 Z" fill="${p.roof}"/>`
            + `</svg>`;

        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }

    function getCastleIcon(nivel = 1, variant = 'cliente') {
        if (typeof L === 'undefined') return null;
        const n = Math.min(4, Math.max(1, Number(nivel) || 1));
        const cacheKey = `${variant}-${n}`;
        if (ICON_CACHE[cacheKey]) return ICON_CACHE[cacheKey];

        const size = variant === 'matriz' ? 40 : variant === 'palacio' ? 38 : variant === 'reino' ? 34 : (n >= 4 ? 28 : n === 3 ? 25 : 22);
        const icon = L.icon({
            iconUrl: buildCastleSvgDataUri(n, variant),
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            popupAnchor: [0, -(size / 2) - 2]
        });
        ICON_CACHE[cacheKey] = icon;
        return icon;
    }

    // 3. CREAR MAPA BASE UNIFICADO DEL MUNDO THE KING
    function createTheKingMap(containerOrId, options = {}) {
        if (typeof L === 'undefined') return null;
        ensureGlobalMapStyles();

        const el = typeof containerOrId === 'string' ? document.getElementById(containerOrId) : containerOrId;
        if (!el) return null;
        el.classList.add('theking-world-map');

        const map = L.map(el, {
            center: options.center || [MATRIZ_COORDS.lat, MATRIZ_COORDS.lon],
            zoom: options.zoom || 13,
            minZoom: options.minZoom || 11,
            maxZoom: options.maxZoom || 19,
            zoomControl: options.zoomControl !== false,
            attributionControl: options.attributionControl === true,
            preferCanvas: true,
            fadeAnimation: false
        });

        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19,
            updateWhenIdle: true,
            keepBuffer: 2,
            attribution: '&copy; The King Burger &copy; Esri & OpenStreetMap'
        }).addTo(map);

        return map;
    }

    // 4. POPUP LAZY PARA CASTILLO
    function buildClienteCastlePopup(c, onPedirClick) {
        const safeDir = String(c.direccion || c.barrio || 'Corrientes').replace(/</g, '&lt;');
        const safeBarrio = String(c.barrio || 'Corrientes').replace(/</g, '&lt;');
        const safeSoberano = String(c.soberano || 'Soberano Real').replace(/</g, '&lt;');
        const safeNombre = String(c.nombre || 'Castillo Real').replace(/</g, '&lt;');
        const pedidosTxt = c.pedidos ? ` · 🍔 <strong>${c.pedidos}</strong> envíos` : '';

        return `
            <div style="font-family:'Outfit',sans-serif; color:#fff; min-width:210px; padding:4px;">
                <div style="display:flex; align-items:center; gap:8px; border-bottom:1px solid rgba(255,215,0,0.3); padding-bottom:6px; margin-bottom:8px;">
                    <span style="font-size:1.5rem;">🏰</span>
                    <div>
                        <strong style="color:#ffd700; font-size:0.92rem; display:block;">${safeNombre}</strong>
                        <span style="font-size:0.74rem; color:#94a3b8;">📍 ${safeDir} (${safeBarrio})</span>
                    </div>
                </div>
                <div style="font-size:0.76rem; color:#e2e8f0; margin-bottom:6px;">
                    👑 <strong>Soberano:</strong> ${safeSoberano}
                </div>
                <div style="background:rgba(255,215,0,0.1); border:1px solid rgba(255,215,0,0.25); border-radius:8px; padding:5px 8px; font-size:0.72rem; display:flex; justify-content:space-between; margin-bottom:8px;">
                    <span>⭐ Nivel <strong>${c.nivel || 1}</strong></span>
                    <span>👑 <strong>${c.coronas || 30}</strong>${pedidosTxt}</span>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" onclick="window.ColiseoRey ? window.ColiseoRey.abrirColiseo() : alert('Entrando al Coliseo...')" style="flex:1; background:linear-gradient(135deg, #ef233c, #b5179e); color:#fff; border:none; border-radius:8px; padding:6px; font-size:0.73rem; font-weight:800; cursor:pointer;">
                        ⚔️ Desafiar
                    </button>
                    <a href="index.html#menu" onclick="if(document.getElementById('modal-reino-mapa')?.classList.contains('active') && window.ReinoCastillos){event.preventDefault();window.ReinoCastillos.pedirDesdeCastillo('${safeBarrio.replace(/'/g, '')}');}" style="flex:1; background:#ffd700; color:#000; text-decoration:none; text-align:center; border-radius:8px; padding:6px; font-size:0.73rem; font-weight:800;">
                        🍔 Pedir
                    </a>
                </div>
            </div>
        `;
    }

    // 5. MONTAR CASTILLOS CON VIEWPORT CULLING (0 LAG)
    function mountCastillosLayer(map, clienteCastillos, reinoCastillos, opts = {}) {
        if (!map || typeof L === 'undefined') return null;

        const baseLayer = L.layerGroup().addTo(map);
        const clientsLayer = L.layerGroup().addTo(map);

        // Bastiones fijos (Matriz + Barrios) siempre visibles
        (reinoCastillos || []).forEach((b) => {
            if (b.tipo === 'cliente') return;
            const icon = getCastleIcon(b.nivel || 3, b.tipo === 'matriz' ? 'matriz' : 'reino');
            const m = L.marker([b.lat, b.lon], {
                icon,
                zIndexOffset: b.tipo === 'matriz' ? 1500 : 1000
            });
            m.bindPopup(() => `
                <div style="text-align:center; padding:6px; font-family:'Outfit',sans-serif; min-width:190px; color:#fff;">
                    <strong style="color:#ffd700; font-size:1rem;">👑 ${b.nombre}</strong><br>
                    <span style="font-size:0.78rem; color:#94a3b8;">📍 ${b.barrio}</span><br>
                    <p style="font-size:0.74rem; color:#cbd5e1; margin:6px 0;">${b.descripcion || ''}</p>
                    <a href="index.html#menu" style="display:inline-block; background:#ffd700; color:#000; padding:6px 14px; border-radius:8px; font-weight:800; font-size:0.75rem; text-decoration:none;">
                        🍔 Pedir en esta Zona
                    </a>
                </div>
            `, { maxWidth: 260 });
            baseLayer.addLayer(m);
        });

        const sortedClients = Array.isArray(clienteCastillos) ? clienteCastillos : [];
        let renderTimer = null;

        function refreshViewportCastles() {
            if (!map) return;
            const bounds = map.getBounds().pad(0.25);
            const zoom = map.getZoom();
            const maxVisible = zoom <= 12 ? 75 : zoom === 13 ? 130 : zoom === 14 ? 220 : 350;

            clientsLayer.clearLayers();
            let count = 0;

            for (let i = 0; i < sortedClients.length; i++) {
                const c = sortedClients[i];
                if (typeof c.lat !== 'number' || typeof c.lon !== 'number') continue;
                if (!bounds.contains([c.lat, c.lon])) continue;

                const marker = L.marker([c.lat, c.lon], {
                    icon: getCastleIcon(c.nivel, 'cliente'),
                    zIndexOffset: (c.nivel || 1) * 20
                });
                marker.bindPopup(() => buildClienteCastlePopup(c), { maxWidth: 270 });
                clientsLayer.addLayer(marker);
                count++;
                if (count >= maxVisible) break;
            }
        }

        function scheduleRefresh() {
            clearTimeout(renderTimer);
            renderTimer = setTimeout(refreshViewportCastles, 90);
        }

        map.on('moveend zoomend', scheduleRefresh);
        refreshViewportCastles();

        return {
            refresh: refreshViewportCastles,
            baseLayer,
            clientsLayer
        };
    }

    // 6. GEOCODER LOCAL INSTANTÁNEO DE CORRIENTES (0ms offline)
    function normalizeText(str) {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function resolveLocalCorrientesAddress(addressText) {
        const norm = normalizeText(addressText);
        if (!norm || norm.length < 3) return null;

        // A. Buscar coincidencia exacta contra los 559 castillos GPS reales
        const castillos = Array.isArray(window.CASTILLOS_CLIENTES_CORRIENTES) ? window.CASTILLOS_CLIENTES_CORRIENTES : [];
        const tokens = norm.split(' ').filter(t => t.length >= 2 && !['de', 'la', 'el', 'av', 'avenida', 'calle', 'barrio', 'sector'].includes(t));
        const numToken = tokens.find(t => /^\d{2,5}$/.test(t));
        const textTokens = tokens.filter(t => !/^\d+$/.test(t) && t.length >= 3);

        if (textTokens.length > 0 && castillos.length > 0) {
            let bestExact = null;
            let bestStreet = null;
            for (let i = 0; i < castillos.length; i++) {
                const c = castillos[i];
                const cDirNorm = normalizeText(c.direccion);
                if (!cDirNorm || cDirNorm.startsWith('sector ')) continue;

                const matchesStreet = textTokens.some(t => cDirNorm.includes(t));
                if (!matchesStreet) continue;

                if (numToken && cDirNorm.includes(numToken)) {
                    bestExact = c;
                    break;
                }
                if (!bestStreet) bestStreet = c;
            }
            const hit = bestExact || (textTokens.some(t => t.length >= 5) ? bestStreet : null);
            if (hit) {
                return {
                    lat: hit.lat,
                    lon: hit.lon,
                    barrio: hit.barrio,
                    exact: Boolean(bestExact),
                    source: bestExact ? 'castillo_exacto' : 'calle_conocida'
                };
            }
        }

        // B. Buscar coincidencia contra barrios conocidos de Corrientes
        for (const b of BARRIOS_COORDS) {
            if (b.keys.some(k => norm.includes(normalizeText(k)))) {
                return {
                    lat: b.lat,
                    lon: b.lon,
                    barrio: b.barrio,
                    exact: false,
                    source: 'barrio_corrientes'
                };
            }
        }

        return null;
    }

    // 7. GPS RÁPIDO EN 2 ETAPAS (SIN CUELGUES) + REVERSE GEOCODE CON TIMEOUT 3.5s
    function requestFastGps(onSuccess, onError) {
        if (!navigator.geolocation) {
            if (onError) onError({ code: 0, message: 'Geolocalización no soportada' });
            return;
        }

        const handlePos = async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            try {
                localStorage.setItem('king_customer_coords', JSON.stringify({ lat, lon, ts: Date.now() }));
            } catch (e) {}

            let friendlyAddr = `Ubicación GPS (${lat.toFixed(5)}, ${lon.toFixed(5)})`;
            try {
                const ctrl = new AbortController();
                const t = setTimeout(() => ctrl.abort(), 3500);
                const revRes = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
                    { headers: { 'Accept-Language': 'es' }, signal: ctrl.signal }
                );
                clearTimeout(t);
                if (revRes.ok) {
                    const revData = await revRes.json();
                    if (revData && revData.address) {
                        const road = revData.address.road || revData.address.pedestrian || '';
                        const num = revData.address.house_number || '';
                        const sub = revData.address.neighbourhood || revData.address.suburb || revData.address.city_district || '';
                        if (road) {
                            friendlyAddr = `${road}${num ? ' ' + num : ''}${sub ? ' (' + sub + ')' : ''}`;
                        }
                    }
                }
            } catch (err) {
                // Silencioso: si Nominatim demora más de 3.5s usamos coords limpias
            }

            if (onSuccess) onSuccess({ lat, lon, friendlyAddr, accuracy: position.coords.accuracy });
        };

        // Etapa 1: Alta precisión rápida (5.5s max, acepta caché reciente 45s)
        navigator.geolocation.getCurrentPosition(
            handlePos,
            (err) => {
                // Etapa 2 fallback: Si falló o expiró en interiores, pedir ubicación por red/WiFi rápida (4s)
                if (err && (err.code === 2 || err.code === 3)) {
                    navigator.geolocation.getCurrentPosition(
                        handlePos,
                        (err2) => { if (onError) onError(err2); },
                        { enableHighAccuracy: false, timeout: 4500, maximumAge: 180000 }
                    );
                } else {
                    if (onError) onError(err);
                }
            },
            { enableHighAccuracy: true, timeout: 5500, maximumAge: 45000 }
        );
    }

    // 8. MINI-MAPA MUNDO THE KING PARA EL CARRITO (REEMPLAZA EL IFRAME LENTO)
    let cartMiniMap = null;
    let cartMiniLayer = null;

    function renderCartWorldPreview(containerId, lat, lon, labelText) {
        const container = document.getElementById(containerId);
        if (!container || typeof L === 'undefined') return false;

        if (!cartMiniMap) {
            container.innerHTML = '';
            cartMiniMap = createTheKingMap(container, {
                center: [lat, lon],
                zoom: 14,
                zoomControl: false
            });
            cartMiniLayer = L.layerGroup().addTo(cartMiniMap);
        }

        cartMiniLayer.clearLayers();

        // 1. Matriz The King
        L.marker([MATRIZ_COORDS.lat, MATRIZ_COORDS.lon], {
            icon: getCastleIcon(4, 'matriz'),
            zIndexOffset: 900
        }).bindPopup('👑 <strong>Matriz The King</strong><br>Av. Río Chico 5410').addTo(cartMiniLayer);

        // 2. Algunos castillos vecinos reales para mostrar el Mundo The King vivo
        const castillos = Array.isArray(window.CASTILLOS_CLIENTES_CORRIENTES) ? window.CASTILLOS_CLIENTES_CORRIENTES : [];
        let neighbors = 0;
        for (let i = 0; i < castillos.length && neighbors < 18; i++) {
            const c = castillos[i];
            if (Math.abs(c.lat - lat) < 0.015 && Math.abs(c.lon - lon) < 0.015) {
                L.marker([c.lat, c.lon], {
                    icon: getCastleIcon(c.nivel, 'cliente'),
                    opacity: 0.85
                }).bindPopup(`🏰 ${c.nombre}`).addTo(cartMiniLayer);
                neighbors++;
            }
        }

        // 3. Línea dorada de ruta Matriz -> Palacio Cliente
        L.polyline([[MATRIZ_COORDS.lat, MATRIZ_COORDS.lon], [lat, lon]], {
            color: '#ffd700',
            weight: 2.5,
            dashArray: '6, 6',
            opacity: 0.85
        }).addTo(cartMiniLayer);

        // 4. Palacio del Cliente (Destino)
        L.marker([lat, lon], {
            icon: getCastleIcon(4, 'palacio'),
            zIndexOffset: 1500
        }).bindPopup(`🏰 <strong>Tu Palacio de Entrega</strong><br>${labelText || 'Corrientes'}`).addTo(cartMiniLayer);

        const groupBounds = L.latLngBounds([[MATRIZ_COORDS.lat, MATRIZ_COORDS.lon], [lat, lon]]).pad(0.28);
        setTimeout(() => {
            try {
                cartMiniMap.invalidateSize();
                cartMiniMap.fitBounds(groupBounds, { maxZoom: 15, animate: false });
            } catch (e) {}
        }, 80);

        return true;
    }

    window.TheKingMapEngine = {
        MATRIZ_COORDS,
        BARRIOS_COORDS,
        ensureGlobalMapStyles,
        getCastleIcon,
        createTheKingMap,
        mountCastillosLayer,
        resolveLocalCorrientesAddress,
        requestFastGps,
        renderCartWorldPreview
    };

})(window, document);
