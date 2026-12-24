// ==UserScript==

// ----------------------------------- MetaData --------------------------------------

// @name 		SeerrSearch
// @author 		WirlyWirly
// @version     0.4
// @description Create Seerr requests while browsing from a variety of sites

// @icon        https://raw.githubusercontent.com/homarr-labs/dashboard-icons/refs/heads/main/webp/seerr.webp
// @run-at 		document-end

// ----------------------------------- Matches --------------------------------------

// @match   https://anidb.net/anime/*
// @match   https://anilist.co/anime/*
// @match   https://animebytes.tv/torrents.php?id=*
// @match   https://broadcasthe.net/series.php?id=*
// @match   https://hdbits.org/film/info?id=*
// @match   https://letterboxd.com/*
// @match   https://myanimelist.net/anime/*
// @match   https://passthepopcorn.me/torrents.php?id=*
// @match   https://simkl.com/*
// @match   https://tv-vault.me/torrents.php?id=*
// @include /^https://iptorrents\.\w+\/torrent.php\?id=\d+/
// @include /^https://(\w+\.)?imdb\.com\/\w+\/tt\d+/
// @include /^https://(\w+\.)?themoviedb\.org\/(movie|tv)\/.+/
// @include /^https://(\w+\.)?thetvdb\.com\/.+/

// UNIT3D Trackers
// @include /^https://.+\/torrents\/similar\/[\d\.]+/

// ----------------------------------- Permissions --------------------------------------

// @grant   GM_addStyle
// @grant   GM_getResourceText
// @grant   GM_getValue
// @grant   GM_listValues
// @grant   GM_registerMenuCommand
// @grant   GM_setValue
// @grant   GM_xmlhttpRequest

// ----------------------------------- Dependencies --------------------------------------

// @resource    gmcFrameCSS https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/HelperScripts/GMConfig/gmcGlowbug.css
// @resource    animeIDS    https://raw.githubusercontent.com/Kometa-Team/Anime-IDs/refs/heads/master/anime_ids.json

// @require     https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/HelperScripts/GMConfig/gmcExtendedInjections.js
// @require     https://cdn.jsdelivr.net/gh/sizzlemctwizzle/GM_config@43fd0fe4de1166f343883511e53546e87840aeaf/gm_config.js

// ----------------------------------- ScriptLinks --------------------------------------

// @homepage    https://github.com/WirlyWirly/UserScripts/blob/main/Other/SeerrSearch.user.js
// @updateURL   https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Other/SeerrSearch.user.js?raw=true
// @downloadURL https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Other/SeerrSearch.user.js?raw=true

// ==/UserScript==

// This string helps prevent various JavaScript oddities when working with variables
'use strict'

// =================================== GM_CONFIG ======================================

// Initialize GM_config
let configFrame = document.createElement('div')
configFrame.classList.add('gmcFrame')
document.body.appendChild(configFrame)

let reloadWindow = false
GM_config.init({
    'id': 'SeerrSearch',
    'frame': configFrame,
    'title': `
            <div>
                🍿 <a class="headerMainText" href="${GM_info.script.homepage}" target="_blank">SeerrSearch</a>
            </div>

            <div class="headerSubText">
                ★ Hover settings for details ★
            </div>
    `,

    'fields': {

        'seerrURL': {
            'label': 'SeerrURL',
            'type': 'text',
            'title': 'A valid Seerr URL that you are actively logged into in this browser'
        },

        'autoStatus': {
            'label': 'Auto Status',
            'type': 'checkbox',
            'default': true,
            'title': 'Automatically query Seerr to check media status'
        },

    },

    'events': {

        'open': function () {
            // Actions to take When GM_config.open() is called, which in this case is making the GM_config panel presentable...
            // @open

            const gmcFrame = this.frame
            reloadWindow = false

            // Call the helper methods provided by gmcExtendedInjections
            let gmcExtended = new gmcExtendedInjections(this, GM_info)
            gmcExtended.importExportButtons('FilmFancy')
            gmcExtended.scriptVersionLink()
            gmcExtended.frameCleanup()

            // The placeholder text for the seerrURL field
            gmcFrame.querySelector('#SeerrSearch_field_seerrURL').placeholder = 'http://localhost:5055'

        },

        'save': function () {
            // Actions to take when the 'Save' button is clicked

            reloadWindow = true

            this.frame.querySelector('button[id$="_saveBtn"]').innerText = 'Saved'

            // Clear cached data when settings are saved
            GM_listValues().forEach(key => {
                if ( key !== GM_config.id ) {
                    GM_setValue(key, null)
                }
            })

        },

        'close': function () {
            if (reloadWindow) {
                if (this.frame) {
                    window.location.reload()
                } else {
                    setTimeout(() => {
                        window.location.reload()
                    }, 250)
                }
            }
        },

        'reset': function () {
            // Handle reset functionality
            if (typeof resetToDefaults === 'function') {
                resetToDefaults()
            }
        }

    },

    'css': `

        ${GM_getResourceText('gmcFrameCSS')}

        :root {

            /* ---------- UserScript Specific ---------- */
            --fieldGridColumns: 2fr 3fr;
            --fieldGridWidth: 80%;

        }

    `
})

// Register the menu command that will open the GM_config panel
GM_registerMenuCommand('🛠️ Settings', () => {
    GM_config.open()
})

let animeMapper = JSON.parse(GM_getResourceText('animeIDS'))

// Load all saved GM_Config settings
let gmCache = {}
for ( let key of Object.keys(GM_config.fields) ) {
    gmCache[key] = GM_config.get(key)
}

// =================================== STARTUP ======================================

// Check to make sure a SeerURL has been set 
if ( !gmCache.seerrURL ) {
    GM_config.open()
    console.error(`---------- ⚠️ SeerSearch ⚠️ ----------\n\nA SeerrURL, that you are actively logged into from this browser, must be provided in the settings panel`)
    throw new Error('Aborting further SeerSearch execution')
}

// Remove any trailing forward slash from the SeerrURL
gmCache.seerrURL = gmCache.seerrURL.match(/(http.+?)\/?$/)[1]

// All the emojis that may appear on the SeerrSearch button
const emojiRegex = new RegExp('🍿|🕓|ℹ️|❌|✅|☑️', 'g')

// The URL of the page when the script is loaded
let pageURL = document.location.href // Ex: "https://letterboxd.com/film/slumdog-millionaire/"
let pageDomain = document.location.hostname // Ex: "letterboxd.com"
let pagePath = document.location.pathname // Ex: "/film/slumdog-millionaire/"

// The variables that will contain a matched ID
let imdbID, tmdbID, tvdbID, anidbID, malID, anilistID

// =================================== SITE SPECIFIC HANDLING ======================================

if ( pageDomain.match(/anidb/) ) {
    // ---- AniDB ---

    try { anidbID = pagePath.match(/\/anime\/(\d+)/)[1] } catch(error) {}

} else if ( pageDomain.match(/anilist/) ) {
    // ---- AniList ---

    try { anilistID = pagePath.match(/\/anime\/(\d+)/)[1] } catch(error) {}

} else if ( pageDomain.match(/animebytes/) ) {
    // ---- AnimeBytes ---

    try { anidbID = document.querySelector('#content a[href*="anidb.net"]').href.match(/\/anime\/(\d+)/)[1] } catch(error) {}
    try { malID = document.querySelector('#content a[href*="myanimelist.net"]').href.match(/\/anime\/(\d+)/)[1] } catch(error) {}

} else if ( pageDomain.match(/broadcasthe/) ) {
    // ---- BroadcasTheNet ---

    try { imdbID = document.querySelector('.sidebar a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tvdbID = document.querySelector('.sidebar img').src.match(/series\/(\d+)\//)[1] } catch(error) {}

} else if ( pageDomain.match(/hdbits/) ) {
    // ---- HDBits ---

    try { imdbID = document.querySelector('div.film-info a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {}

} else if ( pageDomain.match(/imdb/) ) {
    // ---- IMDB ---

    try { imdbID = pagePath.match(/tt\d+/)[0] } catch(error) {}

} else if ( pageDomain.match(/iptorrents/) ) {
    // ---- IPTorrents ---

    try { imdbID = document.querySelector('#media a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tmdbID = document.querySelector('#media a[href*="themoviedb.org"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

} else if ( pageDomain.match(/letterboxd/) ) {
    // ---- Letterboxd ---

    try { imdbID = document.querySelector('a[data-track-action="IMDb"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tmdbID = document.querySelector('a[data-track-action="TMDB"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

} else if ( pageDomain.match(/themoviedb/) ) {
    // ---- TheMovieDatabase ---

    try { tmdbID = pagePath.match(/\/(movie|tv)\/(\d+)/)[2] } catch(error) {}

} else if ( pageDomain.match(/myanimelist/) ) {
    // ---- MyAnimeList ---

    try { malID = pagePath.match(/\/anime\/(\d+)/)[1] } catch(error) {}

} else if ( pageDomain.match(/passthepopcorn/) ) {
    // ---- PassThePopcorn ---

    try { imdbID = document.querySelector('#imdb-title-link').href.match(/tt\d+/)[0] } catch(error) {}

} else if ( pageDomain.match(/simkl/) ) {
    // ---- Simkl ---

    try { imdbID = document.querySelector('td.SimklTVAboutTabsDetailsLinks a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {} 
    try { tmdbID = document.querySelector('td.SimklTVAboutTabsDetailsLinks a[href*="themoviedb.org"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

} else if ( pageDomain.match(/thetvdb/) ) {
    // ---- TheTVDB ---

    try { imdbID = document.querySelector('a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tmdbID = document.querySelector('a[href*="themoviedb.org"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

    try {

        idIndicatorElement = document.querySelector('#series_basic_info li.list-group-item strong')

        if ( idIndicatorElement.textContent.match(/TheTVDB\.com.+ID/i) ) {
            // An element indicating an ID is available was found

            tvdbID = idIndicatorElement.nextElementSibling.textContent

        }

    } catch(error) {}

} else if ( pageDomain.match(/tv-vault/) ) {
    // ---- TV-Vault ---

    imdbID = document.querySelector('a[href*="imdb.com"]').href.match(/tt\d+/)[0]

} else if ( pagePath.match(/\/torrents\/similar\/\d+/) ) {
    // ---- UNIT3D Tracker ---

    try { imdbID = document.querySelector('li.meta__imdb a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tmdbID = document.querySelector('li.meta__tmdb a[href*="themoviedb.org"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

}

// =================================== ANIME MAPPING ======================================

if ( anidbID || malID || anilistID && !imdbID && !tmdbID && !tvdbID ) {
    // Only a anime ID was parsed, so use the animeMapper to match it to the corresponding tvdbID

    if ( anidbID ) {
        // Map the anime using the anidbID

        try { imdbID = animeMapper[anidbID]['imdb_id'] } catch(error) {}
        try { tvdbID = animeMapper[anidbID]['tvdb_id'] } catch(error) {}

    } else if ( malID ) {
        // Map the anime using the malID

        Object.keys(animeMapper).find(key => {

            try { 

                if ( animeMapper[key]['mal_id'] == malID ) {
                    imdbID = animeMapper[key]['imdb_id']
                    tvdbID = animeMapper[key]['tvdb_id']
                }

            } catch(error) {}

        })

    } else if ( anilistID ) {
        // Map the anime using the anilistID

        Object.keys(animeMapper).find(key => {

            try { 

                if ( animeMapper[key]['anilist_id'] == anilistID ) {
                    imdbID = animeMapper[key]['imdb_id']
                    tvdbID = animeMapper[key]['tvdb_id']
                }

            } catch(error) {}

        })
    }

}

// =================================== MAIN ======================================

if ( typeof imdbID == 'undefined' && typeof tmdbID == 'undefined' && typeof tvdbID == 'undefined' ) {
    // No ID was found, so exit the script and do nothing

    console.info(`---------- ⚠️ SeerSearch ⚠️ ----------\n\nNo IMDB, TMDB, or TVDB ID was detected`)
    return

}


// The floating SeerSearch element
let seerrElement = document.createElement('div')
seerrElement.id = 'seerrSearchButton'
seerrElement.dataset.seerstatus = 'none'

imdbID ? seerrElement.setAttribute('data-imdbid', imdbID) : null
tmdbID ? seerrElement.setAttribute('data-tmdbid', tmdbID) : null
tvdbID ? seerrElement.setAttribute('data-tvdbid', tvdbID) : null


// The Title element
let seerrTitle = document.createElement('div')
seerrTitle.id = 'seerrTitle'
seerrTitle.innerText = '🍿 SeerrSearch'


// The Subtext element
let subtextElement = document.createElement('div')
subtextElement.id = 'seerrSubtext'

// Set Seerr search query
if ( seerrElement.dataset.imdbid ) {
    subtextElement.innerText = `IMDB: ${imdbID}`
    seerrElement.dataset.searchquery = `imdb:${seerrElement.dataset.imdbid}` 

} else if ( seerrElement.dataset.tmdbid ) {
    subtextElement.innerText = `TMDB: ${tmdbID}`
    seerrElement.dataset.searchquery = `tmdb:${seerrElement.dataset.tmdbid}` 

} else if ( seerrElement.dataset.tvdbid ) {
    subtextElement.innerText = `TVDB: ${tvdbID}`
    seerrElement.dataset.searchquery = `tvdb:${seerrElement.dataset.tvdbid}` 
}


document.body.appendChild(seerrElement)
seerrElement.appendChild(seerrTitle)
seerrElement.appendChild(subtextElement)


seerrElement.addEventListener('mouseup', function(event) {
    // The actions to take when the seerrElement is clicked

    if ( event.shiftKey && event.button == 0 ) {
        // Shift-Click: Settings
        GM_config.open()

    } else if ( event.button == 1 ) {
        // Middle-Click: Seerr WebUI

        window.open(`${gmCache.seerrURL}/search?query=${this.dataset.searchquery}`, '_blank').focus()

    } else if ( event.button == 0 ) {
        // Left-Click: Seerr Page | Request

        if ( this.dataset.seerstatus.match(/available|requested/) ) {
            // The media has already been marked as available\requested in Seerr

            window.open(`${gmCache.seerrURL}/${this.dataset.seerrtype}/${this.dataset.seerrid}`, '_blank').focus()

        } else {

            seerrSearch(gmCache.seerrURL, this.dataset.searchquery)

        }

    }

})

// AutoStatus: Query Seerr for the status of the current media
gmCache.autoStatus ? seerrSearch(gmCache.seerrURL, seerrElement.dataset.searchquery, true) : null

// =================================== FUNCTIONS ======================================

function seerrSearch(seerrURL, searchQuery, autoStatusCheck = false) {
    // Search Seerr for a movie\tv and then create a new request if it is a perfect match

    let seerrTitleElement = document.querySelector('#seerrTitle')
    let seerrSubtextElement = document.querySelector('#seerrSubtext')

    autoStatusCheck == false ? replaceEmojis(seerrTitleElement, '🕓') : null

    let seerrApiURL = `${seerrURL}/api/v1/search?query=${encodeURIComponent(searchQuery)}`
    GM_xmlhttpRequest({
        method: 'GET',
        url: seerrApiURL,
        headers: {
            'Accept': 'application/json',
            'Cookie': 'connect.sid=%3Cconnect.sid%3E'
        },
        onload: async function(response) {

            if (response.status == 200) {
                // Search completed successfully

                // Parse the response object into json
                let searchResults = JSON.parse(response.responseText)['results']

                if ( searchResults.length == 1 ) {
                    // Exactly 1 search result

                    let searchItem = searchResults[0]
                    let seerrID = searchItem.id
                    let mediaType = searchItem.mediaType

                    seerrElement.dataset.seerrid = seerrID
                    seerrElement.dataset.seerrtype = mediaType

                    // Check if the media is already requested or available
                    let seerrStatus = false

                    try {

                        searchItem.mediaInfo.serviceUrl ? seerrStatus = 'requested' : null 
                        searchItem.mediaInfo.mediaUrl ? seerrStatus = 'available' : null 

                    } catch(error) {}

                    if ( autoStatusCheck == false && seerrStatus == false ) {
                        // No detected seerrStatus, so query Seerr to create a new request

                        seerRequest(gmCache.seerrURL, seerrID, mediaType)

                    } else if ( seerrStatus == 'requested' ) {
                        // Media is already requested

                        replaceEmojis(seerrTitleElement, '☑️')
                        seerrSubtextElement.innerText = 'Already Requested'
                        seerrTitleElement.parentElement.dataset.seerstatus = 'requested'

                    } else if ( seerrStatus == 'available' ) {
                        // Media is already available

                        if ( mediaType == 'tv' ) {
                            // This is a 'tv' type, so check for partial availability

                            // If this is a 'tv' type, then check for partial availablity. If there are missing seasons, display all seasons and give the user the option to pick which seasons to request

                        }

                        replaceEmojis(seerrTitleElement, '✅')
                        seerrSubtextElement.innerText = 'Available'
                        seerrTitleElement.parentElement.dataset.seerstatus = 'available'

                    }

                } else if ( searchResults.length == 0 ) {
                    //  0 Seerr search results

                    replaceEmojis(seerrTitleElement, 'ℹ️')
                    seerrSubtextElement.innerText = 'No Seerr Results'
                    console.log(response)

                } else if ( searchResults.length > 1 ) {
                    // >1 Seerr search results

                    replaceEmojis(seerrTitleElement, 'ℹ️')
                    seerrSubtextElement.innerText = `>1 Seerr Result [${searchResults.length}]`
                    console.log(response)

                } else {

                    replaceEmojis(seerrTitleElement, '❌')
                    seerrSubtextElement.innerText = 'Console Message'
                    console.log(response)

                }


            } else {
                // Failed\Other

                replaceEmojis(seerrTitleElement, '❌')
                seerrSubtextElement.innerText = 'Console Message'
                console.log(response)

            }

        }
    })

}


function seerRequest(seerrURL, seerrID, mediaType) {
    // Create a Seerr request using the provided data

    let seerrTitleElement = document.querySelector('#seerrTitle')
    let seerrSubtextElement = document.querySelector('#seerrSubtext')

    let requestURL = `${seerrURL}/api/v1/request`

    GM_xmlhttpRequest({
        method: 'POST',
        url: requestURL,
        data: JSON.stringify({
            'mediaId': seerrID,
            'mediaType': mediaType,
        }),
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Cookie': 'connect.sid=%3Cconnect.sid%3E'
        },
        onload: function(response) {
            // ----- Actions to take after the request has completed -----

            let responseJSON = JSON.parse(response.responseText)

            if (response.status == 201) {
                // Success

                replaceEmojis(seerrTitleElement, '☑️')
                seerrSubtextElement.innerText = '★ Requested ★'

            } else {
                // Failed\Other

                replaceEmojis(seerrTitleElement, '❌')
                seerrSubtextElement.innerText = 'Console Message'
                console.log(response)

            }

        }
    })

}


function replaceEmojis(targetElement, newEmoji) {
    // Replace the emojis of the targetElement with the newEmoji

    // Replace all emojis in the targetElement with the newEmoji
    targetElement.textContent = targetElement.textContent.replace(emojiRegex, newEmoji)

}


// =================================== CSS ======================================

GM_addStyle(`

#seerrSearchButton {
    backdrop-filter: blur(4px);
    background: #4C366B99;
    border-radius: 99px;
    border: 2px dashed #CDA9FF99;
    bottom: 1rem;
    box-shadow: 0px 0px 15px #8B4AA48A;
    color: #D6BBFF;
    cursor: pointer;
    font-family: 'Roboto Condensed', tahoma, arial;
    font-size: 18px;
    font-weight: bold;
    left: 1rem;
    line-height: 1.75;
    max-height: unset;
    max-width: 190px;
    overflow: auto auto;
    padding: 10px 0px;
    position: fixed;
    text-align: center;
    width: 170px;
    z-index: 3333;

    &:hover {
        animation: jellyEffect 500ms;
    }

    #seerrSubtext {
        font-size: 12px;
        font-weight: normal;
    }
}

@keyframes jellyEffect {

  0%,
  100% {
    transform: scale(1, 1);
  }

  25% {
    transform: scale(0.9, 1.1);
  }

  50% {
    transform: scale(1.1, 0.9);
  }

  75% {
    transform: scale(0.95, 1.05);
  }

}

`)
