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


function makeCallable(obj) {
    if (typeof obj.$call !== 'function') {
        throw new Error('Object must have a $call method');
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


export const IsScopedFunction = Symbol()


class ScopedFunction {
    [IsScopedFunction] = true

    /**
     * Creates a new ScopedFunction instance
     * @param {Scope} scope The parent scope this operation belongs to
     * @param {GeneratorFunction} operation The operation to be performed
     * @param {...*} args The initial arguments to be passed to the operation
     */
    constructor(scope, operation, ...args) {
        if (!(operation instanceof Function)) {
            throw new Error('Expected a generator function, got: ' + operation)
        }
        this.scope = scope
        this.operation = operation
        this.args = args
        return makeCallable(this)
    }

    $call(thisArg, ...args) {
        return new Operation({
            scope: this.scope,
            operation: this.operation,
            thisArg,
            args: this.args.concat(args),
        })
    }
}


const OperationState = {
    WAITING: 'waiting',
    RUNNING: 'running',
    DONE: 'done',
    ERROR: 'error',
    HALTED: 'halted',
}


const IsOperation = Symbol()

class Operation {
    [IsOperation] = true

    constructor({scope, operation, thisArg, args}) {
        if (scope.closed) {
            throw new Error('Cannot create an operation in a closed scope')
        }
        this.scope = new Scope(scope, this)

        this.generator = operation.call(thisArg, this.scope, ...args)
        if (!this.generator || !(this.generator.next instanceof Function) || !(this.generator.throw instanceof Function)) {
            throw new Error('Expected a generator function, got: ' + operation)
        }
        this.state = OperationState.WAITING
        this.value = null
        this.joinedBy = []
        this.$continue()
    }

    $continue({returnValue, error} = {}) {
        switch(this.state) {
            case OperationState.HALTED:
                // Halted while waiting for child operation/promise
                return
            case OperationState.ERROR:
            case OperationState.DONE:
                throw new Error('Cannot continue operation that has already finished')
            case OperationState.RUNNING:
                throw new Error('Cannot continue operation that is not waiting')
        }
        this.state = OperationState.RUNNING

        let nextStep
        try {
            if (error) {
                nextStep = this.generator.throw(error)
            } else {
                nextStep = this.generator.next(returnValue)
            }
        } catch (e) {
            this.$throwToParent(e)
            return
        }

        if (this.state === OperationState.HALTED) {
            // Halted within a synchronous call from the generator
            this.$haltGenerator()
            return
        }
        this.state = OperationState.WAITING

        const {done, value} = nextStep

        if (done) {
            // Generator function has returned
            this.$returnToParent(value)
            return
        }

        if (value[IsOperation]) {
            value.$join(this)
            return
        }

        if (value[IsScopedFunction]) {
            value().$join(this)
            return
        }

        if (typeof value.then === 'function') {
            value.then(result => this.$continue({returnValue: result}), error => this.$continue({error}))
            return
        }

        setTimeout(() => this.$continue({error: new Error('Yielded value is not an operation or promise')}))
    }

    $join(operation) {
        switch(this.state) {
            case OperationState.WAITING:
            case OperationState.RUNNING:
                this.joinedBy.push(operation)
                break

            case OperationState.DONE:
                operation.$continue({returnValue: this.value})
                break

            case OperationState.ERROR:
                operation.$continue({error: this.value})
                break

            case OperationState.HALTED:
                operation.$continue()
        }
    }

    halt() {
        this.scope.close()
    }

    _scopeHasClosed() {
        switch(this.state) {
            case OperationState.RUNNING:
                // We can't properly halt the generator until it yields or returns
                this.state = OperationState.HALTED
                return

            case OperationState.WAITING:
                this.state = OperationState.HALTED
                this.$haltGenerator()
                return
        }
    }

    $haltGenerator() {
        try {
            this.generator.return()
        } catch (e) {
            this.$throwToParent(e)
        }
    }

    $throwToParent(e) {
        this.state = OperationState.ERROR
        this.value = e
        this.scope.close()

        let handled = false
        while (this.joinedBy.length) {
            const waitingOperation = this.joinedBy.pop()
            waitingOperation.$continue({error: this.value})
            handled = true
        }
        if (!handled) {
            console.group('Unhandled error in operation:')
            console.error(e)
            console.groupEnd()
        }
    }

    $returnToParent(value) {
        this.state = OperationState.DONE
        this.value = value
        for (const child of this.scope.children) {
            if (child._hasRunningChildren()) {
                this.$throwToParent(new Error('Child operation never finished'))
                return
            }
        }
        this.scope.close()

        while (this.joinedBy.length) {
            const waitingOperation = this.joinedBy.pop()
            waitingOperation.$continue({returnValue: this.value})
        }
    }
}


const IsScope = Symbol()


class Scope {
    [IsScope] = true

    closed = false
    children = []
    operation = null
    abortController = null
    abortSignal = null

    constructor(parent, operation = null) {
        const self = makeCallable(this)
        if (parent) {
            if (parent.closed) {
                throw new Error('Cannot create child scope of a closed scope')
            }
            parent.children.push(self)
        }
        self.operation = operation
        self.abortController = new AbortController()
        self.abortSignal = self.abortController.signal
        return self
    }

    /**
     * Creates a new ScopedFunction with the given operation and arguments
     * @param {Function} operation The operation to be performed within this scope
     * @param {...*} args The arguments to be passed to the operation
     * @returns {ScopedFunction} A new ScopedFunction instance
     */
    $call(thisArg, operation, ...args) {
        if (this.closed) {
            throw new Error('Cannot spawn operation in a closed scope')
        }
        return new ScopedFunction(this, operation, ...args)
    }

    spawn(operation, ...args) {
        return this(operation, ...args)()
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
        this.operation?._scopeHasClosed()
        for (const child of this.children) {
            child.$haltOperations()
        }
    }
    _hasRunningChildren() {
        for (const child of this.children) {
            if (!child.closed && child.operation) {
                return true
            }
        }
        return false
    }
    close() {
        this.$markAsClosed()
        this.$haltOperations()
        this.abortController.abort()
    }

    fetch(url, options = {}) {
        return fetch(url, {...options, signal: this.abortSignal})
    }

    sleep(duration) {
        return sleep(duration, this.abortSignal)
    }
}


/**
 * Sleeps for the specified duration unless aborted
 * @param {number} duration The duration to sleep in milliseconds
 * @param {AbortSignal} [signal] Optional abort signal to cancel the sleep
 * @returns {Promise<void>} A promise that resolves after the duration
 */
export function sleep(duration, signal) {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new Error('Aborted'));
            return;
        }

        const timer = setTimeout(resolve, duration);

        if (signal) {
            signal.addEventListener('abort', () => {
                clearTimeout(timer);
                reject(new Error('Aborted'));
            }, {once: true});
        }
    });
}


/**
 * Creates a method that automatically runs within a scope when called.
 * The method will be bound to the correct 'this' value and run within the scope
 * of the provided parent scope.
 *
 * @param {Function} fn The generator function to be executed within a scope
 * @returns {Function} A function that when called will run the generator function
 *                    within the parent scope that is passed as first argument
 */
export function scopedMethod(fn) {
    return function(parentScope, ...args) {
        return parentScope.spawn(fn.bind(this), ...args)
    }
}


/**
 * The top-level scope that serves as the root scope for all child scopes.
 * @type {Scope}
 */
export const topScope = new Scope()