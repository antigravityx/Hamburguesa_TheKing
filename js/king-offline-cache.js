/**
 * ⚡ KING OFFLINE CACHE & REACTIVE ENGINE v1.0
 * The King Burger — Arquitectura de Micro-módulos Híbridos Offline/Online
 * Almacenamiento local ultrarrápido en IndexedDB + Sincronización Granular en Vivo
 * R1CH0N · VERIX · ARKH — LA TRINIDAD SOBERANA
 */

const KingOfflineCache = (() => {
    'use strict';

    const DB_NAME = 'TheKing_Sovereign_DB';
    const DB_VERSION = 1;
    const STORE_PRODUCTS = 'products';
    const STORE_CONFIG = 'config';
    const STORE_VIP_PROMOS = 'vip_promos';

    let _db = null;

    // ── INICIALIZAR INDEXEDDB EN EL DISPOSITIVO ──────────────────────
    function openDB() {
        if (_db) return Promise.resolve(_db);

        return new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                console.warn('[KingCache] IndexedDB no soportado en este dispositivo.');
                resolve(null);
                return;
            }

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
                    db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(STORE_CONFIG)) {
                    db.createObjectStore(STORE_CONFIG, { keyPath: 'key' });
                }
                if (!db.objectStoreNames.contains(STORE_VIP_PROMOS)) {
                    db.createObjectStore(STORE_VIP_PROMOS, { keyPath: 'id', autoIncrement: true });
                }
            };

            request.onsuccess = (e) => {
                _db = e.target.result;
                console.log('⚡ [KingCache] IndexedDB Soberana abierta exitosamente.');
                resolve(_db);
            };

            request.onerror = (e) => {
                console.error('[KingCache] Error abriendo IndexedDB:', e.target.error);
                resolve(null);
            };
        });
    }

    // ── GUARDAR PRODUCTOS LOCALMENTE ─────────────────────────────────
    async function saveProducts(productsList) {
        const db = await openDB();
        if (!db || !Array.isArray(productsList)) {
            try { localStorage.setItem('king_products_fallback', JSON.stringify(productsList)); } catch(e){}
            return;
        }

        const tx = db.transaction([STORE_PRODUCTS], 'readwrite');
        const store = tx.objectStore(STORE_PRODUCTS);
        productsList.forEach(prod => {
            if (prod && prod.id) store.put(prod);
        });

        return new Promise(resolve => {
            tx.oncomplete = () => {
                console.log(`💾 [KingCache] ${productsList.length} productos guardados en memoria local ultra-rápida.`);
                resolve(true);
            };
            tx.onerror = () => resolve(false);
        });
    }

    // ── OBTENER PRODUCTOS LOCALES (CARGA EN 0.05 SEGUNDOS) ───────────
    async function getLocalProducts() {
        const db = await openDB();
        if (!db) {
            try {
                const raw = localStorage.getItem('king_products_fallback');
                return raw ? JSON.parse(raw) : null;
            } catch(e) { return null; }
        }

        return new Promise(resolve => {
            const tx = db.transaction([STORE_PRODUCTS], 'readonly');
            const store = tx.objectStore(STORE_PRODUCTS);
            const req = store.getAll();
            req.onsuccess = () => {
                const res = req.result;
                if (res && res.length > 0) {
                    resolve(res);
                } else {
                    try {
                        const raw = localStorage.getItem('king_products_fallback');
                        resolve(raw ? JSON.parse(raw) : null);
                    } catch(e) { resolve(null); }
                }
            };
            req.onerror = () => resolve(null);
        });
    }

    // ── ACTUALIZACIÓN MICRO-GRANULAR DE PRECIO / DISPONIBILIDAD ──────
    // Si la secretaria cambia un precio, solo se actualiza ese nodo en pantalla sin recargar la web
    function updateProductDOMGranular(productId, updatedFields) {
        // 1. Buscar en la tarjeta del producto en pantalla
        const card = document.querySelector(`[data-product-id="${productId}"]`);
        if (card) {
            if (updatedFields.price !== undefined) {
                const priceEl = card.querySelector('.product-price');
                if (priceEl) {
                    priceEl.textContent = `$${Number(updatedFields.price).toLocaleString('es-AR')}`;
                    priceEl.style.animation = 'pulseHighlight 0.6s ease-out';
                }
            }
            if (updatedFields.available !== undefined) {
                const addBtn = card.querySelector('.add-to-cart-btn');
                if (addBtn) {
                    addBtn.disabled = !updatedFields.available;
                    addBtn.textContent = updatedFields.available ? 'Agregar al Pedido' : 'Agotado';
                }
            }
        }

        // 2. Actualizar también en la IndexedDB local en segundo plano
        openDB().then(db => {
            if (!db) return;
            const tx = db.transaction([STORE_PRODUCTS], 'readwrite');
            const store = tx.objectStore(STORE_PRODUCTS);
            const req = store.get(productId);
            req.onsuccess = () => {
                if (req.result) {
                    const merged = { ...req.result, ...updatedFields };
                    store.put(merged);
                    console.log(`⚡ [Micro-Update] Producto ${productId} mutado quirúrgicamente en memoria local.`);
                }
            };
        });
    }

    // ── GUARDAR / OBTENER PROMOS VIP LOCALES ──────────────────────────
    async function saveVipPromos(promosList) {
        try {
            localStorage.setItem('king_vip_promos_cache', JSON.stringify(promosList));
        } catch(e){}
    }

    function getLocalVipPromos() {
        try {
            const raw = localStorage.getItem('king_vip_promos_cache');
            return raw ? JSON.parse(raw) : null;
        } catch(e) { return null; }
    }

    return {
        openDB,
        saveProducts,
        getLocalProducts,
        updateProductDOMGranular,
        saveVipPromos,
        getLocalVipPromos
    };
})();

window.KingOfflineCache = KingOfflineCache;

