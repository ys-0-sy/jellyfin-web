import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';

export const QUERY_OPTIONS = {
    // Fetch enough results for the paged search grid
    limit: 800,
    fields: [
        ItemFields.PrimaryImageAspectRatio,
        ItemFields.CanDelete,
        ItemFields.MediaSourceCount
    ],
    enableTotalRecordCount: false,
    imageTypeLimit: 1
};
