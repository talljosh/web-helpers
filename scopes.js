/* scopes.js: lightweight structured concurrency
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

/**
 * @fileoverview scopes.js - Lightweight structured concurrency for JavaScript
 *
 * This module provides structured concurrency primitives for managing asynchronous operations
 * in a hierarchical way.
 *
 * To create a new scope, use `parentScope.newScope()`. The module exports a top-level scope
 * called `topScope`. To close a scope, use `scope.close()`. This will abort all operations
 * running in the scope.
 *
 * To write a scoped operation:
 * - Write async functions or methods, wrapped in a `scoped()` call
 * - Accept a scope as the first parameter (typically `s`). This will be a new scope constructed
 *      for this operation. It can be used to run child operations.
 * - When waiting for a promise or operation, use `await s(operation)`. This introduces a point
 *      at which the operation can be aborted.
 * - When waiting for an unscoped promise, you can use `s.abortSignal` so that the promise is
 *      notified when the scope is closed.
 *
 * To start a scoped operation:
 * - If the operation has been written as described above, simply call it with the desired parent
 *      scope as its first argument. (If you always want to run an operation in the same scope and
 *      you know the scope when the operation is being defined, you can use `parentScope.scoped()`
 *      instead of `scoped()`, in which cas you do not need to pass the scope as the first argument.)
 * - To run an inline operation, use `parentScope.spawn(async (s) => { ... })`.
 *
 * When a scoped operation is run, a new scope will be created for it within the parent scope. When
 * the operation completes, the scope will be closed, and therefore any child operations will be
 * aborted. If the operation completes successfully and there are still child operations running,
 * an error will be thrown.
 *
 * Scope objects also have the following convenience methods:
 * - `scope.fetch(url, options)`: A wrapper around `fetch()` that automatically aborts the request
 *      if the scope is closed.
 * - `scope.sleep(duration)`: sleeps for the given duration unless the scope is closed.
 * - `scope.webSocket()`: creates a new `ScopedWebSocket` with `connect()`, `close()`, `send()` and
 *      `receive()` methods.
 *
 *
 * @module scopes
 * @author Joshua D. Bartlett
 * @license AGPL-3.0-or-later
 */


function makeCallable(obj) {
    if (typeof obj.$call !== 'function') {
        throw new Error('Object must have a $call method')
    }
    return new Proxy(obj.$call, {
        apply(target, thisArg, args) {
            return obj.$call(thisArg, ...args)
        },
        get(target, prop) {
            const value = Reflect.get(obj, prop)
            return value === undefined ? Reflect.get(target, prop) : value
        },
        set: (target, prop, value) => Reflect.set(obj, prop, value),
    })
}


export class BaseAbortError extends Error {}
export class AbortedError extends BaseAbortError { name = 'AbortedError' }
export class AbortingError extends BaseAbortError { name = 'AbortingError' }


const IsOperation = Symbol()

class Operation {
    [IsOperation] = true

    constructor({parentScope, operation, args}) {
        if (parentScope.closed) {
            throw new Error('Cannot create an operation in a closed scope')
        }
        this._joined = false
        this.parentScope = parentScope
        this.scope = new Scope(parentScope, true)

        let thenable
        try {
            thenable = operation(this.scope, ...args)
            if (!thenable || !(thenable.then instanceof Function)) {
                throw new Error('Expected an async function, got: ' + operation)
            }
        } catch (e) {
            this.scope.close()
            throw e
        }

        let returnToCaller, throwToCaller
        this.$resultPromise = new Promise((resolve, reject) => {
            returnToCaller = resolve
            throwToCaller = reject
        })

        ;(async() => {
            try {
                const result = await thenable
                if (this.scope._hasRunningChildren()) {
                    throw new Error('Operation finished with running child operations')
                }
                setTimeout(returnToCaller, 0, result)

            } catch(e) {
                const operationAborted = e instanceof AbortingError
                    || (this.scope.closed && e?.name === 'AbortError')
                if (operationAborted) {
                    // The operation was aborted, but anyone waiting on this
                    // operation needs to be able to distinguish between the
                    // caller and child operation aborting.
                    e = new AbortedError(e.message, {cause: e})
                }
                if (!this._joined) {
                    // Give the caller 50 ms to attach an error handler before we
                    // log the unhandled error.
                    this.$pendingFailure = {error: e}
                    this.$resultPromise = null
                    setTimeout(() => {
                        if (this.$pendingFailure && !operationAborted) {
                            console.warn('Unhandled error in operation:', e)
                        }
                    }, 50)
                } else {
                    setTimeout(throwToCaller, 0, e)
                }
            } finally {
                this.scope.close()
            }
        })()
    }

    /*
     * Defining then() here makes
     *
     *   `await s.spawn(async() => {...})`
     *
     * equivalent to `
     *
     *   `await s(s.spawn(async() => {...}))`
     *
     */
    then(onFulfilled, onRejected) {
        return this.parentScope(this).then(onFulfilled, onRejected)
    }

    _join() {
        this._joined = true
        if (this.$pendingFailure) {
            this.$resultPromise = Promise.reject(this.$pendingFailure.error)
            this.$pendingFailure = null
        }
        return this.$resultPromise
    }

    abort() {
        this.scope.close()
    }
}


const IsScope = Symbol()


class Scope {
    [IsScope] = true

    closed = false
    children = []
    abortController = null
    abortSignal = null

    constructor(parent, forOperation = false) {
        const self = makeCallable(this)
        if (parent) {
            if (parent.closed) {
                throw new Error('Cannot create child scope of a closed scope')
            }
            parent.children.push(self)
        }
        self.parent = parent
        self.forOperation = forOperation
        self.abortController = new AbortController()
        self.abortSignal = self.abortController.signal
        return self
    }

    async $call(thisArg, operationOrPromise) {
        const promise = operationOrPromise?.[IsOperation] ? operationOrPromise._join() : operationOrPromise
        if (!promise?.then instanceof Function) {
            throw new Error('Expected an operation or promise, got: ' + operationOrPromise)
        }

        if (this.closed) {
            promise.catch(e => { if (!(e instanceof BaseAbortError)) {
                console.warn('Unhandled error in promise:', e)
            }})
            throw new AbortingError('Aborted')
        }

        // Wait for the promise and abort if the scope is closed
        let abortEventListener
        const waitForAbort = new Promise(r => { abortEventListener = r })
        this.abortSignal.addEventListener('abort', abortEventListener, {once: true})
        try {

            const result = await Promise.race([
                promise,
                waitForAbort,
            ])
            if (this.closed) {
                throw new AbortingError('Aborted')
            }
            return result

        } finally {
            this.abortSignal.removeEventListener('abort', abortEventListener)
        }
    }

    spawn(operation, ...args) {
        return new Operation({
            parentScope: this,
            operation,
            args,
        })
    }

    /**
     * Creates and returns a new child Scope.
     * @returns {Scope} A new Scope instance that is a child of the current scope
     */
    newScope() {
        return new Scope(this)
    }

    $markAsClosed() {
        this.closed = true
        for (const child of this.children) {
            child.$markAsClosed()
        }
    }
    $haltOperations() {
        this.abortController.abort()
        for (const child of this.children) {
            child.$haltOperations()
        }
    }
    _hasRunningChildren() {
        return this.children.some(child => !child.closed && (child.forOperation || child._hasRunningChildren()))
    }
    close() {
        this.$markAsClosed()
        this.$haltOperations()
        if (this.parent) {
            const index = this.parent.children.indexOf(this)
            if (index !== -1) {
                this.parent.children.splice(index, 1)
            }
        }
    }

    async fetch(url, options = {}) {
        if (this.closed) {
            throw new AbortingError('Scope already closed')
        }
        const result = await fetch(url, {
            ...options,
            signal: AbortSignal.any([options?.signal, this.abortSignal].filter(Boolean)),
        })
        if (this.closed) {
            throw new AbortingError('Scope already closed')
        }
        return result
    }

    webSocket() {
        return new ScopedWebSocket(this)
    }

    sleep(duration) {
        return this.spawn(async(s) => {
            let timeout
            const p = new Promise(resolve => {
                timeout = setTimeout(resolve, duration)
            })
            try {
                await s(p)
            } finally {
                clearTimeout(timeout)
            }
        })
    }

    /**
     * Creates a function that executes within a scoped context of the current object.
     * Similar to the global `scoped(fn)` wrapper, but bound to a specific scope.
     *
     * @param {Function} fn - The function to be executed within the scoped context.
     * @return {Function} A new function that, when called, executes within the scoped context.
     */
    scoped(fn) {
        const parentScope = this
        return function(...args) {
            return parentScope.spawn(fn.bind(this), ...args)
        }
    }
}


class ScopedWebSocket {
    constructor(parentScope) {
        this.scope = parentScope.newScope()
        this.ws = null
        this.eventQueue = []
        this.readerQueue = []
    }
    connect(url, protocols) {
        if (this.ws) {
            throw new Error('connect() already called')
        }
        return this.scope.spawn(async (s) => {
            this.ws = new WebSocket(url, protocols)

            // Set up abort handler before connection completes
            let openFailedCallback = null
            const abortHandler = () => {
                if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
                    this.ws.close()
                }
                if (openFailedCallback) {
                    // Cause an abort() during the initial connection phase to
                    // throw an exception, this aborting the operation.
                    openFailedCallback(new AbortingError('Aborted during websocket open'))
                }
                // If there is an error in the queue when aborting, log it
                const error = this.eventQueue.find(item => item.type === 'error')
                if (error) {
                    console.error(error.error)
                }
            }
            this.scope.abortSignal.addEventListener('abort', abortHandler)

            // Set up event listeners
            this.ws.addEventListener('error', (error) => {
                const wsError = error instanceof Error ? error : new Error('Websocket error')
                wsError.cause = error
                if (openFailedCallback) {
                    openFailedCallback(wsError)
                } else if (this.readerQueue.length) {
                    while (this.readerQueue.length) {
                        this.readerQueue.shift().reject(wsError)
                    }
                } else {
                    this.eventQueue.push({type: 'error', error: wsError})
                }
            })
            this.ws.addEventListener('message', (event) => {
                if (this.readerQueue.length) {
                    this.readerQueue.shift().resolve(event.data)
                } else {
                    this.eventQueue.push({type: 'message', data: event.data})
                }
            })
            this.ws.addEventListener('close', () => {
                if (openFailedCallback) {
                    openFailedCallback(new Error('websocket closed'))
                }
                if (this.readerQueue.length) {
                    while (this.readerQueue.length) {
                        this.readerQueue.shift().resolve(null)
                    }
                } else {
                    this.eventQueue.push({type: 'close'})
                }
            })

            // Wait for connection to open
            await new Promise((resolve, reject) => {
                openFailedCallback = reject
                this.ws.addEventListener('open', () => {
                    openFailedCallback = null
                    resolve()
                })
            })
        })
    }

    close() {
        this.scope.close()
    }

    send(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(message)
        } else {
            throw new Error('WebSocket is not open')
        }
    }

    receive() { return this.scope.spawn(async (s) => {
        if (!this.ws) {
            throw new Error('WebSocket not initialized')
        }

        // Check queue first
        if (this.eventQueue.length > 0) {
            const item = this.eventQueue.shift()
            if (item.type === 'message') {
                return item.data
            } else if (item.type === 'error') {
                throw item.error
            } else if (item.type === 'close') {
                return null
            }
        }

        if (this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
            return null
        }

        return await new Promise((resolve, reject) => {
            const reader = {resolve, reject}
            s.abortSignal.addEventListener('abort', () => {
                const index = this.readerQueue.indexOf(reader)
                if (index !== -1) {
                    this.readerQueue.splice(index, 1)
                }
                reject(new AbortingError('Aborted'))
            }, {once: true})
            this.readerQueue.push(reader)
        })
    })}
}



/**
 * Creates a function or method that automatically runs within a scope when called.
 * The method will be bound to the correct 'this' value and run within the provided
 * parent scope.
 *
 * @param {Function} fn The async function to be executed within a scope
 * @returns {Function} A function that when called will run the async function
 *                    within the parent scope that is passed as first argument
 */
export function scoped(fn) {
    return function(parentScope, ...args) {
        if (!(parentScope?.[IsScope])) {
            throw new Error('Expected a scope, got: ' + parentScope)
        }
        return parentScope.spawn(fn.bind(this), ...args)
    }
}


/**
 * The top-level scope that serves as the root scope for all child scopes.
 * @type {Scope}
 */
export const topScope = new Scope(undefined)
