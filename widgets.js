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
import {font, colours, paths} from "./style.js"
import {addCssRule} from "./css.js";


export function combineClasses(...args) {
    return args.filter(arg => arg).join(' ')
}


const HeaderBar = {
    view(vnode) {
        return [
            m(MobileHeaderBar, {...vnode.attrs}),
            m(DesktopHeaderBar, {...vnode.attrs}),
        ]
    }
}


const MobileHeaderBar = component('.m-header-bar', {
    css: {
        '': `
            background-color: ${colours.headerBackground || colours.background};
            padding: 0 .5rem;
            flex-direction: row;
            min-height: 3rem;
            box-shadow: 0 .2rem .2rem #aaa;
            z-index: 1;
            display: none;
        `,
        ' span.site-title': `
            flex-basis: 5em;
            flex-grow: 1;
            align-self: center;
            margin: .2em .2em .2em 0;
            font-family: ${font.header || font.default};
            font-size: 1.25rem;
        `,
    },
    mobileCss: 'display: flex',
    view(vnode) {
        const {title, heading, menuToggleCallback} = vnode.attrs
        return [
            menuToggleCallback ? m(BorderlessButton, {
                img: paths.menuButton,
                onclick: () => {menuToggleCallback(true)},
            }) : null,
            m('span.site-title', heading || title),
        ]
    },
})


const DesktopHeaderBar = component('.header-bar', {
    css: {
        '': `
            background-color: ${colours.headerBackground || colours.background};
            padding: 0 .5rem;
            display: flex;
            flex-direction: row;
            min-height: 3rem;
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
    mobileCss: 'display: none',
    view(vnode) {
        const {title} = vnode.attrs
        return [
            m('span.site-title', [
                m('a.site-title', {href: '#!/'}, title),
            ]),
        ]
    },
})


export const App = component('.app', {
    css: {
        '': `
            font-family: ${font.default};
        `,
        ' .main-container': `
            position: absolute;
            isolation: isolate;
            width: 100%;
            min-height: 100%;
            background-color: ${colours.margin};
            display: flex;
            flex-direction: column;
        `,
    },
    oninit() {
        this.sidebarOpen = false
    },
    view(vnode) {
        const {title, heading, tabs, maxMobileTabs = 4} = vnode.attrs
        const showMobileSideTabs = tabs.length > maxMobileTabs
        const showMobileBottomTabs = !showMobileSideTabs && tabs.length > 1
        return [
            m('.main-container', [
                m(HeaderBar, {
                    title: title || 'Untitled Site',
                    heading: heading,
                    menuToggleCallback: showMobileSideTabs ? (v) => {this.sidebarOpen = v} : null,
                }),
                m(DesktopNavTabs, {tabs}),
                showMobileBottomTabs ? m(NavTabsWithBottomBarOnMobile, {tabs}) : null,
                m(MainContent, {heading: heading}, vnode.children),
            ]),
            showMobileSideTabs ? m(MobileOnly, [
                this.sidebarOpen ? m(Barrier, {
                    onclick() {
                        vnode.state.sidebarOpen = false
                    }
                }) : null,
                m(NavTabSidebar, {
                    appTitle: title,
                    open: this.sidebarOpen,
                    tabs,
                    closeSidebar: () => {this.sidebarOpen = false},
                }),
            ]) : null,
        ]
    },
})


const Barrier = component('.barrier', {
    css: `
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(.5, .5, .5, .5);
    `,
})


const MainContent = component('.main-content', {
    css: {
        '': `
            box-sizing: border-box;
            margin: 0 auto;
            padding: 0.5rem 1rem 0;
            width: 100%;
            max-width: 60rem;
            flex-grow: 1;
            background-color: ${colours.background};
            display: flex;
            flex-direction: column;
        `,
        ' .h1': `
            font-family: ${font.header || font.default};
            font-size: 1.5rem;
            padding: 1rem 0 1rem;
        `,
    },
    mobileCss: `
        flex: 1 1 0px;
        overflow-y: scroll;
        padding: .5rem;
    `,
    view(vnode) {
        const {heading} = vnode.attrs
        return [
            heading ? m(DesktopOnly, m('.h1', heading)): null,
            ...vnode.children,
        ]
    }
})


const DesktopNavTabs = component('.nav-tabs-desktop', {
    css: `
        flex-wrap: wrap;
        z-index: 1;
        display: flex;
        gap: 0 1rem;
        background-color: ${colours.tabBackground || colours.background};
        padding: 0 .5rem .5rem;
        box-shadow: 0 .2rem .2rem #aaa;
    `,
    mobileCss: 'display: none;',
    view(vnode) {
        const {tabs, style} = vnode.attrs
        return {
            style: style,
            children: tabs.map(args => m(NavTab, args)),
        }
    },
})


const NavTabsWithBottomBarOnMobile = component('.nav-tab-mbb', {
    css: `
        display: none;
    `,
    mobileCss: `
        flex-wrap: wrap;
        z-index: 1;
        display: flex;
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
        return {
            children: tabs.map(args => m(BottomNavTab, args)),
        }
    },
})


const NavTabSidebar = component('.nav-tabs-msb', {
    css: {
        '': `
            position: absolute;
            top: 0;
            height: 100%;
            display: flex;
            flex-direction: column;
            background-color: ${colours.mobileTabBackground || colours.tabBackground || colours.background};
            width: 85vw;
        `,
        ' .app-title': `
            min-height: 2.5em;
            align-self: center;
            align-content: center;
            margin: .2em .2em .2em 0;
            font-family: ${font.header || font.default};
            font-size: 1.25rem;
            font-weight: 500;
        `,
        ' .tabs': `
            display: flex;
            height: 100%;
            flex-direction: column;
            justify-content: center;
        `,
    },
    oninit(vnode) {
        this.open = false
    },
    view(vnode) {
        const {open, tabs, closeSidebar, appTitle} = vnode.attrs
        return {
            style: {
                transform: open ? 'none' : 'translateX(-100%)',
            },
            children: [
                m('.app-title', appTitle),
                m('.tabs', tabs.map(args => m(SideNavTab, {...args, onclick: closeSidebar}))),
            ]
        }
    },
    onupdate(vnode) {
        const {open} = vnode.attrs
        let [animation] = vnode.dom.getAnimations()
        if (!animation) {
            const effect = new KeyframeEffect(
                vnode.dom,
                {
                    transform: ['translateX(-100%)', 'translateX(0)'],
                },
                {
                    duration: 400,
                    easing: 'ease-in-out',
                },
            )
            animation = new Animation(effect)
        }
        animation.playbackRate = open ? 1 : -1
        if (open ^ this.open) {
            animation.play()
        }
        this.open = open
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
    view(vnode) {
        const {path, caption, icon, prefix, onclick} = vnode.attrs
        const hash = location.hash.slice(2)
        const selected = hash === path || hash.startsWith(prefix)
        return {
            class: combineClasses(vnode.attrs.class, selected ? 'selected' : null),
            href: '#!' + path,
            onclick,
            children: [
                buildImages(icon),
                m('.nt-caption', caption),
            ]
        }
    },
})


const BottomNavTab = component(NavTab, '.bottom', {
    css: `
        flex-flow: column;
        flex-grow: 1;
        align-items: center;
    `,
})


const SideNavTab = component(NavTab, '.side', {
    css: `
        min-height: 2rem;
        align-items: center;
    `,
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
    if (!imageUrls) {
        return []
    }
    if (!Array.isArray(imageUrls)) {
        imageUrls = [imageUrls]
    }
    return imageUrls.map(img =>
        m(SmallIcon, {
            src: img,
        }),
    )
}


export const Button = component('span.button-border', {
    css: {
        '': `
            padding: 0.6em;
            margin: 0.6em 0;
            border: 1px solid #aaa;
            border-radius: 0.6em;
            display: inline-block;
            cursor: pointer;
            align-self: center;
            width: max-content;
        `,
        '.enabled:hover': `
            background-color: rgba(255, 192, 64, 0.8);
            filter: invert(1);
        `,
        '.disabled': `
            filter: opacity(.3);
            cursor: inherit;
        `,
    },
    mobileCss: {
        ' .large-screen-only': 'display: none',
    },

    view: (vnode) => {
        const {disabled, onclick, text, style, img, neverCollapse} = vnode.attrs
        return {
            class: combineClasses(vnode.attrs.class, disabled ? 'disabled' : 'enabled'),
            onclick: disabled ? undefined : onclick,
            alt: text,
            title: text,
            style: style,
            children: [
                ...buildImages(img),
                text ? m('span', {class: neverCollapse ? 'large-screen-only' : undefined}, [
                    ' ',
                    text,
                    ...vnode.children,
                ]) : null,
            ],
        }
    },
})


export const BorderlessButton = component(Button, '.borderless', {
    css: 'border: none',
})


export const MobileOnly = component('.mobile-only', {
    css: 'display: none',
    mobileCss: 'display: block',
})


export const DesktopOnly = component('.desktop-only', {
    css: 'display: block',
    mobileCss: 'display: none',
})


export const MessageWithButton = component('.message-and-button', {
    css: `
        text-align: center;
        margin: auto;
        padding-bottom: 3em;
    `,
    view(vnode) {
        const {message, button} = vnode.attrs
        return [
            m('div', message),
            m(Button, button),
            m('div', ' ')
        ]
    }
})
