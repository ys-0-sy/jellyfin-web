import React, { type FC } from 'react';
import { useSearchItems } from '../api/useSearchItems';
import globalize from 'lib/globalize';
import Loading from 'components/loading/LoadingComponent';
import SearchResultsGrid from './SearchResultsGrid';
import SearchResultsRow from './SearchResultsRow';
import { CardShape } from 'components/cardbuilder/utils/shape';
import layoutManager from 'components/layoutManager';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { Section } from '../types';
import { Link } from 'react-router-dom';
import type { CardOptions } from 'types/cardOptions';

// Overflow shapes are sized for horizontal scrollers, so map them to their grid equivalents
const GRID_SHAPES: Partial<Record<CardShape, CardShape>> = {
    [CardShape.AutoOverflow]: CardShape.Auto,
    [CardShape.BackdropOverflow]: CardShape.Backdrop,
    [CardShape.PortraitOverflow]: CardShape.Portrait,
    [CardShape.SquareOverflow]: CardShape.Square
};

const toGridShape = (shape?: CardShape) => (shape && GRID_SHAPES[shape]) || shape;

interface SearchResultsProps {
    parentId?: string;
    collectionType?: CollectionType;
    query?: string;
}

/*
 * React component to display search result rows for global search and library view search
 */
const SearchResults: FC<SearchResultsProps> = ({
    parentId,
    collectionType,
    query
}) => {
    const { data, isPending } = useSearchItems(parentId, collectionType, query?.trim());

    if (isPending) return <Loading />;

    if (!data?.length) {
        return (
            <div className='noItemsMessage centerMessage'>
                {globalize.translate('SearchResultsEmpty', query)}
                {collectionType && (
                    <div>
                        <Link
                            className='emby-button'
                            to={`/search?query=${encodeURIComponent(query || '')}`}
                        >{globalize.translate('RetryWithGlobalSearch')}</Link>
                    </div>
                )}
            </div>
        );
    }

    // The TV layout relies on horizontal rows for focus navigation
    const isGrid = !layoutManager.tv;

    const renderSection = (section: Section, index: number) => {
        const cardOptions: CardOptions = {
            shape: CardShape.AutoOverflow,
            scalable: true,
            showTitle: true,
            overlayText: false,
            centerText: true,
            allowBottomPadding: false,
            ...section.cardOptions
        };

        if (isGrid) {
            cardOptions.shape = toGridShape(cardOptions.shape);

            return (
                <SearchResultsGrid
                    key={`${section.title}-${index}`}
                    title={globalize.translate(section.title)}
                    items={section.items}
                    cardOptions={cardOptions}
                />
            );
        }

        return (
            <SearchResultsRow
                key={`${section.title}-${index}`}
                title={globalize.translate(section.title)}
                items={section.items}
                cardOptions={cardOptions}
            />
        );
    };

    return (
        <div className={'searchResults padded-top padded-bottom-page'}>
            {data.map((section, index) => renderSection(section, index))}
        </div>
    );
};

export default SearchResults;
