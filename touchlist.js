/* touchlist.js: Reorderable list using mithrilx.js and drag-drop-touch.js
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

import {component} from "./mithrilx.js";
import {enableDragDropTouch} from "./libs/drag-drop-touch.esm.js";
import {colours, paths} from "./style.js";


/**
 * TouchList: A list of items that can be reordered using drag-drop-touch.js
 *
 * vnode attrs:
 *   items: Array of items, which must have at least one property that's a unique key
 *   keyName: Name of the property that's a unique key (default: 'key')
 *   onreorder: Function to call when the list is reordered
 *   oninsert: Function to call when a new item is inserted
 *   itemView: mithril component to use for each item
 *   itemViewArgs: Extra arguments to pass to the itemView component
 *   addItemText: Text to display for the "add item" link
 *   showInsert: Whether to show the insert link (default: true)
 */
export const TouchList = component('.touch-list', {
    css: {
        '': `
            display: flex;
            flex-direction: column;
            width: 100%;
            max-width: 60rem;
            margin: 0 auto;
        `,
        ' .item': `
            background-color: ${colours.touchListItemBackground};
            border-radius: 1rem;
            box-shadow: 0 0 1rem ${colours.touchListItemShadow};
            padding: 1rem;
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: .75rem;
        `,
        ' .item img.handle': `
            width: 1.5rem;
            height: 1.5rem;
            cursor: grab;
            user-select: none;
        `,
        ' .item:hover': `
            background-color: ${colours.touchListItemHover};
        `,
    },
    oninit(vnode) {
        this.drag = {}
        this.domsByKey = new Map()
    },
    oncreate(vnode) {
        enableDragDropTouch(vnode.dom, vnode.dom)
    },
    view(vnode) {
        const {
            items,
            onreorder,
            oninsert,
            itemView,
            itemViewArgs = {},
            addItemText,
            showInsert,
            keyName = 'key',
        } = vnode.attrs
        const self = this

        this.domsByKey = new Map(items.map(item => [item[keyName], this.domsByKey.get(item[keyName])]))

        return [
            ...items.map((item, index) => [
                m(TouchListGap, {
                    key: `b${item[keyName]}`,
                    drag: this.drag,
                    before: item,
                    after: index === 0 ? undefined : items[index - 1],
                    index,
                    oninsert,
                    addItemText,
                    showInsert,
                }),
                m('.item', {
                    key: `i${item[keyName]}`,
                    oncreate(vnode) {
                        self.domsByKey.set(item[keyName], vnode.dom)
                    },
                    ondragstart: e => {
                        this.drag = {item, fromIndex: index}
                        e.dataTransfer.setData('text/plain', '[item]')
                    },
                    ondragend: e => {
                        const dragDetails = this.drag
                        this.drag = {}
                        e.target.draggable = false
                        if ((dragDetails.before || dragDetails.after) && dragDetails.item !== dragDetails.before && dragDetails.item !== dragDetails.after) {
                            const {dropIndex, ...callbackArgs} = dragDetails
                            callbackArgs.toIndex = dropIndex < callbackArgs.fromIndex ? dropIndex : dropIndex - 1
                            callbackArgs.redraw = e.redraw
                            onreorder?.(callbackArgs)
                            e.redraw = callbackArgs.redraw
                        } else {
                            e.redraw = false
                        }
                    },
                }, [
                    m('img.handle', {
                        draggable: false,
                        src: paths.dragHandle,
                        onpointerdown: e => {
                            const dom = self.domsByKey.get(item[keyName])
                            dom.draggable = true
                            // Allow DragDropTouch to pick this up on touch devices. A mouse uses
                            // native HTML5 drag-and-drop; only touch and pen need the emulation.
                            if (e.pointerType !== 'mouse' && typeof TouchEvent !== 'undefined') {
                                dom.dispatchEvent(new TouchEvent('touchstart', {
                                    bubbles: true,
                                    touches: [new Touch({
                                        identifier: 1,
                                        target: dom,
                                        clientX: e.clientX,
                                        clientY: e.clientY,
                                        screenX: e.screenX,
                                        screenY: e.screenY,
                                        pageX: e.pageX,
                                        pageY: e.pageY,
                                        force: 1,
                                    })],
                                }))
                            }
                        },
                        onpointerup: e => {
                            self.domsByKey.get(item[keyName]).draggable = false
                        },
                        onpointercancel: e => {
                            self.domsByKey.get(item[keyName]).draggable = false
                        },
                    }),
                    m(itemView, {...itemViewArgs, item}),
                ]),
            ]),
            m(TouchListGap, {
                drag: this.drag,
                after: items[items.length - 1],
                index: items.length,
                oninsert,
                addItemText,
                showInsert,
            }),
        ]
    }
})

const TouchListGap = component('.touch-list-gap', {
    css: {
        '': `
            width: 100%;
            height: 1.5rem;
            min-height: 0;
            user-select: none;
        `,
        ' .dragging': `
            position: relative;
            height: 4rem;
            top: -1.25rem;
            z-index: 1;
            display: flex;
            align-items: center;
            gap: .5rem;
            justify-content: center;
        `,
        ' > div': `
            margin: 0 auto;
            width: 100%;
            height: 100%;
        `,
        ' .insert-row': `
            display: flex;
        `,
        ' .insert-link': `
            opacity: 0;
            cursor: pointer;
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            gap: .5rem;
            justify-content: center;
        `,
        ':hover .insert-link': `
            opacity: 1;
            z-index: 1;
        `,
        ' img.icon': `
            height: 1.5rem;
            opacity: .5;
        `,
        ' .insert-link .line': `
            flex-grow: 1;
            height: .1rem;
            background-color: ${colours.touchListInsertLine};
            box-shadow: 0 0 .3rem ${colours.touchListInsertLine};
        `,
        ' .dragging .line': `
            flex-grow: 1;
            height: .1rem;
            background-color: ${colours.touchListReorderLine};
            box-shadow: 0 0 .3rem ${colours.touchListReorderLine};
            pointer-events: none;
        `,
    },
    mobileCss: {
        ' .insert-row': `
            justify-content: end;
        `,
        ' .insert-link': `
            width: auto;
            opacity: 1;
            padding-left: 1rem;
        `,
        ' .insert-link .line': `
            display: none;
        `,
        ' .not-mobile': `
            display: none;
        `,
    },
    view(vnode) {
        const {
            drag,
            before,
            after,
            index,
            oninsert,
            addItemText = 'Add item',
            showInsert = true,
        } = vnode.attrs
        if (!drag.item) {
            this.showDropZone = false
        }
        return drag.item && drag.item !== before && drag.item !== after ?
            m('.dragging', {
                ondragenter: (e) => {
                    this.showDropZone = true
                    drag.before = before
                    drag.after = after
                    drag.dropIndex = index
                },
                ondragleave: (e) => {
                    if (this.showDropZone) {
                        this.showDropZone = false
                        drag.before = drag.after = drag.dropIndex = undefined
                    } else {
                        e.redraw = false
                    }
                },
                ondragover: (e) => {
                    e.preventDefault()
                },
            }, [this.showDropZone ? m('.line') : null])
        : showInsert ?
            m('.insert-row', m('.insert-link', {
                onclick: e => {
                    const args = {before, after, index, redraw: e.redraw}
                    oninsert?.(args)
                    e.redraw = args.redraw
                },
            },[
                m('.line'),
                m('img.icon', {src: paths.addButton}),
                m('.not-mobile', addItemText),
                m('.line'),
            ]))
        : null
    }
})
