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

import {addCssRule} from "./css.js";
import {component} from "./mithrilx.js"
import {font, colours, paths} from "./style.js"


export function combineClasses(...args) {
    return args.filter(arg => arg).join(' ')
}


addCssRule(`@keyframes spin {
    to { transform: rotate(360deg); }
}`)
export const Spinner = component('.spinner', {
    css: `
        margin: .75rem auto;
        width: 2rem;
        height: 2rem;
        border: 3px solid rgba(255, 255, 255, .3);
        border-radius: 50%;
        border-top-color: #359;
        animation: spin 1s ease-in-out infinite;
    `,
})


export const Spinner1Em = component('.spinner-1em', {
    css: `
        margin: 0;
        width: 1em;
        height: 1em;
        display: inline-block;
        border: 3px solid rgba(255, 255, 255, .3);
        border-radius: 50%;
        border-top-color: #359;
        animation: spin 1s ease-in-out infinite;
    `,
})


const HeaderBar = {
    view(vnode) {
        return [
            m(MobileHeaderBar, {...vnode.attrs}),
            m(DesktopHeaderBar, {...vnode.attrs}),
        ]
    }
}


const MobileHeaderBar = component('.m-header-bar', {
    css: `
        background-color: ${colours.headerBackground || colours.background};
        padding: 0 .5rem;
        gap: .5rem;
        flex-direction: row;
        min-height: 3rem;
        box-shadow: 0 .2rem .2rem #aaa;
        z-index: 1;
        display: none;
    `,
    mobileCss: 'display: flex',
    view(vnode) {
        const {
            pageActions,
            appActions,
        } = vnode.attrs
        return m(ItemWithActions, {
            actions: Array.prototype.concat(appActions, pageActions).filter(a => !a.desktopOnly),
        }, m(MobileHeaderBarInner, {...vnode.attrs}))
    },
})


const MobileHeaderBarInner = component('.m-header-bar-inner', {
    css: {
        '': `
            background-color: ${colours.headerBackground || colours.background};
            display: flex;
            flex-direction: row;
            gap: .5rem;
            height: 100%;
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
    view(vnode) {
        const {
            title,
            heading,
            menuToggleCallback,
            pageButtons,
            appButtons,
            backLink,
        } = vnode.attrs
        return [
            menuToggleCallback ? m(BorderlessButton, {
                img: paths.menuButton,
                onclick: () => {menuToggleCallback(true)},
            }) : null,
            backLink ? m(BorderlessButton, {
                img: paths.backButton,
                onclick: () => {m.route.set(backLink.path, backLink.params)},
            }) : null,
            m('span.site-title', heading || title),
            pageButtons.filter(b => !b.desktopOnly).map(b => m(Button, b)),
            appButtons.filter(b => !b.desktopOnly).map(b => m(Button, b)),
        ]
    },
})


const DesktopHeaderBar = component('.header-bar', {
    css: `
    background-color: ${colours.headerBackground || colours.background};
        padding: 0 .5rem;
        display: flex;
        flex-direction: row;
        min-height: 3rem;
        z-index: 2;
    `,
    mobileCss: 'display: none',
    view(vnode) {
        const {appActions} = vnode.attrs
        return m(ItemWithActions, {
            actions: appActions.filter(b => !b.mobileOnly),
        }, m(DesktopHeaderBarInner, {...vnode.attrs}))
    },
})


const DesktopHeaderBarInner = component('.header-bar-inner', {
    css: {
        '': `
            background-color: ${colours.headerBackground || colours.background};
            display: flex;
            flex-direction: row;
            height: 100%;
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
        const {title, appButtons} = vnode.attrs
        return [
            m('span.site-title', [
                m('a.site-title', {href: m.route.prefix + '/'}, title),
            ]),
            appButtons.filter(b => !b.mobileOnly).map(b => m(Button, b)),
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
        const {
            title,
            heading,
            breadcrumbs,
            tabs = [],
            backButtonPath = null,
            appButtons = [],
            pageButtons = [],
            appActions = [],
            pageActions = [],
            maxMobileTabs = 4,
            contentArgs = {},
        } = vnode.attrs
        const showMobileSideTabs = tabs.length > maxMobileTabs
        const showMobileBottomTabs = !showMobileSideTabs && tabs.length > 1
        return [
            m('.main-container', [
                m(HeaderBar, {
                    title: title || 'Untitled Site',
                    heading,
                    menuToggleCallback: showMobileSideTabs ? (v) => {this.sidebarOpen = v} : null,
                    appButtons: appButtons.filter(b => b),
                    pageButtons: pageButtons.filter(b => b),
                    appActions: appActions.filter(a => a),
                    pageActions: pageActions.filter(a => a),
                    backLink: backButtonPath ? {path: backButtonPath} : breadcrumbs ? breadcrumbs[breadcrumbs.length - 1] : null,
                }),
                m(DesktopNavTabs, {tabs, breadcrumbs}),
                showMobileBottomTabs ? m(NavTabsWithBottomBarOnMobile, {tabs, breadcrumbs}) : null,
                m(MainContent, {
                    heading,
                    desktopPageButtons: pageButtons.filter(b => b && !b.mobileOnly),
                    desktopPageActions: pageActions.filter(a => a && !a.mobileOnly),
                    breadcrumbs,
                    ...contentArgs,
                }, vnode.children),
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
                    breadcrumbs,
                    closeSidebar: () => {this.sidebarOpen = false},
                }),
            ]) : null,
            m(Toasts),
        ]
    },
})


const toastFadeMs = 500

addCssRule(`@keyframes fadein {
    from { opacity: 0; }
    to   { opacity: 1; }
}`)
addCssRule(`@keyframes fadeout {
    from { opacity: 1; }
    to   { opacity: 0; }
}`)
const Toasts = component('.toasts', {
    css: {
        '': `
            position: fixed;
            bottom: 2.5rem;
            left: 50%;
            transform: translateX(-50%);
            display: flex;
            flex-direction: column;
            gap: .5rem;
            align-items: center;
        `,
        ' .toast': `
            background: rgba(0, 0, 0, 0.7);
            color: white;
            padding: .5rem 1rem;
            border-radius: .5rem;
            animation: fadein 0.25s;
        `,
        ' .toast.removed': `
            animation: fadeout ${toastFadeMs}ms;
        `,
    },
    view() {
        return visibleToasts.map(toast =>
            m('.toast', {
                key: toast.key,
                onbeforeremove: (vnode) => {
                    vnode.dom.classList.add('removed')
                    return new Promise(resolve => {
                        const timer = setTimeout(resolve, toastFadeMs + 250)
                        const done = () => {
                            clearTimeout(timer)
                            resolve()
                        }
                        vnode.dom.addEventListener('animationend', done)
                        vnode.dom.addEventListener('animationcancel', done)
                    })
                },
            }, toast.message)
        )
    }
})


const visibleToasts = []


export function showToast(message, duration = 3000) {
    const toast = {
        key: Math.random().toString(36).substring(2),
        message,
    }
    visibleToasts.push(toast)
    m.redraw()
    setTimeout(() => {
        const i = visibleToasts.indexOf(toast)
        if (i >= 0) {
            visibleToasts.splice(i, 1)
            m.redraw()
        }
    }, duration)
}


const Barrier = component('.barrier', {
    css: `
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(128, 128, 128, .5);
    `,
})


const MainContent = component('.main-content', {
    css: {
        '': `
            flex-grow: 1;
            position: relative;
            display: flex;
            min-height: 0;
        `,
        ' .inner': `
            box-sizing: border-box;
            margin: 0 auto;
            padding: 0.5rem 1rem 0;
            width: 100%;
            max-width: 60rem;
            background-color: ${colours.background};
            display: flex;
            flex-direction: column;
        `,
    },
    mobileCss: {
        '': `
            flex: 1 1 0px;
        `,
        ' .inner': `
            padding: .5rem;
            overflow-y: scroll;
        `,
    },
    view(vnode) {
        const {heading, desktopPageButtons, desktopPageActions, breadcrumbs, ...args} = vnode.attrs
        return m('.inner', {...args}, [
            breadcrumbs ? m(DesktopBreadcrumbs, {breadcrumbs}) : null,
            heading || desktopPageButtons.length || desktopPageActions.length ?
                m(DesktopPageHeading, {heading, desktopPageActions, desktopPageButtons})
            : null,
            ...vnode.children,
        ])
    }
})


const DesktopBreadcrumbs = component('.breadcrumbs', {
    css: {

    },
    mobileCss: 'display: none',
    view(vnode) {
        const {breadcrumbs} = vnode.attrs
        return breadcrumbs.map(b => [
            m(m.route.Link, {
                href: b.path,
                params: b.params,
            }, b.heading),
            ' >',
        ])
    },
})


const DesktopPageHeading = component('.page-heading', {
    css: `
        display: flex;
        flex-direction: row;
    `,
    mobileCss: 'display: none',
    view(vnode) {
        const {desktopPageActions} = vnode.attrs
        return m(ItemWithActions, {
            actions: desktopPageActions,
        }, m(DesktopPageHeadingInner, vnode.attrs))
    },
})


const DesktopPageHeadingInner = component('.page-heading-inner', {
    css: {
        '': `
            display: flex;
            flex-direction: row;
        `,
        ' span.heading': `
            font-family: ${font.header || font.default};
            font-size: 1.5rem;
            padding: 1rem 0 1rem;
            flex-basis: 5em;
            flex-grow: 1;
            align-self: center;
            margin: .2em .2em .2em 0;
        `,
    },
    view(vnode) {
        const {heading, desktopPageButtons} = vnode.attrs
        return [
            m('span.heading', heading),
            desktopPageButtons.map(b => m(Button, b)),
        ]
    },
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
        const {tabs, breadcrumbs, style} = vnode.attrs
        return {
            style: style,
            children: tabs.map(args => m(NavTab, {breadcrumbs, ...args})),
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
        const {tabs, breadcrumbs} = vnode.attrs
        return {
            children: tabs.map(args => m(BottomNavTab, {breadcrumbs, ...args})),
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
        const {breadcrumbs, open, tabs, closeSidebar, appTitle} = vnode.attrs
        return {
            style: {
                transform: open ? 'none' : 'translateX(-100%)',
            },
            children: [
                m('.app-title', appTitle),
                m('.tabs', tabs.map(args => m(SideNavTab, {breadcrumbs, ...args, onclick: closeSidebar}))),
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
        ':visited': `
            color: inherit;
        `,
    },
    view(vnode) {
        const {breadcrumbs, path, caption, icon, prefix, onclick} = vnode.attrs
        const currentPath = location.hash.slice(2).split('?', 1)[0]
        const selected = currentPath === path || currentPath.startsWith(prefix) || (path && breadcrumbs?.[0]?.path === path)
        return {
            class: combineClasses(vnode.attrs.class, selected ? 'selected' : null),
            href: m.route.prefix + path,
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
            flex-shrink: 0;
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

    view(vnode) {
        const {disabled, onclick, text, style, img, neverCollapse, class: attrClass, ...attrs} = vnode.attrs
        return {
            alt: text,
            title: text,
            ...attrs,
            class: combineClasses(attrClass, disabled ? 'disabled' : 'enabled'),
            onclick: disabled ? undefined : async (e) => {
                this.running = true
                try {
                    await onclick?.(e)
                } finally {
                    this.running = false
                }
            },
            style: style,
            children: this.running ?
                m(Spinner1Em)
            : [
                ...buildImages(img),
                text ? m('span', {class: !neverCollapse ? 'large-screen-only' : undefined}, [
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


export const TriggerWhenVisible = component('.trigger', {
    css: 'min-height: 1px',
    oncreate(vnode) {
        this.callback = vnode.attrs.callback
        this.io = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    vnode.attrs.callback()
                    return
                }
            }
        }, {
            root: vnode.attrs.root,
        })
        vnode.state.io.observe(vnode.dom)
    },
    onbeforeremove(vnode) {
        vnode.state.io.disconnect()
        vnode.state.io = undefined
    },
    view(vnode) {
        this.callback = vnode.attrs.callback
    },
})


export const BuildWhenVisible = {
    view(vnode) {
        if (this.seen) {
            return vnode.children
        }
        return m(TriggerWhenVisible, {
            callback: () => {
                this.seen = true
                m.redraw()
            }
        })
    },
}


export const GoogleSignInButton = {
    view(vnode) {
        const {onerror} = vnode.attrs
        return google?.accounts?.id ? [
                m('script[src=https://accounts.google.com/gsi/client]', {
                    onload: () => m.redraw(),
                    onerror,
                }),
                m(Spinner),
            ] :
            m(GoogleSignInButtonInner, {...vnode.attrs})
    }
}


const GoogleSignInButtonInner = {
    oncreate(vnode) {
        const {googleClientId, callback} = vnode.attrs
        google.accounts.id.initialize({
            client_id: googleClientId,
            callback,
        })

        google.accounts.id.renderButton(vnode.dom, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            shape: 'pill',
            logo_alignment: 'left',
            text: 'signin_with',
        })
    },
    view: function() {
        return m('div', {style: 'display: inline-block'}, 'Google authentication is not correctly configured on the server.')
    },
}


export const ItemWithActions = component('.item-with-actions', {
    css: {
        '': `
            display: flex;
            position: relative;
            flex-direction: row;
            justify-content: space-between;
            gap: 1rem;
            width: 100%;
        `,
        ' .children': `
            width: 100%;
        `,
        ' .actions-list': `
            position: absolute;
            top: 3em;
            right: 0;
            width: max-content;
            max-width: 100%;
            z-index: 1;
            background-color: ${colours.actionListBackground || colours.background};
            border: 1px solid ${colours.actionListBorder};
            border-radius: .5rem;
            box-shadow: 0 .2rem .2rem ${colours.actionListShadow};
            overflow: hidden;
        `,
    },
    view(vnode) {
        const {actions} = vnode.attrs
        const visibleActions = actions.filter(a => a)
        return [
            m('.children', vnode.children),
            visibleActions.length > 0 ? m('.action-menu', [
                m(BorderlessButton, {
                    img: paths.actionsButton,
                    onclick: e => {
                        this.showList = !this.showList
                    }
                }),
                this.showList ? m('.actions-list', {
                    oncreate: () => {
                        this.outsideMouseDownHandler = e => {
                            if (!vnode.dom.contains(e.target)) {
                                this.showList = false
                                m.redraw()
                            }
                        }
                        document.addEventListener('mousedown', this.outsideMouseDownHandler)
                    },
                    onremove: () => {
                        document.removeEventListener('mousedown', this.outsideMouseDownHandler)
                        delete this.outsideMouseDownHandler
                    },
                }, visibleActions.map(a => m(ActionMenuRow, {
                    ...a,
                    onclick: e => {
                        this.showList = false
                        if (a.onclick) {
                            a.onclick(e)
                        }
                    },
                }))) : null,
            ]) : null,
        ]
    },
})


export const ActionMenuRow = component('.action-menu-row', {
    css: {
        '': `
            cursor: pointer;
            padding: 1em;
            border-bottom: 1px solid ${colours.actionRowBorder};
        `,
        ':hover': `
            background-color: ${colours.actionRowHover}
        `,
    },
    view(vnode) {
        const {text, onclick} = vnode.attrs
        return {
            onclick,
            children: [text],
        }
    },
})
