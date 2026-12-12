import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import React, { type FC, type SetStateAction, useCallback, useMemo, useState } from 'react';

import { useGetQueryFiltersLegacy } from 'apps/modern/features/libraries/hooks/api/useQueryFiltersLegacy';
import globalize from 'lib/globalize';
import type { LibraryViewSettings, ParentId } from 'types/library';
import type { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

interface QuickSortOption {
    label: string;
    sortBy: ItemSortBy[];
    sortOrder: SortOrder;
}

const QUICK_SORT_OPTIONS: QuickSortOption[] = [
    { label: 'QuickSortNewest', sortBy: [ItemSortBy.DateCreated, ItemSortBy.SortName], sortOrder: SortOrder.Descending },
    { label: 'QuickSortPopular', sortBy: [ItemSortBy.PlayCount, ItemSortBy.SortName], sortOrder: SortOrder.Descending },
    { label: 'QuickSortTopRated', sortBy: [ItemSortBy.CommunityRating, ItemSortBy.SortName], sortOrder: SortOrder.Descending },
    { label: 'QuickSortReleased', sortBy: [ItemSortBy.PremiereDate, ItemSortBy.ProductionYear, ItemSortBy.SortName], sortOrder: SortOrder.Descending },
    { label: 'QuickSortRandom', sortBy: [ItemSortBy.Random], sortOrder: SortOrder.Ascending }
];

type FilterKey = 'Genres' | 'Tags';

interface FilterChip {
    key: FilterKey;
    value: string;
}

interface QuickBrowseBarProps {
    parentId: ParentId;
    itemType: BaseItemKind[];
    libraryViewSettings: LibraryViewSettings;
    setLibraryViewSettings: (action: SetStateAction<LibraryViewSettings>) => void;
}

/**
 * One-click sorting and genre / tag filtering shown above video library grids.
 */
const QuickBrowseBar: FC<QuickBrowseBarProps> = ({
    parentId,
    itemType,
    libraryViewSettings,
    setLibraryViewSettings
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const { data: filters } = useGetQueryFiltersLegacy(parentId, itemType);

    const selectedGenres = libraryViewSettings.Filters?.Genres;
    const selectedTags = libraryViewSettings.Filters?.Tags;

    const isSelected = useCallback((chip: FilterChip) => (
        chip.key === 'Genres' ?
            !!selectedGenres?.includes(chip.value) :
            !!selectedTags?.includes(chip.value)
    ), [selectedGenres, selectedTags]);

    const chips = useMemo(() => {
        const all: FilterChip[] = [
            ...(filters?.Genres ?? []).map(value => ({ key: 'Genres' as const, value })),
            ...(filters?.Tags ?? []).map(value => ({ key: 'Tags' as const, value }))
        ];
        // Keep selected chips at the front so they stay visible when collapsed
        return [
            ...all.filter(isSelected),
            ...all.filter(chip => !isSelected(chip))
        ];
    }, [filters?.Genres, filters?.Tags, isSelected]);

    const toggleFilter = useCallback((chip: FilterChip) => {
        setLibraryViewSettings(prevState => {
            const existing = prevState.Filters?.[chip.key] ?? [];
            const updated = existing.includes(chip.value) ?
                existing.filter(value => value !== chip.value) :
                [...existing, chip.value];

            return {
                ...prevState,
                StartIndex: 0,
                Filters: {
                    ...prevState.Filters,
                    [chip.key]: updated.length ? updated : undefined
                }
            };
        });
    }, [setLibraryViewSettings]);

    const applySort = useCallback((option: QuickSortOption) => {
        setLibraryViewSettings(prevState => ({
            ...prevState,
            StartIndex: 0,
            SortBy: option.sortBy,
            SortOrder: option.sortOrder
        }));
    }, [setLibraryViewSettings]);

    const currentSortBy = libraryViewSettings.SortBy[0];

    return (
        <Box className='padded-left padded-right' sx={{ marginBottom: 1 }}>
            <Stack direction='row' spacing={1} sx={{ overflowX: 'auto', paddingY: 0.5 }}>
                {QUICK_SORT_OPTIONS.map(option => {
                    const isActive = currentSortBy === option.sortBy[0]
                        && (option.sortBy[0] === ItemSortBy.Random || libraryViewSettings.SortOrder === option.sortOrder);
                    return (
                        <Chip
                            key={option.label}
                            label={globalize.translate(option.label)}
                            color={isActive ? 'primary' : 'default'}
                            variant={isActive ? 'filled' : 'outlined'}
                            onClick={() => applySort(option)}
                        />
                    );
                })}
            </Stack>

            {chips.length > 0 && (
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1,
                        marginTop: 0.5
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            flexWrap: isExpanded ? 'wrap' : 'nowrap',
                            overflowX: isExpanded ? 'visible' : 'auto',
                            gap: 1,
                            flexGrow: 1,
                            paddingY: 0.5
                        }}
                    >
                        {chips.map(chip => {
                            const selected = isSelected(chip);
                            return (
                                <Chip
                                    key={`${chip.key}-${chip.value}`}
                                    label={chip.key === 'Tags' ? `#${chip.value}` : chip.value}
                                    size='small'
                                    color={selected ? 'primary' : 'default'}
                                    variant={selected ? 'filled' : 'outlined'}
                                    onClick={() => toggleFilter(chip)}
                                    onDelete={selected ? () => toggleFilter(chip) : undefined}
                                />
                            );
                        })}
                    </Box>
                    <Button
                        size='small'
                        color='inherit'
                        onClick={() => setIsExpanded(value => !value)}
                        sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                    >
                        {globalize.translate(isExpanded ? 'ShowLess' : 'ShowMore')}
                    </Button>
                </Box>
            )}
        </Box>
    );
};

export default QuickBrowseBar;
