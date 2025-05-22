/* widgets.js: Common web-app components using mithrilx.js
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

import { component } from "./mithrilx.js"
import {font, colours} from "./style.js"


export function combineClasses(...args) {
    return args.filter(arg => arg).join(' ')
}


export const HeaderBar = component('.header-bar', {
    css: {
        '': `
            background-color: ${colours.headerBackground || colours.background};
            padding: 0 .5rem;
            display: flex;
            flex-direction: row;
        `,
        ' span.site-title': `
            flex-basis: 5em;
            flex-grow: 1;
            align-self: center;
            margin: .2em .2em .2em 0;
            font-family: ${font.header || font.default};
            font-size: 2rem;
        `,
        ' a.site-title': `color: ${colours.title || colours.default}`,
        ' a.site-title:active': `color: ${colours.titleHover || colours.linkHover}`,
        ' a.site-title:hover': `color: ${colours.titleHover || colours.linkHover}`,
    },
    mobileCss: `
        box-shadow: 0 .2rem .2rem #aaa;
        z-index: 1;
    `,
    view(vnode) {
        const {title} = vnode.attrs
        return [
            m('span.site-title', [
                m('a.site-title', {href: '/'}, title || 'Untitled site'),
            ]),
        ]
    },
})


export const NavigationTabs = component('.nav-tabs', {
    css: `
        display: flex;
        gap: 1rem;
        background-color: ${colours.tabBackground || colours.background};
        padding: 0 .5rem .5rem;
        box-shadow: 0 .2rem .2rem #aaa;
        z-index: 1;
    `,
    mobileCss: `
        order: 1;
        box-shadow: none;
        margin-bottom: 0;
        padding: .25rem 0;
        background-color: ${colours.mobileTabBackground || colours.tabBackground || colours.background};
        gap: 0;
        justify-content: space-around;
    `,
    view(vnode) {
        const {tabs} = vnode.attrs
        return tabs.map(args => m(NavTab, args))
    },
})


const NavTab = component('a.nav-tab', {
    css: {
        '': `
            display: flex;
            gap: .5rem;
            padding: .7em;
            border-radius: 1em;
            cursor: pointer;
            color: inherit;
            text-align: center;
        `,
        '.selected': `
            background-color: ${colours.tabSelected};
        `,
        ':hover': `
            background-color: ${colours.tabHover};
        `,
    },
    mobileCss: `
        flex-flow: column;
        flex-grow: 1;
        align-items: center;
    `,
    view(vnode) {
        const hash = location.hash.slice(2)
        const selected = hash === vnode.attrs.path || hash.startsWith(vnode.attrs.prefix)
        return {
            class: combineClasses(vnode.attrs.class, selected ? 'selected' : null),
            href: '#!' + vnode.attrs.path,
            children: [
                buildImages(vnode.attrs.icon),
                m('.nt-caption', vnode.attrs.caption),
            ]
        }
    },
})


export const SmallIcon = component('img.small-icon', {
    css: `
        width: 1.2em;
        height: 1.2em;
        vertical-align: text-bottom;
    `,
})


export const SmallIconSpacer = component('div.small-icon-spacer', {
    css: `
        width: 1.2em;
        height: 1.2em;
        vertical-align: text-bottom;
    `,
})

function buildImages(imageUrls) {
    if (!Array.isArray(imageUrls)) {
        imageUrls = [imageUrls]
    }
    return imageUrls.map(img =>
        m(SmallIcon, {
            src: img,
        }),
    )
}


