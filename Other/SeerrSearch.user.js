// ==UserScript==

// ----------------------------------- MetaData --------------------------------------

// @name 		SeerrSearch
// @author 		WirlyWirly
// @version     0.1
// @description Integrate Seerr into a variety of sites

// @icon        https://raw.githubusercontent.com/homarr-labs/dashboard-icons/refs/heads/main/webp/seerr.webp
// @run-at 		document-end

// ----------------------------------- Matches --------------------------------------

// @match   https://broadcasthe.net/series.php?id=*
// @match   https://hdbits.org/film/info?id=*
// @match   https://www.imdb.com/title/tt*
// @match   https://passthepopcorn.me/torrents.php?id=*
// @match   https://www.themoviedb.org/tv/*
// @match   https://www.themoviedb.org/movie/*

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
// @updateURL   https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Trackers/Other/SeerrSearch.user.js?raw=true
// @downloadURL https://raw.githubusercontent.com/WirlyWirly/UserScripts/main/Trackers/Other/SeerrSearch.user.js?raw=true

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

// Remove any trailing forward slash from the SeerrURL
gmCache.seerrURL = gmCache.seerrURL.match(/(http.+?)\/?$/)[1]

// All the emojis that may appear on the SeerrSearch button
const emojiRegex = new RegExp('🍿|🕓|❌|✔️', 'g')

// The data needed to perform a Seerr request
let searchResults, mediaType, imdbID, tmdbID

// The URL of the page when loaded
let pageURL = document.location.hostname
let pagePath = document.location.pathname

// =================================== SITE SPECIFIC HANDLING ======================================

if ( pageURL.match(/broadcasthe/) ) {
    // ---- BroadcasTheNet ---

    imdbID = document.querySelector('.sidebar a[href*="imdb.com"]').href.match(/tt\d+/)[0]
    mediaType = 'tv'

} else if ( pageURL.match(/imdb/) ) {
    // ---- IMDB ---

    imdbID = pagePath.match(/tt\d+/)[0]

    if ( document.title.match(/TV.*Series/i) ) {
        // This is a TV series
        mediaType = 'tv'
    } else {
        // This is a Movie
        mediaType = 'movie'
    }

} else if ( pageURL.match(/hdbits/) ) {
    // ---- HDBits ---

    imdbID = document.querySelector('div.film-info a[href*="imdb.com"]').href.match(/tt\d+/)[0]

    if ( document.querySelector('#torrent-list td.catcell a').href.match(/cat=2/i) ) {
        // One of the torrents is of the category 'TV', so assume this is a TV type page
        mediaType = 'tv'
    } else {
        // This is a Movie
        mediaType = 'movie'
    }

    console.log(mediaType)

} else if ( pageURL.match(/themoviedb/) ) {
    // ---- TheMovieDatabase ---

    tmdbID = pagePath.match(/\/(movie|tv)\/(\d+)/)[2]

    if ( pagePath.match(/\/movie\//) ) {
        // This is a Movie
        mediaType = 'movie'

    } else if ( pagePath.match(/\/tv\//) ) {
        // This is a TV series
        mediaType = 'tv'
    }

} else if ( pageURL.match(/passthepopcorn/) ) {
    // ---- PassThePopcorn ---
    imdbID = document.querySelector('#imdb-title-link').href.match(/tt\d+/)[0]
    mediaType = 'movie'
}


// =================================== MAIN ======================================

// Generate the SeerrSearch button
let seerElement = document.createElement('div')
seerElement.id = 'seerrSearchButton'
seerElement.innerText = '🍿 SeerrSearch'

seerElement.addEventListener('click', function(event) {
    // The actions to take whent the seerElement is clicked

    if ( imdbID ) {
        // A imdbID was detected
        seerrSearch(gmCache.seerrURL, `imdb:${imdbID}`, mediaType)
    } else if ( tmdbID ) {
        // A tmdbID was detected
        seerrSearch(gmCache.seerrURL, `tmdb:${tmdbID}`, mediaType)
    }

})

document.body.appendChild(seerElement)


// =================================== FUNCTIONS ======================================

function seerrSearch(seerrURL, searchQuery, mediaType) {
    // Search Seerr for a movie and return the results

    let searchURL = `${seerrURL}/api/v1/search?query=${encodeURIComponent(searchQuery)}`

    let seerrElement = document.querySelector('#seerrSearchButton')
    replaceEmojis(seerrElement, '🕓')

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
                searchResults = JSON.parse(response.responseText)['results']

                let seerrID = searchResults[0].id

                // Save the ID of the first result to the seerrSearchButton
                document.querySelector('#seerrSearchButton').setAttribute('data-seerrid', seerrID)

                // Create the new request
                seerRequest(gmCache.seerrURL, seerrID, mediaType)


            } else {
                document.querySelector('#seerrSearchButton').setAttribute('data-seerrid', 'noResults')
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
            let seerrElement = document.querySelector('#seerrSearchButton')

            if (response.status == 201) {
                // Success
                replaceEmojis(seerrElement, '✔️')
            } else {
                replaceEmojis(seerrElement, '❌')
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
    background: rgba(25, 29, 42, 0.74);
    backdrop-filter: blur(4px);
    border-radius: 5px;
    border: 1px solid rgb(44, 62, 80);
    box-shadow: 0px 0px 15px #2C3E50;
    color: #ededed;
    max-height: unset;
    max-width: 190px;
    overflow: auto auto;
    padding: 10px 0px;
    position: fixed;
    width: 190px;
    z-index: 3333;
    font-size: 16px;
    bottom: 1rem;
    left: 1rem;
    line-height: 1.75;
    text-align: center;
    cursor: pointer;


    &:hover {
        animation: jellyEffect 500ms;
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
