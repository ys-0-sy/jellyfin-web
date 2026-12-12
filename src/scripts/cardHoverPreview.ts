/**
 * Card hover preview.
 *
 * When the mouse rests on a video card, cycle through the item's trickplay
 * thumbnails inside the card image so the video can be previewed without
 * opening it. Works for both the React cards and the legacy cardBuilder cards
 * because it only relies on the `.card[data-id]` markup they share.
 */
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import type { TrickplayInfoDto } from '@jellyfin/sdk/lib/generated-client/models/trickplay-info-dto';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

import layoutManager from '@/components/layoutManager';
import { ServerConnections } from '@/lib/jellyfin-apiclient';

import './cardHoverPreview.scss';

/** Item types that have trickplay images. */
const PREVIEW_ITEM_TYPES = ['Movie', 'Episode', 'Video', 'MusicVideo', 'Trailer'];
/** Delay before the preview starts, so passing the mouse over a grid does not fire requests. */
const START_DELAY_MS = 350;
/** Time each frame is shown. */
const FRAME_INTERVAL_MS = 650;
/** Number of frames sampled across the whole video. */
const MAX_FRAMES = 18;
/** Preferred trickplay width; the closest available resolution is used. */
const PREFERRED_WIDTH = 320;

interface PreviewInfo {
    itemId: string;
    mediaSourceId: string;
    info: TrickplayInfoDto;
}

interface ActivePreview {
    card: HTMLElement;
    overlay?: HTMLElement;
    startTimer?: number;
    frameTimer?: number;
    cancelled: boolean;
}

const previewInfoCache = new Map<string, Promise<PreviewInfo | null>>();
const sheetCache = new Map<string, Promise<HTMLImageElement>>();
let active: ActivePreview | null = null;

function supportsHover() {
    if (layoutManager.tv || layoutManager.mobile) return false;
    return window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
}

function pickResolution(resolutions: Record<string, TrickplayInfoDto>): TrickplayInfoDto | undefined {
    const infos = Object.values(resolutions).filter(info => info.Width && info.Interval && info.ThumbnailCount);
    if (!infos.length) return undefined;
    infos.sort((a, b) => Math.abs((a.Width ?? 0) - PREFERRED_WIDTH) - Math.abs((b.Width ?? 0) - PREFERRED_WIDTH));
    return infos[0];
}

function fetchPreviewInfo(serverId: string, itemId: string): Promise<PreviewInfo | null> {
    const cacheKey = `${serverId}-${itemId}`;
    let request = previewInfoCache.get(cacheKey);
    if (request) return request;

    const api = ServerConnections.getApi(serverId);
    const apiClient = ServerConnections.getApiClient(serverId);
    if (!api || !apiClient) return Promise.resolve(null);

    request = getLibraryApi(api)
        .getItems({
            userId: apiClient.getCurrentUserId(),
            ids: [itemId],
            fields: [ItemFields.Trickplay, ItemFields.MediaSources]
        })
        .then(({ data }) => {
            const item = data.Items?.[0];
            const trickplay = item?.Trickplay;
            if (!item || !trickplay) return null;

            const mediaSourceId = (item.MediaSources?.[0]?.Id && trickplay[item.MediaSources[0].Id]) ?
                item.MediaSources[0].Id :
                Object.keys(trickplay)[0];
            if (!mediaSourceId) return null;

            const resolutions = trickplay[mediaSourceId];
            const info = resolutions ? pickResolution(resolutions) : undefined;
            return info ? { itemId, mediaSourceId, info } : null;
        })
        .catch(err => {
            console.warn('[cardHoverPreview] failed to load trickplay info', err);
            // Allow a later retry
            previewInfoCache.delete(cacheKey);
            return null;
        });

    previewInfoCache.set(cacheKey, request);
    return request;
}

function loadSheet(url: string): Promise<HTMLImageElement> {
    let request = sheetCache.get(url);
    if (request) return request;

    request = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => {
            sheetCache.delete(url);
            reject(new Error(`failed to load ${url}`));
        };
        img.src = url;
    });
    sheetCache.set(url, request);
    return request;
}

function getSheetUrl(serverId: string, preview: PreviewInfo, sheetIndex: number) {
    const api = ServerConnections.getApi(serverId);
    return api?.getUri(`/Videos/${preview.itemId}/Trickplay/${preview.info.Width}/${sheetIndex}.jpg`, {
        ApiKey: api.accessToken,
        MediaSourceId: preview.mediaSourceId
    });
}

/** Frame numbers spread evenly across the video, skipping the very start. */
function getFrameNumbers(thumbnailCount: number) {
    const count = Math.min(MAX_FRAMES, thumbnailCount);
    const frames: number[] = [];
    for (let i = 0; i < count; i++) {
        frames.push(Math.min(thumbnailCount - 1, Math.floor(((i + 0.5) / count) * thumbnailCount)));
    }
    return frames;
}

function drawFrame(
    overlay: HTMLElement,
    frameElem: HTMLElement,
    progressElem: HTMLElement,
    info: TrickplayInfoDto,
    sheet: HTMLImageElement,
    frameNumber: number,
    position: number
) {
    const width = info.Width ?? 1;
    const height = info.Height ?? 1;
    const tileWidth = info.TileWidth ?? 1;
    const tileHeight = info.TileHeight ?? 1;
    const tileOffset = frameNumber % (tileWidth * tileHeight);
    const column = tileOffset % tileWidth;
    const row = Math.floor(tileOffset / tileWidth);

    // Cover the card image area, keeping the frame's aspect ratio
    const containerWidth = overlay.clientWidth;
    const containerHeight = overlay.clientHeight;
    const scale = Math.max(containerWidth / width, containerHeight / height);
    const frameWidth = width * scale;
    const frameHeight = height * scale;
    // The last sheet can be narrower, so size it from the real image
    const sheetWidth = (sheet.naturalWidth / width) * frameWidth;

    frameElem.style.width = `${frameWidth}px`;
    frameElem.style.height = `${frameHeight}px`;
    frameElem.style.left = `${(containerWidth - frameWidth) / 2}px`;
    frameElem.style.top = `${(containerHeight - frameHeight) / 2}px`;
    frameElem.style.backgroundImage = `url('${sheet.src}')`;
    frameElem.style.backgroundSize = `${sheetWidth}px auto`;
    frameElem.style.backgroundPosition = `${-column * frameWidth}px ${-row * frameHeight}px`;
    progressElem.style.width = `${position * 100}%`;
    overlay.classList.add('cardHoverPreview-visible');
}

async function startPreview(preview: ActivePreview) {
    const { card } = preview;
    const serverId = card.dataset.serverid;
    const itemId = card.dataset.id;
    if (!serverId || !itemId) return;

    const info = await fetchPreviewInfo(serverId, itemId);
    if (preview.cancelled || !info) return;

    const container = card.querySelector<HTMLElement>('.cardImageContainer');
    if (!container) return;

    const overlay = document.createElement('div');
    overlay.className = 'cardHoverPreview';
    const frameElem = document.createElement('div');
    frameElem.className = 'cardHoverPreview-frame';
    const progressElem = document.createElement('div');
    progressElem.className = 'cardHoverPreview-progress';
    overlay.appendChild(frameElem);
    overlay.appendChild(progressElem);
    container.appendChild(overlay);
    preview.overlay = overlay;

    const tileCount = (info.info.TileWidth ?? 1) * (info.info.TileHeight ?? 1);
    const frames = getFrameNumbers(info.info.ThumbnailCount ?? 0);
    let index = 0;

    const showNext = async () => {
        if (preview.cancelled) return;
        const frameNumber = frames[index];
        const sheetIndex = Math.floor(frameNumber / tileCount);
        const url = getSheetUrl(serverId, info, sheetIndex);
        if (!url) return;

        try {
            const sheet = await loadSheet(url);
            if (preview.cancelled) return;
            drawFrame(overlay, frameElem, progressElem, info.info, sheet, frameNumber, (index + 1) / frames.length);
            // Warm up the next sheet while this frame is shown
            const nextSheetIndex = Math.floor(frames[(index + 1) % frames.length] / tileCount);
            if (nextSheetIndex !== sheetIndex) {
                const nextUrl = getSheetUrl(serverId, info, nextSheetIndex);
                if (nextUrl) loadSheet(nextUrl).catch(() => { /* shown as a skipped frame later */ });
            }
        } catch (err) {
            console.debug('[cardHoverPreview] skipped frame', err);
        }

        index = (index + 1) % frames.length;
        if (!preview.cancelled) {
            preview.frameTimer = window.setTimeout(showNext, FRAME_INTERVAL_MS);
        }
    };

    void showNext();
}

function stopPreview() {
    if (!active) return;
    active.cancelled = true;
    window.clearTimeout(active.startTimer);
    window.clearTimeout(active.frameTimer);
    active.overlay?.remove();
    active = null;
}

function getPreviewCard(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const card = target.closest<HTMLElement>('.card[data-id]');
    if (!card?.dataset.type || !PREVIEW_ITEM_TYPES.includes(card.dataset.type)) return null;
    return card;
}

/** Read through a function so the module state is not narrowed by type checkers */
function getActivePreview(): ActivePreview | null {
    return active;
}

function onPointerOver(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const card = getPreviewCard(e.target);
    const current = getActivePreview();
    if (card && current && current.card === card) return;

    stopPreview();
    if (!card || !supportsHover()) return;

    const preview: ActivePreview = { card, cancelled: false };
    preview.startTimer = window.setTimeout(() => {
        void startPreview(preview);
    }, START_DELAY_MS);
    active = preview;
}

function onPointerOut(e: PointerEvent) {
    if (!active) return;
    const related = e.relatedTarget;
    if (related instanceof Node && active.card.contains(related)) return;
    if (e.target instanceof Node && active.card.contains(e.target)) {
        stopPreview();
    }
}

export function initCardHoverPreview() {
    document.addEventListener('pointerover', onPointerOver, { passive: true });
    document.addEventListener('pointerout', onPointerOut, { passive: true });
    // Stop on any click so navigation or playback never shows a stale preview
    document.addEventListener('pointerdown', stopPreview, { passive: true, capture: true });
    document.addEventListener('visibilitychange', stopPreview);
    window.addEventListener('blur', stopPreview);
}
