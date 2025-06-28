/* effective.js: helpful tools for use with effection.js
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

import * as effection from 'https://unpkg.com/effection@3.5.0/esm/mod.js?module'
export * as effection from 'https://unpkg.com/effection@3.5.0/esm/mod.js?module'


export function runCatchLog(scope, fn) {
    return scope.run(fn).catch(e => {
        if (!isHalt(e)) {
            console.error(e)
        }
    })
}


export function createScope() {
    /*
     * Creates a scope with a few useful extra attributes.
     */
    const [scope, halt] = effection.createScope()
    scope.halt = halt
    scope.runCatchLog = runCatchLog.bind(undefined, scope)
    return scope
}


export function isHalt(e) {
    return e instanceof Error && e.message === 'halted'
}

export class DelayedSingleCallback {
    /*
     * When trigger() is called, sets up a timed call to callback() with the
     * same args that were passed to trigger(), after the given callback.
     * If trigger() is called again during the delay, the delay is reset so
     * that callback() is only called once.
     */

    constructor(callback, delay = 1000) {
        this.callback = callback
        this.delay = delay
    }

    triggerInScope(scope, ...args) {
        const self = this
        runCatchLog(scope, function*() {
            yield* self.trigger(...args)
        })
    }

    *trigger(...args) {
        const self = this

        const thisTask = yield* effection.spawn(function* () {
            // Yield to ensure that thisTask is set
            yield* effection.sleep(1)

            // Stop the previous search, if any
            const oldTask = self.currentTask
            self.currentTask = thisTask
            if (oldTask) {
                yield* oldTask.halt()
            }

            yield* effection.sleep(self.delay)
            try {
                yield* self.callback(...args)
            } catch(e) {
                console.error(e)
            }
        })

        try {
            // Don't exit before thisTask is done as doing so would cause
            // thisTask to halt
            yield* thisTask
        } catch(e) {
            // We expect the task to be halted if a new one comes along
            if (!isHalt(e)) {
                console.error(e)
            }
        }
    }
}


export function* eFetch(resource, options={}) {
    options.signal = yield* effection.useAbortSignal()
    return yield* effection.until(fetch(resource, options))
}