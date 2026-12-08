import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import Button from '@mui/material/Button';
import ButtonGroup from '@mui/material/ButtonGroup';
import React, { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import cardBuilder from 'components/cardbuilder/cardBuilder';
import globalize from 'lib/globalize';
import * as userSettings from 'scripts/settings/userSettings';
import type { CardOptions } from 'types/cardOptions';
import 'elements/emby-itemscontainer/emby-itemscontainer';

// The legacy items container web component cannot be rendered by React directly
const ITEMS_CONTAINER_HTML = {
    __html: '<div is="emby-itemscontainer" class="itemsContainer vertical-wrap padded-left padded-right"></div>'
};

interface SearchResultsGridProps {
    title?: string;
    items?: BaseItemDto[];
    cardOptions?: CardOptions;
}

/*
 * Search result section rendered as a paged, wrapping card grid like the library item views
 */
const SearchResultsGrid: FC<SearchResultsGridProps> = ({ title, items = [], cardOptions = {} }) => {
    const sectionRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [startIndex, setStartIndex] = useState(0);

    // Uses the same page size setting as the library views (0 disables paging)
    const pageSize = userSettings.libraryPageSize(undefined) || items.length;
    const total = items.length;
    const isPagingRequired = pageSize < total;

    // Reset to the first page when the results change
    useEffect(() => {
        setStartIndex(0);
    }, [items]);

    const pageItems = useMemo(
        () => items.slice(startIndex, startIndex + pageSize),
        [items, startIndex, pageSize]
    );

    useEffect(() => {
        cardBuilder.buildCards(pageItems, {
            itemsContainer: containerRef.current?.querySelector('.itemsContainer'),
            ...cardOptions
        });
    }, [cardOptions, pageItems]);

    const changePage = useCallback((index: number) => {
        setStartIndex(index);
        sectionRef.current?.scrollIntoView({ block: 'start' });
    }, []);

    const onPreviousPageClick = useCallback(() => {
        changePage(Math.max(0, startIndex - pageSize));
    }, [changePage, startIndex, pageSize]);

    const onNextPageClick = useCallback(() => {
        changePage(startIndex + pageSize);
    }, [changePage, startIndex, pageSize]);

    const pager = isPagingRequired && (
        <div className='flex align-items-center'>
            <span style={{ marginRight: '0.5em' }}>
                {globalize.translate('ListPaging', startIndex + 1, Math.min(startIndex + pageSize, total), total)}
            </span>
            <ButtonGroup color='inherit' variant='text'>
                <Button
                    title={globalize.translate('Previous')}
                    disabled={startIndex === 0}
                    onClick={onPreviousPageClick}
                >
                    <NavigateBeforeIcon />
                </Button>
                <Button
                    title={globalize.translate('Next')}
                    disabled={startIndex + pageSize >= total}
                    onClick={onNextPageClick}
                >
                    <NavigateNextIcon />
                </Button>
            </ButtonGroup>
        </div>
    );

    return (
        <div ref={sectionRef} className='verticalSection'>
            <div
                className='sectionTitleContainer padded-left padded-right flex align-items-center justify-content-space-between'
                style={{ flexWrap: 'wrap' }}
            >
                <h2 className='sectionTitle sectionTitle-cards'>{title}</h2>
                {pager}
            </div>
            <div ref={containerRef} dangerouslySetInnerHTML={ITEMS_CONTAINER_HTML} />
            {isPagingRequired && (
                <div className='padded-left padded-right flex justify-content-flex-end'>
                    {pager}
                </div>
            )}
        </div>
    );
};

export default SearchResultsGrid;
