/* loaders.js: Convenience methods for use in main.js
 * Copyright Joshua D. Bartlett
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 *
 */

import {font as fontDb, colours as colourDb, paths as pathDb} from "./style.js"
import {addCssRule} from "./css.js";

const extensionToTypeMap = {
    'png': 'image/png',
    'svg': 'image/svg+xml',
    'ico': 'image/x-icon',
    'gif': 'image/gif',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'webp': 'image/webp',
}


// Work out an icon's MIME type from its URL. Only the URL's path is considered, so dots in
// the host name, directory names, query string or fragment can't be mistaken for a file
// extension. Falls back to PNG if there is no extension or it isn't recognised.
function iconTypeFromUrl(url) {
    let pathname
    try {
        pathname = new URL(url, document.baseURI).pathname
    } catch (e) {
        pathname = ''
    }
    const extension = (/\.([A-Za-z0-9]+)$/.exec(pathname)?.[1] || '').toLowerCase()
    return extensionToTypeMap[extension] || extensionToTypeMap.png
}


export async function load({
    favicon,
    fontCssUrls = [],
    cssUrls = [],
    jsUrls = [],
    jsOrderMatters = false,
    mainModuleUrl,
    font = {},
    colours = {},
    paths = {},
}) {
    Object.assign(fontDb, font)
    Object.assign(colourDb, colours)
    Object.assign(pathDb, paths)

    if (favicon) {
        addLink({rel: 'icon', href: favicon, type: iconTypeFromUrl(favicon)})
    }

    // Start loading web fonts
    const webFontLoaders = fontCssUrls.map(url => new WebFontLoader(url))
    const webFontPromises = webFontLoaders.map(loader => loader.load())

    async function loadCssInOrder() {
        // The order of CSS files impacts the CSS precedence behaviour
        for (const cssUrl of cssUrls) {
            await loadCss(cssUrl)
        }
    }

    async function loadJsInOrder() {
        for (const jsUrl of jsUrls) {
            await runJsScript(jsUrl)
        }
    }

    // Run JS scripts in parallel with each other and with CSS loading
    await Promise.all([
        loadCssInOrder(),
        jsOrderMatters ?
            loadJsInOrder
        :
            Promise.all(jsUrls.map(runJsScript)),
    ])

    // Wait for 5 more seconds, or until web fonts are completely loaded
    await Promise.any([
        Promise.all(webFontPromises),
        new Promise(r => {setTimeout(r, 5000)})
    ])

    // Cancel any web fonts that are not yet loaded
    webFontLoaders.map(loader => { loader.cancel() })

    // Only proceed when the browser has completely processed any downloaded fonts
    await document.fonts.ready

    addCssRule(`body {
        margin: 0;
        font-family: ${fontDb.default};
    }`)
    addCssRule(`a {
        color: ${colourDb.link};
        text-decoration: none;
    }`)
    addCssRule(`a:visited { color: ${colourDb.linkVisited}; }`)
    addCssRule(`a:active, a:hover { color: ${colourDb.linkHover}; }`)

    if (mainModuleUrl) {
        // Import JS dynamically here so it can assume mithril etc. is loaded
        console.log(`Importing ${mainModuleUrl}...`)
        const js = await import(new URL(mainModuleUrl, document.baseURI).href)
        console.log(`Running main() from ${mainModuleUrl}`)
        await js.main()
    }
}


export async function createDomNodeFromUrl(url, tagName) {
    const response = await fetch(url)
    if (!response.ok) {
        throw new Error(`Status ${response.status} while loading ${url}`)
    }
    const element = document.createElement(tagName)
    element.appendChild(document.createTextNode(await response.text()))
    return element
}


export async function loadCss(url) {
    const cssElement = await createDomNodeFromUrl(url, 'style')
    document.head.appendChild(cssElement)
    return cssElement
}


export async function runJsScript(url) {
    const scriptElement = await createDomNodeFromUrl(url, 'script')
    document.body.appendChild(scriptElement)
    return scriptElement
}


export function addLink(attrs) {
    const link = document.createElement('link')
    for (const attr in attrs) {
        link[attr] = attrs[attr]
    }
    document.head.appendChild(link)
}


export class WebFontLoader {
    constructor(url) {
        this.url = url
        this._resolve = null
    }

    load() {
        this._asyncLoad()
        return new Promise(r => {this._resolve = r})
    }

    cancel() {
        if (this._resolve !== null) {
            this._resolve()
            this._resolve = null
        }
    }

    async _asyncLoad() {
        try {
            const response = await fetch(this.url)
            if (!response.ok) {
                console.log(`Status ${response.status} while loading web fonts from ${this.url}`)
                return
            }

            if (this._resolve === null) {
                // cancel() has been called, so do not fetch the document body
                return
            }

            const responseText = await response.text()

            if (this._resolve === null) {
                // cancel() has been called, so do not insert the CSS
                return
            }

            // Insert the CSS into the DOM
            const element = document.createElement('style')
            element.appendChild(document.createTextNode(responseText))
            document.head.appendChild(element)
        } catch (e) {
            console.log('Error loading web fonts:')
            console.error(e, e.stack)
        } finally {
            this.cancel()
        }
    }
}
