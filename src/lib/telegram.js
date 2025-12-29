export const TELEGRAM_CONFIG = {
    botToken: '8463484415:AAFoh1FM-tRHQgPaQcYosTTchqt4BsaK_C0',
    chatId: '-1003630514440',
};

/**
 * Uploads an IMAGE to the Telegram Channel.
 * Returns the file_id of the largest photo variant.
 */
export const uploadToTelegram = async (file) => {
    const formData = new FormData();
    formData.append('chat_id', TELEGRAM_CONFIG.chatId);
    formData.append('photo', file);

    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_CONFIG.botToken}/sendPhoto`, {
        method: 'POST',
        body: formData,
    });

    const data = await response.json();

    if (!data.ok) {
        throw new Error(data.description || 'Telegram Upload Failed');
    }

    const photos = data.result.photo;
    const bestPhoto = photos[photos.length - 1];

    return bestPhoto.file_id;
};

/**
 * Uploads a DOCUMENT (like PDF) to the Telegram Channel.
 * Returns the file_id of the document.
 */
export const uploadDocumentToTelegram = async (file) => {
    const formData = new FormData();
    formData.append('chat_id', TELEGRAM_CONFIG.chatId);
    formData.append('document', file);

    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_CONFIG.botToken}/sendDocument`, {
        method: 'POST',
        body: formData,
    });

    const data = await response.json();

    if (!data.ok) {
        throw new Error(data.description || 'Telegram Document Upload Failed');
    }

    return data.result.document.file_id;
};

// List of CORS proxies to try in order
const PROXIES = [
    (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    (url) => `https://thingproxy.freeboard.io/fetch/${url}`
];

/**
 * Resolves a file_id to a temporary workable URL.
 * Uses LocalStorage Caching to prevent redundant proxy network calls.
 * Telegram URLs expire after 1 hour, so we cache them for 50 minutes.
 */
export const getTelegramUrl = async (fileId) => {
    // 1. Check Local Cache
    const CACHE_KEY = `tg_cache_${fileId}`;
    try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
            const { url, expires } = JSON.parse(cached);
            if (Date.now() < expires) {
                return url;
            }
        }
    } catch (e) { /* ignore cache errors */ }

    // 2. Fetch from Network
    // DEV MODE OPTIMIZATION: Use Vite Proxy (super fast, no external proxy latency)
    if (import.meta.env.DEV) {
        try {
            const devApiUrl = `/tg-api/bot${TELEGRAM_CONFIG.botToken}/getFile?file_id=${fileId}`;
            const response = await fetch(devApiUrl);

            if (!response.ok) throw new Error('Vite Proxy Error');

            const data = await response.json();
            if (!data.ok || !data.result?.file_path) throw new Error('Telegram API Error');

            const filePath = data.result.file_path;

            // Return a local proxy URL for the file (bypasses CORS)
            const finalUrl = `/tg-file/bot${TELEGRAM_CONFIG.botToken}/${filePath}`;

            // Cache it
            try {
                localStorage.setItem(CACHE_KEY, JSON.stringify({
                    url: finalUrl,
                    expires: Date.now() + (50 * 60 * 1000)
                }));
            } catch (e) { }

            return finalUrl;

        } catch (err) {
            console.warn("Dev proxy failed, falling back to public proxies", err);
        }
    }

    // PROD / Fallback: Try public proxies sequentially
    const apiUrl = `https://api.telegram.org/bot${TELEGRAM_CONFIG.botToken}/getFile?file_id=${fileId}`;

    for (const createProxyUrl of PROXIES) {
        try {
            const proxyUrl = createProxyUrl(apiUrl);

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const response = await fetch(proxyUrl, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (!response.ok) continue;

            const data = await response.json();
            if (!data.ok || !data.result?.file_path) continue;

            const filePath = data.result.file_path;
            const finalUrl = `https://api.telegram.org/file/bot${TELEGRAM_CONFIG.botToken}/${filePath}`;

            // 3. Save to Cache (50 minutes validity)
            try {
                localStorage.setItem(CACHE_KEY, JSON.stringify({
                    url: finalUrl,
                    expires: Date.now() + (50 * 60 * 1000)
                }));
            } catch (e) { /* ignore storage full */ }

            return finalUrl;

        } catch (err) {
            console.warn("Proxy failed, trying next...", err);
            continue;
        }
    }

    console.error("All proxies failed to resolve Telegram URL");
    return null;
};

/**
 * Fetches PDF as blob for react-pdf rendering
 */
export const getTelegramPdfBlob = async (fileId) => {
    const url = await getTelegramUrl(fileId);
    if (!url) return null;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch PDF');
        return await response.blob();
    } catch (err) {
        console.error('Failed to fetch PDF blob:', err);
        return null;
    }
};
