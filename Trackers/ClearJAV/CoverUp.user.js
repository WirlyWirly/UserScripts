// ==UserScript==

// ----------------------------------- MetaData --------------------------------------

// @name        CLEAR - 🌸 CoverUp!
// @author      WirlyWirly
// @version     2.0
// @homepage    https://github.com/WirlyWirly/UserScripts/blob/main/Trackers/ClearJAV/CoverUp.user.js
// @description Cover up low resolution posters with higher resolution covers!
//              Written in ✏️ NeoVim and tested on 🐺 LibreWolf via 🐵 Violentmonkey

// @namespace   https://github.com/WirlyWirly
// @icon        https://clearjav.com/favicon.ico
// @run-at      document-end
// @grant       GM_addStyle

// ----------------------------------- Matches --------------------------------------

// @match   https://clearjav.com/
// @match   https://clearjav.com/torrents*
// @exclude https://clearjav.com/torrents/*

// ----------------------------------- Script Links --------------------------------------

// @updateURL   https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Trackers/ClearJAV/CoverUp.user.js
// @downloadURL https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Trackers/ClearJAV/CoverUp.user.js

// ==/UserScript==

// If CoverCards should be enabled by default when the search page is loaded
let autoCoverCards = false // Default: false

// The dimensions of the CoverCards (Default is for Ultrawide @ 3440x1440)
let cardWidthMinimum = '420px' // Default: 420px
let cardCoverImgHeight = '349px' // Default: 349px

// If the display has a pixel width smaller than this, assume it's a mobile device
let mobileScreenWidthThreshold = 500

// If the device is determined to be a mobile, use these dimensions for the CoverCards
let mobileCardWidthMinimum = '295px' // Default: 295px
let mobileCardCoverImgHeight = '240px' // Default: 240px


// =================================== CODE ======================================

// This string helps prevent various JavaScript oddities when working with variables
'use strict'

// The URL path of the current page, used to determine what page this is and how to proceed
const pagePath = document.location.pathname

// CoverCardButton global element
let coverCardsButton = document.createElement('div')

// The MutationObserver global variables
let target, config

if ( pagePath.match(/\/$/) ) {
    // ---------- Homepage ----------

    target = document.querySelector('section.panelV2.cj-home-section--top-torrents div.data-table-wrapper tbody')
    config = { childList: true }

    // The initial page load does not require a MutationObserver, so call homepageCoverUp()
    homepageCoverUp()

    // The MutationObserver that will monitor changes and call homepageCoverUp()
    let observer = new MutationObserver(homepageCoverUp)
    observer.observe(target, config)

} else if ( pagePath.match(/\/torrents/) ) {
    // ---------- Search Page ----------

    // Style the CoverCards button
    coverCardsButton.title = 'Click to Enable CoverCards'
    coverCardsButton.textContent = '🌸 CoverCards'
    coverCardsButton.classList.add('coverup_button')

    if ( autoCoverCards == true ) {
        // AutoCoverCards is enabled, so style the button accordingly
        coverCardsButton.classList.add('coverCardsView')
        coverCardsButton.title = 'Click to Disable CoverCards'
    }

    if ( window.screen.availWidth < mobileScreenWidthThreshold ) {
        // SmallWidthScreen, likely a mobile, so adjust CoverCards accordingly
        cardWidthMinimum = mobileCardWidthMinimum
        cardCoverImgHeight = mobileCardCoverImgHeight
        coverCardsButton.textContent = '🌸'
    }

    coverCardsButton.addEventListener('mouseup', function(event) {
        // The actions to take when the CoverCard button is clicked

        if ( document.querySelector('div.torrent-search--card__results[data-coverup_covercards]') && event.button == 0 ) {
            // This is already the CoverCards view

            if ( autoCoverCards == true ) {
                // Disable autoCoverCards
                autoCoverCards = false

                this.title = 'Click to Enable CoverCards'
                this.classList.remove('coverCardsView')

            } else {
                // Enable autoCoverCards
                autoCoverCards = true
                this.title = 'Click to Disable CoverCards'
                this.classList.add('coverCardsView')
            }

        } else if ( event.button == 0 ) {
            // This is NOT the CoverCards view, so call CoverCards() and enable autoCoverCards
            CoverCards()
            autoCoverCards = true
            this.title = 'Click to Disable CoverCards'
            this.classList.add('coverCardsView')
        }

    })

    // Insert the CoverCards Button after the 'ClearJAV' logo
    document.querySelector('a.top-nav__branding').insertAdjacentElement('afterend', coverCardsButton)

    // The MutationObserver target and config, used for handling pagination
    target = document.querySelector('section.torrent-search__results')
    config = { childList: true, subtree: true }

    // The initial page load does not require a MutationObserver, so call searchpageCoverUp()
    searchpageCoverUp()

    // The MutationObserver that will monitor changes and call searchpageCoverUp()
    let observer = new MutationObserver(searchpageCoverUp)
    observer.observe(target, config)

}


// =================================== FUNCTIONS ======================================

function homepageCoverUp() {
    // Homepage: Swap poster images for Cover images

    // --- List View ---
    let allListViewRows = target.querySelectorAll('tr:not([data-coverup_done="true"])')
    if ( allListViewRows ) {
        for ( let tableRow of allListViewRows ) {
            // For each tableRow (torrent), replace the Poster image with the Hover Cover

            let coverURL = tableRow.querySelector('div.torrent-search--hover__info img').src
            let posterElement = tableRow.querySelector('img.torrent-search--list__poster-img')
            let posterHoverElement = tableRow.querySelector('div.meta__poster-popup img')

            posterElement.src = coverURL
            posterHoverElement.src = coverURL

            tableRow.setAttribute('data-coverup_done', 'true')

        }
    }
}


function searchpageCoverUp() {
    // Searchpage: Swap poster images for Cover images (+ enable CoverCards)

    // --- List View ---
    let allListViewRows = target.querySelectorAll('div.torrent-search--list__results tbody > tr:not([data-coverup_done="true"])')
    if ( allListViewRows.length > 0 ) {
        coverCardsButton.style.display = 'block'

        for ( let tableRow of allListViewRows ) {
            // For each tableRow (torrent), replace the Poster image with the Hover Cover

            let coverURL, posterElement, posterHoverElement
            try {
                coverURL = tableRow.querySelector('div.torrent-search--hover__info img').src
            } catch(error) {
                // This torrent has no cover image, so use a placeholder
                coverURL = 'https://clearjav.com/logo.png'
            }
            posterElement = tableRow.querySelector('img.torrent-search--list__poster-img')
            posterHoverElement = tableRow.querySelector('div.meta__poster-popup img')

            posterElement.src = coverURL
            posterHoverElement.src = coverURL

            tableRow.setAttribute('data-coverup_done', 'true')
        }

        // If autoCoverCards is enabled, call CoverCards()
        autoCoverCards == true ? CoverCards() : document.querySelector('main.page__torrent--index').style.margin = ''


    }

    // --- Grouped View ---
    let allGroupedViewArticles = target.querySelectorAll('div.torrent-search--grouped__results article:not([data-coverup_done="true"])')
    if ( allGroupedViewArticles.length > 0 ) {
        coverCardsButton.style.display = 'none'
        for ( let article of allGroupedViewArticles ) {
            // For each Article (torrent), replace the Poster image with the Hover Cover

            let coverURL = article.querySelector('div.torrent-search--hover__info img').src
            let posterElement = article.querySelector('a.torrent-search--grouped__poster img')

            posterElement.src = coverURL

            article.setAttribute('data-coverup_done', 'true')
        }
    }

    // --- Card View ---
    let cardView = target.querySelector('div.torrent-search--card__results:not([data-coverup_covercards="true"])')
    if ( cardView ) {
        // This is the sites built-in CardView (not the CoverCards view)
        coverCardsButton.style.display = 'none'
    }

    // --- Poster View ---
    let posterView = target.querySelector('div.torrent-search--poster__results')
    if ( posterView ) {
        coverCardsButton.style.display = 'none'
    }

}


function CoverCards() {
    // Convert the List view into a Card type view

    let listViewElement = document.querySelector('div.torrent-search--list__results')

    // The listViewElement is null, probably already having been removed in a previous call
    if ( listViewElement == null ) { return }

    // Edit margins so cover cards span entire view-width
    document.querySelector('main.page__torrent--index').style.margin = '0 1vw'
    document.querySelector('div.torrent-search__component').style.margin = 'unset'

    document.querySelector('section.torrent-search__results').style.width = '100%'
    document.querySelector('section.torrent-search__results').style.maxWidth = 'unset'


    let allListViewRows = listViewElement.querySelectorAll('tbody > tr:not([data-coverup_covercards="true"])')
    if ( allListViewRows ) {

        // The element that will hold all the torrent <article> elements
        let articlesHolder = document.createElement('div')
        articlesHolder.id = 'coverCardsView'
        articlesHolder.className = 'panel__body torrent-search--card__results'
        articlesHolder.setAttribute('data-coverup_covercards', 'true')

        for ( let tableRow of allListViewRows ) {
            // For each tableRow (torrent), create and populate a <article> element based on the CardsView

            let torrentId = tableRow.querySelector('a[href^="https://clearjav.com/torrents/download/"]').href.match(/\/download\/(\d+)/)[1]
            let moviesId = tableRow.querySelector('a[href^="https://clearjav.com/movies/"]').href.match(/\/movies\/(\d+)/)[1]

            let torrentResolution = tableRow.querySelector('td.torrent-search--list__format .torrent-search--list__resolution').innerText
            let torrentSource = tableRow.querySelector('td.torrent-search--list__format .torrent-search--list__type').innerText
            let torrentSize = tableRow.querySelector('td.torrent-search--list__size').innerText

            let seederCount = tableRow.querySelector('td.torrent-search--list__seeders').innerText

            let leecherCount = tableRow.querySelector('td.torrent-search--list__leechers').innerText
            let completedCount = tableRow.querySelector('td.torrent-search--list__completed').innerText

            let coverURL
            try {
                coverURL = tableRow.querySelector('div.torrent-search--hover__info img').src
            } catch(error) {
                // This torrent has no cover image, so use a placeholder
                coverURL = 'https://clearjav.com/logo.png'
            }

            let torrentTitle = tableRow.querySelector('div.torrent-search--list__name div.video-title').innerText
            let uploaderElement = tableRow.querySelector('span.torrent-search--list__uploader > a')
            uploaderElement != null ? uploaderElement = uploaderElement.outerHTML : uploaderElement = `<span class="user-tag fas fa-eye-slash torrent-search--list__uploader"> (Anonymous) </span>`

            let torrentAgeElement = tableRow.querySelector('td.torrent-search--list__age > time').outerHTML
            let bookmarkElement = tableRow.querySelector('button[x-data^="bookmark"]').outerHTML

            let coverCardElement = document.createElement('article')
            coverCardElement.className = 'torrent-card'
            coverCardElement.innerHTML = `
<header class="torrent-card__header">
    <div class="torrent-card__left-header">
        <span class="torrent-card__resolution">
            🖥️ ${torrentResolution}
        </span>
        <span class="torrent-card__meta-separator">★</span>
        <span class="torrent-card__type">${torrentSource}</span>
        <span class="torrent-card__meta-separator">★</span>
        <span class="torrent-card__size">${torrentSize}</span>
        <span class="torrent-card__meta-separator">★</span>
        <span class="torrent-card__age">${torrentAgeElement}</span>
    </div>
    <div class="torrent-card__right-header">
        <a class="torrent-card__seeds torrent__seeder-count ${tableRow.querySelector('td.torrent-activity-indicator--seeding') ? 'torrent-activity-indicator--seeding' : null }" href="https://clearjav.com/torrents/${torrentId}/peers">
            <i class="fas fa-arrow-up"></i>
            ${seederCount}
        </a>
        <span class="torrent-card__meta-separator">•</span>
        <a class="torrent-card__leeches torrent__leecher-count" href="https://clearjav.com/torrents/${torrentId}/peers">
            <i class="fas fa-arrow-down"></i>
            ${leecherCount}
        </a>
        <span class="torrent-card__meta-separator">•</span>
        <a class="torrent-card__completed torrent__times-completed-count ${tableRow.querySelector('td.torrent-activity-indicator--completed') ? 'torrent-activity-indicator--completed' : null }" href="https://clearjav.com/torrents/${torrentId}/history">
            <i class="fas fa-check"></i>
            ${completedCount}
        </a>
    </div>
</header>
<aside class="torrent-card__aside" style="background-image: url('${coverURL}');">
    <a class="torrent-card__similar-link" href="https://clearjav.com/torrents/${torrentId}">
        <figure class="torrent-card__figure">
            <img class="torrent-card__image" src="${coverURL}" alt="Similar Torrents" loading="lazy">
        </figure>
    </a>
</aside>
<div class="torrent-card__body">
    <h2 class="torrent-card__title" title="${torrentTitle}">
        <a class="torrent-card__link max-2-lines" href="https://clearjav.com/torrents/${torrentId}">
            ${torrentTitle}
        </a>
    </h2>

        </div>
<footer class="torrent-card__footer">
    <div class="torrent-card__left-footer">
        <address class="torrent-card__uploader">
            <span class="user-tag" style="background-image: none;">
                ${uploaderElement}
            </span>
        </address>
        ${tableRow.querySelector('span.torrent-icons').outerHTML}
    </div>
    <div class="torrent-card__right-footer">
                        ${bookmarkElement}
                        <a class="form__standard-icon-button" href="https://clearjav.com/torrents/download/${torrentId}">
                <i class="fas fa-download"></i>
            </a>
                </div>
</footer>
`

            articlesHolder.appendChild(coverCardElement)

            tableRow.setAttribute('data-coverup_covercards', 'true')

        }

        // Insert the new articles and remove the table rows
        listViewElement.insertAdjacentElement('beforebegin', articlesHolder)
        listViewElement.remove()

    }

}


if ( pagePath.match(/\/torrents/) ) {
    // Apply the styles of the CoverCards button and the coverCards themselves

    GM_addStyle(`

        /* --- CoverCards Button --- */

        div.top-nav__left {
            column-gap: 15px;
        }

        .coverup_button {
            background: #153245;
            border-radius: 5px;
            border: #B6D3E7 solid 1px;
            color: #B6D3E7;
            cursor: pointer;
            display: block;
            font-size: 100%;
            font-weight: Bold;
            padding: 3px 5px;
        }

        .coverup_button:hover {
            box-shadow: 0px 0px 15px #153245;
            text-shadow: 0px 0px 1px #000000, 0px 0px 5px #B6D3E7 !important;
        }

        .coverup_button.coverCardsView {
            background: #5e2247;
            border: rgb(231, 182, 214) solid 1px;
            color: rgb(231, 182, 214);
        }

        .coverup_button.coverCardsView:hover {
            box-shadow: 0px 0px 15px #5e2247;
            text-shadow: 0px 0px 1px #000000, 0px 0px 5px rgb(231, 182, 214) !important;
        }

        /* --- CoverCards View --- */

        #coverCardsView {
            grid-gap: 1rem;
            grid-template-columns: repeat(auto-fit,minmax(${cardWidthMinimum}, 1fr));

            article.torrent-card {
                aspect-ratio: unset;
                min-width: ${cardWidthMinimum};
                border-radius: 8px;
                display: grid;
                height: unset;
                grid-template-rows: 40px ${cardCoverImgHeight} 60px 40px;
                grid-template-areas: "meta meta" "cover cover" "title title" "buttons buttons";

                &:hover {

                    .torrent-card__image {
                        transform: unset;
                    }

                }

                header {
                    grid-area: meta;

                }

                aside {
                    grid-area: cover;
                    z-index: 2;
                }

                div.torrent-card__body {
                    grid-area: title;
                    align-self: auto;
                    
                    a {
                        display: -webkit-box;
                        -webkit-line-clamp: 2;
                        -webkit-box-orient: vertical;
                    }
                }

                footer {
                    grid-area: buttons;
                }

                .torrent-card__meta-separator {
                    display: inline;
                }

                .torrent-card__left-header > *, .torrent-card__right-header, .torrent-card__body, .torrent-card__footer {
                    opacity: unset !important;
                }

                aside.torrent-card__aside {
                    background-size: 100% 100%;
                }

                aside.torrent-card__aside .torrent-card__image {
                    object-fit: contain;
                }

                figure.torrent-card__figure {
                    width: unset;
                    height: ${cardCoverImgHeight};
                    backdrop-filter: blur(20px)
                }

                div.torrent-card__body {
                    padding: 13px 13px;
                }

                h2.torrent-card__title a {
                    font-size: 16px;
                    font-weight: 600;
                    color: var(--cj-cover-muted);
                    text-decoration: none;
                    
                    &:hover {
                        color: var(--cj-accent);
                    }

                }

                span.torrent-card__resolution {
                    font-weight: bold;
                    color: rgb(100, 196, 218);
                }


                span.torrent-card__type {
                    font-weight: bold;
                    color: rgb(122, 218, 100);
                }

                span.torrent-card__size {
                    font-weight: bold;
                    color: rgb(226, 101, 101);
                }

            }

        }

    `)

}
