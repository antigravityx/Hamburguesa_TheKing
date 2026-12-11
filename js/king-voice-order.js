/**
 * 👑 THE KING BURGER - REY DE LA VOZ IA (VOICE ORDER ENGINE)
 * Reconocimiento de Voz nativo (Web Speech API) + Análisis de lenguaje natural
 * de pedidos de hamburguesas y pizzas para Corrientes Capital.
 * Creado por VERIX & r1ch0n para theking.sbs
 */

(function () {
    'use strict';

    // 1. Diccionario de reconocimiento y sinónimos correntinos / delivery
    const PRODUCT_KEYWORDS = [
        // Promociones
        { keywords: ['promo 1', '3 hambur', 'tres hamburguesas', 'tres hamburguesa especial', 'hambur gruesas especiales'], id: 'promo-1', name: '3 Hambur Gruesas Especiales', price: 19000 },
        { keywords: ['promo 2', '2 bur gruesas', 'dos gruesas cheese', 'cheese doble', 'dos cheese doble'], id: 'promo-2', name: '2 Bur Gruesas Cheese "Doble!"', price: 18000 },
        { keywords: ['promo 3', 'dos provolone simple', '2 provolone simple', 'dos hambur provolone'], id: 'promo-3', name: '2 Hambur Provolone Simple', price: 10000 },
        { keywords: ['promo 4', 'dos provolone doble', '2 provolone doble', 'provolone doble'], id: 'promo-4', name: '2 Provolone "Doble!"', price: 18000 },
        { keywords: ['promo 5', 'dos cleopatra', '2 cleopatra simple', 'cleopatra'], id: 'promo-5', name: '2 Cleopatra Simple', price: 12000 },
        { keywords: ['promo 6', 'dos cleopatra doble', '2 cleopatra doble'], id: 'promo-6', name: '2 Cleopatra "Doble!"', price: 20000 },
        { keywords: ['promo 7', 'cuatro clasicas', '4 clasicas', 'cuatro comunes', '4 comunes'], id: 'promo-7', name: '4 Clasicas', price: 15000 },
        { keywords: ['promo 8', 'cuatro especiales', '4 especiales', 'cuatro especial'], id: 'promo-8', name: '4 Especiales', price: 17500 },
        
        // Promos VIP (Top 3 Historial Real)
        { keywords: ['promo especial', '3 hambur gruesas', 'tres especiales', 'promo 1'], id: 'promo-1', name: '3 Hambur Gruesas Especiales', price: 19000 },
        { keywords: ['promo cleo', '2 cleopatra simple', 'dos cleo'], id: 'promo-5', name: '2 Cleopatra Simple', price: 12000 },
        { keywords: ['promo cheese', 'promo chesse', '2 bur gruesas cheese'], id: 'promo-2', name: '2 Bur Gruesas Cheese "Doble!"', price: 18000 },

        // Premium y Clásicas individuales
        { keywords: ['provolone simple', 'hamburguesa provolone simple'], id: 'prem-provolone-simple', name: 'Provolone (Simple)', price: 5500 },
        { keywords: ['provolone doble', 'hamburguesa provolone doble'], id: 'prem-provolone-doble', name: 'Provolone (Doble)', price: 9500 },
        { keywords: ['cleopatra doble', 'hamburguesa cleopatra doble'], id: 'prem-cleopatra-doble', name: 'Cleopatra (Doble)', price: 10500 },
        { keywords: ['cheese burger doble', 'doble cheddar'], id: 'clas-cheese-doble', name: 'Cheese Burger (Doble)', price: 9500 },
        { keywords: ['hamburguesa especial simple', 'especial simple'], id: 'clas-esp-simple', name: 'Especial (Simple)', price: 5000 },
        { keywords: ['hamburguesa especial doble', 'especial doble'], id: 'clas-esp-doble', name: 'Especial (Doble)', price: 8500 },
        { keywords: ['hamburguesa comun', 'hamburguesa común', 'comun simple'], id: 'clas-comun-simple', name: 'Común (Simple)', price: 4200 },

        // Pizzas
        { keywords: ['muzza', 'muzzarella', 'pizza muzzarella', 'pizza muzza'], id: 'piz-muzza', name: 'Pizza Muzzarella', price: 8000 },
        { keywords: ['pizza de morron', 'morrones', 'pizza morrones', 'morron'], id: 'piz-morron', name: 'Pizza Morrones', price: 9500 },
        { keywords: ['fugazzeta', 'pizza fugazzeta', 'fugaza'], id: 'piz-fuga', name: 'Pizza Fugazzeta', price: 9500 },
        { keywords: ['calabresa', 'pizza calabresa'], id: 'piz-cala', name: 'Pizza Calabresa', price: 9500 },
        { keywords: ['pizza the king', 'pizza king', 'the king especial'], id: 'piz-king', name: 'Pizza The King Especial', price: 11000 },

        // Bebidas
        { keywords: ['coca cola', 'coca', 'gaseosa', 'coca de litro y medio', 'coca litro'], id: 'beb-coca-15', name: 'Coca Cola 1.5L', price: 3200 },
        { keywords: ['coca de medio', 'coca 500', 'coca chica'], id: 'beb-coca-500', name: 'Coca Cola 500ml', price: 1800 },
        { keywords: ['sprite', 'gaseosa sprite'], id: 'beb-sprite-15', name: 'Sprite 1.5L', price: 3200 },
        { keywords: ['agua mineral', 'agua'], id: 'beb-agua', name: 'Agua Mineral 500ml', price: 1200 },
        { keywords: ['cerveza', 'birra', 'quilmes', 'stella'], id: 'beb-cerveza', name: 'Cerveza 1L', price: 3500 }
    ];

    // Detectar números hablados
    function parseSpokenQuantity(text, matchIndex) {
        const wordsBefore = text.slice(Math.max(0, matchIndex - 25), matchIndex).trim().split(/\s+/);
        const lastWord = wordsBefore[wordsBefore.length - 1] || '';
        
        const numMap = {
            'un': 1, 'una': 1, 'uno': 1, '1': 1,
            'dos': 2, '2': 2, 'doble': 2,
            'tres': 3, '3': 3,
            'cuatro': 4, '4': 4,
            'cinco': 5, '5': 5,
            'seis': 6, '6': 6
        };

        if (numMap[lastWord.toLowerCase()]) {
            return numMap[lastWord.toLowerCase()];
        }
        return 1;
    }

    // Parsear el texto completo reconocido
    function parseVoiceOrder(transcript) {
        const lower = transcript.toLowerCase();
        const detectedItems = [];

        PRODUCT_KEYWORDS.forEach(item => {
            for (const kw of item.keywords) {
                const idx = lower.indexOf(kw);
                if (idx !== -1) {
                    const qty = parseSpokenQuantity(lower, idx);
                    // Evitar duplicados del mismo producto
                    const existing = detectedItems.find(d => d.id === item.id);
                    if (!existing) {
                        detectedItems.push({
                            id: item.id,
                            name: item.name,
                            price: item.price,
                            quantity: qty
                        });
                    }
                    break;
                }
            }
        });

        return detectedItems;
    }

    // Sintetizador de voz de respuesta (TTS)
    function speakReply(text) {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'es-AR';
            utterance.rate = 1.05;
            utterance.pitch = 1.0;
            window.speechSynthesis.speak(utterance);
        }
    }

    // Inicializador del componente
    function initVoiceOrder() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.warn('[Rey IA Voz] SpeechRecognition no soportado en este navegador');
            return;
        }

        // Crear Modal Flotante de Voz
        const voiceModal = document.createElement('div');
        voiceModal.id = 'voice-order-modal';
        voiceModal.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(10, 12, 20, 0.92);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            z-index: 100000;
            display: none;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            padding: 1.5rem;
            text-align: center;
            animation: fadeIn 0.3s ease;
        `;

        voiceModal.innerHTML = `
            <div style="background: rgba(20, 24, 38, 0.95); border: 2px solid var(--accent-color); border-radius: 24px; padding: 2rem 1.5rem; max-width: 440px; width: 100%; box-shadow: 0 10px 40px rgba(255,183,3,0.3); position: relative;">
                <button id="close-voice-modal-btn" style="position: absolute; top: 15px; right: 15px; background: transparent; border: none; color: #a0aabf; font-size: 1.6rem; cursor: pointer;">&times;</button>
                <div style="font-size: 3rem; margin-bottom: 0.5rem;" id="voice-orb-icon">👑🎙️</div>
                <h3 style="font-size: 1.4rem; font-weight: 800; color: #fff; margin: 0 0 0.5rem 0;">Rey IA — Pedí por Voz</h3>
                <p style="font-size: 0.85rem; color: #94a3b8; margin: 0 0 1.5rem 0;" id="voice-hint">
                    Decí por ejemplo: <em>"Armame 2 Doble Cheddar con papas y una Coca de litro y medio"</em>
                </p>

                <!-- Animación de Onda de Voz -->
                <div id="voice-waves" style="display: flex; justify-content: center; align-items: center; gap: 6px; height: 40px; margin-bottom: 1.2rem;">
                    <span class="vwave" style="width: 5px; height: 12px; background: var(--accent-color); border-radius: 4px; transition: height 0.15s ease;"></span>
                    <span class="vwave" style="width: 5px; height: 24px; background: var(--accent-color); border-radius: 4px; transition: height 0.15s ease;"></span>
                    <span class="vwave" style="width: 5px; height: 36px; background: #fb8500; border-radius: 4px; transition: height 0.15s ease;"></span>
                    <span class="vwave" style="width: 5px; height: 18px; background: var(--accent-color); border-radius: 4px; transition: height 0.15s ease;"></span>
                    <span class="vwave" style="width: 5px; height: 8px; background: var(--accent-color); border-radius: 4px; transition: height 0.15s ease;"></span>
                </div>

                <div id="voice-live-text" style="background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 0.9rem; font-size: 0.95rem; color: #fff; min-height: 60px; display: flex; align-items: center; justify-content: center; font-style: italic; margin-bottom: 1.5rem;">
                    Escuchando tu voz... Hablá ahora 🎙️
                </div>

                <div id="voice-detected-items" style="display: none; margin-bottom: 1.2rem; text-align: left; background: rgba(46,204,113,0.1); border: 1px solid rgba(46,204,113,0.3); border-radius: 12px; padding: 0.8rem;">
                    <div style="font-size: 0.8rem; color: #2ecc71; font-weight: 700; margin-bottom: 4px;">✅ Productos Detectados:</div>
                    <ul id="voice-items-ul" style="margin: 0; padding-left: 1.2rem; font-size: 0.85rem; color: #fff;"></ul>
                </div>

                <button id="voice-mic-action-btn" style="width: 100%; padding: 0.9rem; background: linear-gradient(135deg, var(--accent-color), #fb8500); border: none; border-radius: 14px; font-weight: 800; font-size: 1rem; color: #000; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;">
                    <i class="ri-mic-fill"></i> Detener y Cargar al Carrito
                </button>
            </div>
        `;
        document.body.appendChild(voiceModal);

        // Botón Flotante Permanente de Micrófono
        const floatMicBtn = document.createElement('button');
        floatMicBtn.id = 'float-mic-order-btn';
        floatMicBtn.title = 'Pedí por Voz con el Rey IA';
        floatMicBtn.style.cssText = `
            position: fixed;
            bottom: 22px;
            left: 22px;
            width: 60px;
            height: 60px;
            border-radius: 50%;
            background: linear-gradient(135deg, #ffb703, #fb8500);
            border: 2px solid #fff;
            color: #000;
            font-size: 1.6rem;
            box-shadow: 0 6px 25px rgba(255, 183, 3, 0.6);
            cursor: pointer;
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            animation: pulseMic 2s infinite;
        `;
        floatMicBtn.innerHTML = `🎙️`;
        document.body.appendChild(floatMicBtn);

        // Estilo de Animación Pulse
        const style = document.createElement('style');
        style.innerHTML = `
            @keyframes pulseMic {
                0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255, 183, 3, 0.7); }
                70% { transform: scale(1.08); box-shadow: 0 0 0 14px rgba(255, 183, 3, 0); }
                100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255, 183, 3, 0); }
            }
        `;
        document.head.appendChild(style);

        // Reconocimiento de Voz
        const recognition = new SpeechRecognition();
        recognition.lang = 'es-AR';
        recognition.continuous = true;
        recognition.interimResults = true;

        let finalTranscript = '';
        let isListening = false;
        let detected = [];

        const liveText = document.getElementById('voice-live-text');
        const detectedBox = document.getElementById('voice-detected-items');
        const itemsUl = document.getElementById('voice-items-ul');
        const actionBtn = document.getElementById('voice-mic-action-btn');

        function startListening() {
            finalTranscript = '';
            detected = [];
            liveText.textContent = 'Escuchando tu voz... Hablá ahora 🎙️';
            detectedBox.style.display = 'none';
            itemsUl.innerHTML = '';
            voiceModal.style.display = 'flex';
            isListening = true;
            try {
                recognition.start();
            } catch(e) {}
        }

        function stopAndApply() {
            if (isListening) {
                isListening = false;
                try { recognition.stop(); } catch(e) {}
            }

            detected = parseVoiceOrder(finalTranscript);

            if (detected.length > 0) {
                detected.forEach(item => {
                    if (window.TheKingAddToCart) {
                        window.TheKingAddToCart(item);
                    }
                });

                speakReply(`¡Excelente! Te agregué ${detected.length} productos al carrito.`);

                setTimeout(() => {
                    voiceModal.style.display = 'none';
                    if (window.TheKingOpenCart) {
                        window.TheKingOpenCart();
                    }
                }, 1200);
            } else {
                liveText.textContent = 'No llegué a entender qué querías pedir. Probá de nuevo diciendo por ejemplo: "Dos hamburguesas cheese doble y una coca"';
                speakReply('No llegué a entender qué querías pedir. Probá de nuevo.');
            }
        }

        recognition.onresult = (event) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript + ' ';
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }

            const currentText = (finalTranscript + ' ' + interimTranscript).trim();
            liveText.textContent = `"${currentText}"`;

            // Detección en tiempo real
            detected = parseVoiceOrder(currentText);
            if (detected.length > 0) {
                detectedBox.style.display = 'block';
                itemsUl.innerHTML = detected.map(d => `<li><strong>${d.quantity}x</strong> ${d.name} ($${(d.price * d.quantity).toLocaleString('es-AR')})</li>`).join('');
            }
        };

        recognition.onerror = (event) => {
            console.warn('[Rey IA Voz] Error:', event.error);
            if (event.error === 'not-allowed') {
                liveText.textContent = 'Permiso de micrófono denegado. Habilitá el micrófono en tu navegador.';
            }
        };

        recognition.onend = () => {
            if (isListening) {
                try { recognition.start(); } catch(e) {}
            }
        };

        // Eventos
        floatMicBtn.addEventListener('click', startListening);
        document.getElementById('close-voice-modal-btn').addEventListener('click', () => {
            isListening = false;
            try { recognition.stop(); } catch(e) {}
            voiceModal.style.display = 'none';
        });

        actionBtn.addEventListener('click', stopAndApply);

        // Exponer globalmente
        window.TheKingVoiceOrder = {
            start: startListening,
            stop: stopAndApply
        };

        console.log('👑 [Rey IA Voz] Módulo Voice Order listo y activo en theking.sbs');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initVoiceOrder);
    } else {
        initVoiceOrder();
    }
})();
