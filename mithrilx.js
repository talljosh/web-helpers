/* mithrilx.js: extensions for Mithril.js to keep CSS close to component
 *      definitions.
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

import { CssClass } from "./css.js"

const LIFECYCLE_HOOKS = ['oninit', 'oncreate', 'onbeforeupdate', 'onupdate', 'onbeforeremove', 'onremove']


/* component([base], selector, details): defines a mithril component
 *
 * This helper function can be used to define a Mithril component with
 * associated CSS styling. Arguments are:
 *
 * base (optional): a component to extend. When extending another component,
 *      the given selector must be a class name (e.g., '.bold'), and the
 *      resulting Mithril virtual dom node will be given both the base
 *      component's class and the extension component's class. The view
 *      function of the extension component will be called first, and its
 *      result will be used to build the parameters to pass to m(Base, ...).
 *      This means that the base component's view function must be able to
 *      accept a 'class' key in vnode.attrs. The `addClass()` function
 *      can be helpful for this purpose.
 *
 * selector: a string indicating the component's selector, e.g., 'span.message'.
 *      This is passed on to Mithril's m() function, and is also used to add
 *      CSS styling (if any).
 *
 * details: an object whose contents will be passed on as attrs to Mithril's
 *      m() function, with the following modifications:
 *
 * details.css (optional): if this is a string, it will be added as CSS for this
 *      component's selector. If it is an object, each entry in the object will
 *      be added as CSS. E.g.,
 *          const MyLink = component('a.my-link', {
 *              css: {
 *                  '': 'color: white',         // For a.my-link
 *                  ':hover': 'color: red',     // For a.my-link:hover
 *              }
 *
 * details.mobileCss (optional): like details.css, but this will be added
 *      with a media selector so that it only applies to media with
 *      max-width: 32rem.
 *
 * details.printCss (optional): like details.css, but this will be added
 *      with a media selector so that it only applies to print media.
 *
 * details.view (optional): a function that either returns a list of children
 *      or an object of attrs that will be passed to Mithril's m() function.
 *      To provide both children and attrs, return an attr object with a key
 *      'children' mapping to the children. If no 'children' key is returned
 *      in an attr dict, the children passed to the component will be passed
 *      on directly. If details.view is not provided, both attrs and children
 *      will be passed from the caller on to the m() function.
 *
 * details.removeIfEmpty (optional): if true, this component will not render
 *      at all if it has no children.
 */
export function component(...args) {
    // Check whether optional `base` argument is present`
    let base = null, selector, details
    if (typeof args[0] === 'string') {
        ;[selector, details = {}] = args
    } else {
        ;[base, selector, details = {}] = args
    }

    // Split selector into elementType and class name
    const dotIndex = selector.indexOf('.')
    if (dotIndex === -1) {
        throw new Error('Component selector must contain a "."')
    }
    const elementType = selector.slice(0, dotIndex)
    const className = selector.slice(dotIndex + 1)
    if (className.indexOf('.') !== -1) {
        throw new Error('Component selector must only contain one "."')
    }

    // Create component object
    let result, m_selector
    if (!base) {
        result = {}
        m_selector = elementType || 'div'
    } else {
        if (elementType) {
            throw new Error('Components extending a base must have a selector that begins with "."')
        }
        m_selector = base
        result = Object.create(base)
    }

    // Ensure that inherited lifecycle methods are not run twice
    for (const name of LIFECYCLE_HOOKS) {
        if (!Object.hasOwn(details, name)) {
            result[name] = undefined
        }
    }

    // Extract CSS rules and apply other attributes
    const { css, mobileCss, printCss, removeIfEmpty, ...otherAttrs } = details
    Object.assign(result, otherAttrs)
    const cssClass = new CssClass({className, css, mobileCss, printCss})

    // Define view function
    result.view = buildViewFunction(otherAttrs.view, m_selector, cssClass.use(), removeIfEmpty)

    return result
}


function buildViewFunction(viewFunction, m_selector, cssClass, removeIfEmpty) {
    return function viewWrapper(vnode) {
        let m_attrs, m_children
        if (!viewFunction) {
            m_attrs = {...vnode.attrs}
            m_children = vnode.children
        } else {
            const returnValue = viewFunction.call(vnode.state, vnode)
            if (Array.isArray(returnValue) || returnValue === null || returnValue === undefined) {
                m_attrs = {}
                m_children = returnValue
            } else if (typeof returnValue == 'string' || (returnValue?.tag && returnValue?.attrs && returnValue?.children)) {
                m_attrs = {}
                m_children = [returnValue]
            } else {
                const { children, ...attrs } = returnValue
                m_attrs = attrs
                m_children = children === undefined ? vnode.children : children
            }
        }
        m_attrs = withoutForwardedHooks(m_attrs, vnode.attrs)

        if (removeIfEmpty && (!m_children || Array.isArray(m_children) && m_children.length === 0)) {
            return null
        }

        if (vnode.attrs?.class && m_attrs.class === undefined) {
            m_attrs.class = vnode.attrs.class
        }
        if (cssClass) {
            m_attrs.class = m_attrs.class ? `${m_attrs.class} ${cssClass}` : cssClass
        }
        return m(m_selector, m_attrs, m_children)
    }
}


function withoutForwardedHooks(attrs, original) {
    // Remove lifecycle hooks if they're forwarded blindly from the original
    // so that they don't get called twice.
    let copy = null
    for (const name of LIFECYCLE_HOOKS) {
        if (attrs[name] !== undefined && attrs[name] === original?.[name]) {
            copy ??= {...attrs}
            delete copy[name]
        }
    }
    return copy ?? attrs
}


export function addClass(vnode, ...additionalClasses) {
    additionalClasses.unshift(vnode.attrs.class)
    additionalClasses = additionalClasses.filter(value => value !== undefined)
    if (additionalClasses.length === 0) {
        return vnode.attrs.class
    }
    return additionalClasses.join(' ')
}
