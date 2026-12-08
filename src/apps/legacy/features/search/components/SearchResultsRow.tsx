import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import React, { type FC, useEffect, useRef } from 'react';

import cardBuilder from 'components/cardbuilder/cardBuilder';
import type { CardOptions } from 'types/cardOptions';
import 'elements/emby-scroller/emby-scroller';
import 'elements/emby-itemscontainer/emby-itemscontainer';

// There seems to be some compatibility issues here between
// React and our legacy web components, so we need to inject
// them as an html string for now =/
const createScroller = ({ title = '' }) => ({
    __html: `<h2 class="sectionTitle sectionTitle-cards focuscontainer-x padded-left padded-right">${title}</h2>
    <div is="emby-scroller" data-horizontal="true" data-centerfocus="card" class="padded-top-focusscale padded-bottom-focusscale">
    <div is="emby-itemscontainer" class="focuscontainer-x itemsContainer scrollSlider"></div>
</div>`
});

// Wrapping grid layout matching the library item views
const createGrid = ({ title = '' }) => ({
    __html: `<h2 class="sectionTitle sectionTitle-cards padded-left padded-right">${title}</h2>
    <div is="emby-itemscontainer" class="itemsContainer vertical-wrap padded-left padded-right"></div>`
});

interface SearchResultsRowProps {
    title?: string;
    items?: BaseItemDto[];
    cardOptions?: CardOptions;
    /** Render the results as a wrapping grid instead of a horizontal scroller. */
    isGrid?: boolean;
}

const SearchResultsRow: FC<SearchResultsRowProps> = ({ title, items = [], cardOptions = {}, isGrid = false }) => {
    const element = useRef<HTMLDivElement>(null);

    useEffect(() => {
        cardBuilder.buildCards(items, {
            itemsContainer: element.current?.querySelector('.itemsContainer'),
            ...cardOptions
        });

        const scrollerEl = element.current?.querySelector('[is="emby-scroller"]') as (HTMLDivElement & { scroller?: { reload: () => void } }) | null;
        scrollerEl?.scroller?.reload();
    }, [cardOptions, items, isGrid]);

    return (
        <div
            ref={element}
            className='verticalSection'
            dangerouslySetInnerHTML={isGrid ? createGrid({ title }) : createScroller({ title })}
        />
    );
};

export default SearchResultsRow;
