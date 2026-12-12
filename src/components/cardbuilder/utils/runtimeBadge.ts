import datetime from 'scripts/datetime';
import type { ItemDto } from 'types/base/models/item-dto';

/** Item types that show their runtime on the card image. */
const RUNTIME_BADGE_TYPES = ['Movie', 'Episode', 'Video', 'MusicVideo', 'Trailer'];

/**
 * Text for the runtime badge of a video card, such as "1:52:03",
 * or undefined when the item is not a video or has no known runtime.
 */
export function getRuntimeBadgeText(item: Pick<ItemDto, 'Type' | 'RunTimeTicks'>): string | undefined {
    if (!item.Type || !RUNTIME_BADGE_TYPES.includes(item.Type) || !item.RunTimeTicks) {
        return undefined;
    }

    return datetime.getDisplayRunningTime(item.RunTimeTicks);
}
