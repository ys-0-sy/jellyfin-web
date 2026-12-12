
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';

import { type ParentId, ViewMode, type LibraryViewSettings } from 'types/library';
import { LibraryTab } from 'types/libraryTab';

/** Video views that default to a newest-first grid of landscape thumbnails */
export const VIDEO_BROWSE_VIEWS = [
    LibraryTab.Movies,
    LibraryTab.Videos,
    LibraryTab.MusicVideos
];

export const getDefaultSortBy = (viewType: LibraryTab): ItemSortBy[] => {
    if (viewType === LibraryTab.Episodes) {
        return [ItemSortBy.SeriesSortName];
    }

    if (VIDEO_BROWSE_VIEWS.includes(viewType)) {
        return [ItemSortBy.DateCreated, ItemSortBy.SortName];
    }

    return [ItemSortBy.SortName];
};

export const getDefaultLibraryViewSettings = (viewType: LibraryTab): LibraryViewSettings => {
    return {
        ShowTitle: true,
        ShowYear: true,
        ViewMode: viewType === LibraryTab.Songs ? ViewMode.ListView : ViewMode.GridView,
        ImageType: (viewType === LibraryTab.Studios || VIDEO_BROWSE_VIEWS.includes(viewType)) ? ImageType.Thumb : ImageType.Primary,
        CardLayout: false,
        SortBy: getDefaultSortBy(viewType),
        SortOrder: VIDEO_BROWSE_VIEWS.includes(viewType) ? SortOrder.Descending : SortOrder.Ascending,
        StartIndex: 0
    };
};

export const getSettingsKey = (viewType: LibraryTab, parentId: ParentId) => {
    return `${viewType} - ${parentId}`;
};
