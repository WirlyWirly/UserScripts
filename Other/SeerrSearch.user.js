// ==UserScript==

// ----------------------------------- MetaData --------------------------------------

// @name 		SeerrSearch
// @author 		WirlyWirly
// @version     0.3
// @description A one-click button to create Seerr requests from a variety of sites

// @icon        https://raw.githubusercontent.com/homarr-labs/dashboard-icons/refs/heads/main/webp/seerr.webp
// @run-at 		document-end

// ----------------------------------- Matches --------------------------------------

// @match   https://broadcasthe.net/series.php?id=*
// @match   https://hdbits.org/film/info?id=*
// @match   https://letterboxd.com/*
// @match   https://passthepopcorn.me/torrents.php?id=*
// @match   https://simkl.com/*
// @include /^https://(\w+\.)?imdb\.com\/\w+\/tt\d+/
// @include /^https://(\w+\.)?themoviedb\.org\/(movie|tv)\/.+/
// @include /^https://(\w+\.)?thetvdb\.com\/.+/

// ----------------------------------- Permissions --------------------------------------

// @grant   GM_addStyle
// @grant   GM_getResourceText
// @grant   GM_getValue
// @grant   GM_listValues
// @grant   GM_registerMenuCommand
// @grant   GM_setValue
// @grant   GM_xmlhttpRequest

// ----------------------------------- Dependencies --------------------------------------

// @resource    gmcFrameCSS https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/HelperScripts/GMConfig/gmcGlowbug.css?raw=true

// @require     https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/HelperScripts/GMConfig/gmcExtendedInjections.js
// @require     https://cdn.jsdelivr.net/gh/sizzlemctwizzle/GM_config@43fd0fe4de1166f343883511e53546e87840aeaf/gm_config.js

// ----------------------------------- ScriptLinks --------------------------------------

// @homepage    https://github.com/WirlyWirly/UserScripts/blob/main/Other/SeerrSearch.user.js
// @updateURL   https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Other/SeerrSearch.user.js?raw=true
// @downloadURL https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Other/SeerrSearch.user.js?raw=true

// ==/UserScript==

// This string helps prevent various JavaScript oddities when working with variables
'use strict'

// =================================== GM_CONFIG======================================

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
            --fieldGridColumns: 1fr 3fr;
            --fieldGridWidth: 80%;

        }

    `
})

// Register the menu command that will open the GM_config panel
GM_registerMenuCommand('🛠️ Settings', () => {
    GM_config.open()
})


// Load all saved GM_Config settings
let gmCache = {}
for ( let key of Object.keys(GM_config.fields) ) {
    gmCache[key] = GM_config.get(key)
}

// =================================== STARTUP ======================================

// Check to make sure a SeerURL has been set 
if ( !gmCache.seerrURL ) {
    GM_config.open()
    console.error(`---------- ⚠️ SeerSearch ⚠️ ----------\n\nNo SeerrURL has been set in the settings panel`)
    throw new Error('Aborting further SeerSearch execution')
}


// Remove any trailing forward slash from the SeerrURL
gmCache.seerrURL = gmCache.seerrURL.match(/(http.+?)\/?$/)[1]

// All the emojis that may appear on the SeerrSearch button
const emojiRegex = new RegExp('🍿|🕓|❌|ℹ️|☑️', 'g')

// The data needed to perform a Seerr request
let imdbID, tmdbID, tvdbID

// The URL of the page when loaded
let pageURL = document.location.hostname
let pagePath = document.location.pathname

// =================================== SITE SPECIFIC HANDLING ======================================

if ( pageURL.match(/broadcasthe/) ) {
    // ---- BroadcasTheNet ---

    try { imdbID = document.querySelector('.sidebar a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tvdbID = document.querySelector('.sidebar img').src.match(/series\/(\d+)\//)[1] } catch(error) {}

} else if ( pageURL.match(/imdb/) ) {
    // ---- IMDB ---

    imdbID = pagePath.match(/tt\d+/)[0]

} else if ( pageURL.match(/hdbits/) ) {
    // ---- HDBits ---

    imdbID = document.querySelector('div.film-info a[href*="imdb.com"]').href.match(/tt\d+/)[0]

} else if ( pageURL.match(/themoviedb/) ) {
    // ---- TheMovieDatabase ---

    try { tmdbID = pagePath.match(/\/(movie|tv)\/(\d+)/)[2] } catch(error) {}

} else if ( pageURL.match(/letterboxd/) ) {
    // ---- Letterboxd ---

    try { imdbID = document.querySelector('a[data-track-action="IMDb"]').href.match(/tt\d+/)[0] } catch(error) {}
    try { tmdbID = document.querySelector('a[data-track-action="TMDB"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

} else if ( pageURL.match(/passthepopcorn/) ) {
    // ---- PassThePopcorn ---

    imdbID = document.querySelector('#imdb-title-link').href.match(/tt\d+/)[0]

} else if ( pageURL.match(/simkl/) ) {
    // ---- Simkl ---

    try { imdbID = document.querySelector('td.SimklTVAboutTabsDetailsLinks a[href*="imdb.com"]').href.match(/tt\d+/)[0] } catch(error) {} 
    try { tmdbID = document.querySelector('td.SimklTVAboutTabsDetailsLinks a[href*="themoviedb.org"]').href.match(/\/(\d+)\/?$/)[1] } catch(error) {}

} else if ( pageURL.match(/thetvdb/) ) {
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

}


// =================================== MAIN ======================================

if ( typeof imdbID == 'undefined' && typeof tmdbID == 'undefined' && typeof tvdbID == 'undefined' ) {
    // No ID was found, so exit the script and do nothing

    console.info(`---------- ⚠️ SeerSearch ⚠️ ----------\n\nNo IMDB, TMDB, or TVDB number was matched`)
    throw new Error('Aborting further SeerSearch execution')

}

// Generate the SeerrSearch button
let seerrElement = document.createElement('div')
seerrElement.id = 'seerrSearchButton'

imdbID ? seerrElement.setAttribute('data-imdbid', imdbID) : null
tmdbID ? seerrElement.setAttribute('data-tmdbid', tmdbID) : null
tvdbID ? seerrElement.setAttribute('data-tvdbid', tvdbID) : null

// The text title element
let seerrTitle = document.createElement('div')
seerrTitle.id = 'seerrTitle'
seerrTitle.innerText = '🍿 SeerrSearch'

// The ID element
let idContainer = document.createElement('div')
idContainer.id = 'seerrSearchId'

seerrElement.dataset.tvdbid ? idContainer.innerText = `TVDB: ${tvdbID}` : null
seerrElement.dataset.tmdbid ? idContainer.innerText = `TMDB: ${tmdbID}` : null
seerrElement.dataset.imdbid ? idContainer.innerText = `IMDB: ${imdbID}` : null

seerrElement.appendChild(seerrTitle)
seerrElement.appendChild(idContainer)

seerrElement.addEventListener('mouseup', function(event) {
    // The actions to take when the seerrElement is clicked

    let searchQuery
    if ( seerrElement.dataset.imdbid ) {
        // A imdbID was matched
        searchQuery = `imdb:${imdbID}`
    } else if ( seerrElement.dataset.tmdbid ) {
        // A tmdbID was matched
        searchQuery = `tmdb:${tmdbID}`
    } else if ( seerrElement.dataset.tvdbid ) {
        // A tvdbID was matched
        searchQuery = `tvdb:${tvdbID}`
    }

    if ( event.shiftKey && event.button == 0 ) {
        // Shift-Click: Settings
        GM_config.open()

    } else if ( event.button == 1 ) {
        // Middle-Click: Seerr WebUI

        window.open(`${gmCache.seerrURL}/search?query=${searchQuery}`, '_blank').focus()

    } else if ( event.button == 0 ) {
        // Left-Click: Request

        seerrSearch(gmCache.seerrURL, searchQuery)

    }

})

document.body.appendChild(seerrElement)


// =================================== FUNCTIONS ======================================

function seerrSearch(seerrURL, searchQuery) {
    // Search Seerr for a movie\tv and then create a new request if it is a perfect match

    let seerrTitleElement = document.querySelector('#seerrTitle')
    replaceEmojis(seerrTitleElement, '🕓')

    let searchURL = `${seerrURL}/api/v1/search?query=${encodeURIComponent(searchQuery)}`

    GM_xmlhttpRequest({
        method: 'GET',
        url: searchURL,
        headers: {
            'Accept': 'application/json',
            'Cookie': 'connect.sid=%3Cconnect.sid%3E'
        },
        onload: async function(response) {

            if (response.status == 200) {
                // Success

                // Parse the response object into json
                let searchResults = JSON.parse(response.responseText)['results']

                if ( searchResults.length == 1 ) {
                    // There was exactly 1 search result, so create a Seerr request

                    let searchItem = searchResults[0]
                    let seerrID = searchItem.id
                    let mediaType = searchItem.mediaType

                    // Check if the media is already requested or available
                    let mediaStatus = false

                    try {

                        searchItem.mediaInfo.serviceUrl ? mediaStatus = 'requested' : null 
                        searchItem.mediaInfo.mediaUrl ? mediaStatus = 'available' : null 

                    } catch(error) {}

                    if ( mediaStatus == false ) {
                        // No detected mediaStatus, so query Seerr to create a new request

                        seerRequest(gmCache.seerrURL, seerrID, mediaType)

                    } else if ( mediaStatus == 'requested' ) {
                        // Media is already requested

                        replaceEmojis(seerrTitleElement, 'ℹ️')
                        idContainer.innerText = 'Already Requested'

                    } else if ( mediaStatus == 'available' ) {
                        // Media is already available

                        if ( mediaType == 'tv' ) {
                            // This is a 'tv' type, so check for partial availability

                            // If this is a 'tv' type, then check for partial availablity. If there are missing seasons, display all seasons and give the user the option to pick which seasons to request

                        }

                        replaceEmojis(seerrTitleElement, 'ℹ️')
                        idContainer.innerText = 'Already Available'

                    }

                } else {
                    // There was more than 1 search result, so do nothing

                    replaceEmojis(seerrTitleElement, '❌')
                    console.log(response)

                }


            } else {
                // Failed\Other

                replaceEmojis(seerrTitleElement, '❌')
                console.log(response)

            }

        }
    })

}


function seerRequest(seerrURL, seerrID, mediaType) {
    // Create a Seerr request using the provided data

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
            let seerrTitleElement = document.querySelector('#seerrTitle')

            if (response.status == 201) {
                // Success

                replaceEmojis(seerrTitleElement, '☑️')

            } else {
                // Failed\Other

                replaceEmojis(seerrTitleElement, '❌')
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

    #seerrSearchId {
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
