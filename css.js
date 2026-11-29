/* css.js: helper functions for maintaining a set of generated style sheets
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
 */


const css = new CSSStyleSheet()
document.adoptedStyleSheets.push(css)

const mobileCss = new CSSStyleSheet({media: '(max-width: 32rem)'})
document.adoptedStyleSheets.push(mobileCss)

const printCss = new CSSStyleSheet({media: 'print'})
document.adoptedStyleSheets.push(printCss)


export function addCssRule(rule) {
    css.insertRule(rule, css.cssRules.length)
}

export function addMobileCssRule(rule) {
    mobileCss.insertRule(rule, mobileCss.cssRules.length)
}

export function addPrintCssRule(rule) {
    printCss.insertRule(rule, printCss.cssRules.length)
}

export function addCssRules(selector, standardRules, mobileRules, printRules) {
    addRules(selector, css, standardRules)
    addRules(selector, mobileCss, mobileRules)
    addRules(selector, printCss, printRules)
}


function addRules(selector, collection, rules) {
    switch (typeof rules) {
        case 'string':
            collection.insertRule(`${selector} { ${rules} }`, collection.cssRules.length)
            break
        case 'object':
            for (const extra in rules) {
                collection.insertRule(`${selector}${extra} { ${rules[extra]} }`, collection.cssRules.length)
            }
            break
    }
}


const usedClassNames = new Set()


export function sanitiseClassName(str) {
    // CSS class names must start with a letter, underscore, or hyphen (not followed by a digit)
    // and can contain letters, digits, hyphens, and underscores

    // Replace invalid characters with empty string
    let sanitized = str.replace(/[^a-zA-Z0-9_-]/g, '')

    // Ensure it starts with a valid character (letter, underscore, or non-digit-following hyphen)
    if (sanitized && /^[0-9-]/.test(sanitized)) {
        sanitized = '_' + sanitized
    }

    return sanitized || '_'
}


const alphaNum = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'


function getUniqueClassName(className) {
    let candidate = sanitiseClassName(className)
    if (usedClassNames.has(candidate)) {
        candidate += '-'
        do {
            candidate += alphaNum[Math.floor(Math.random() * alphaNum.length)]
        } while (usedClassNames.has(candidate))
    }
    usedClassNames.add(candidate)
    return candidate
}


export class CssClass {
    _registered = false

    constructor({className, css = {}, mobileCss = {}, printCss = {}}) {
        this.className = className
        this.css = css
        this.printCss = printCss
        this.mobileCss = mobileCss
    }
    _ensureRegistered() {
        if (this._registered) {
            return
        }
        this._registered = true
        this.className = getUniqueClassName(this.className)
        addCssRules(`.${this.className}`, this.css, this.mobileCss, this.printCss)
    }
    use() {
        this._ensureRegistered()
        return this.className
    }
}
