# [Web helpers](https://gitlab.com/talljosh/web-helpers)

This repository exists for Josh Bartlett to keep track of useful helpers and templates for modern web development.

At present, it contains:

## Front end UI helpers

 - `jsloader.html`: drop-in html file that shows a loading screen while loading and running `<path>.main.js` (e.g., if you serve this as `index.html`, it will load `index.main.js` as an ES6 module and run its `main()` function).
 - `css.js`: helpers for adding to CSS styles from JS: `addCssRule`, `addMobileCssRule`, `addPrintCssRule`, `addCssRules(selector, standardRules, mobileRules, printRules)`.
 - `style.js`: defines font, colour and path config objects which are used by widgets and can be configured using `loaders.load()`.
 - `loaders.js`: some helpers for loading CSS, JS, and webfonts, and adding `<link>` tags. Most notable export is `load()`, which does all these things then (when ready) loads and runs a main module. Requires `css.js` and `style.js`.
 - `mithrilx.js`: extensions for `mithril.js` to allow defining CSS alongside the component it applies to. Requires `css.js`.


## Front end mithril widgets

 - `assets/`: contains some assets used by default by some JS files
 - `widgets.js`: useful components for building mithril web apps: `App`, `Spinner`, `SmallIcon`, `SmallIconSpacer`, `Button`, `BorderlessButton`, `MobileOnly`, `DesktopOnly`, `MessageWithButton`, `TriggerWhenVisible`, `BuildWhenVisible`, `GoogleSignInButton`. Requires `mithrilx.js`, `css.js`, `style.js`. By default `App` makes use of `assets/menu.svg`, but this can be overridden when calling `loaders.load()`.
 - `touchlist.js`: defines a `TouchList` component which shows a list of items with touch-friendly drag and drop as well as insert handles. Requires `mithrilx.js` and `style.js` as well as [`drag-drop-touch.esm.js`](https://github.com/drag-drop-touch-js/dragdroptouch/). Makes use of `assets/drag-handle.svg` and `assets/plus-circle.svg` by default, but this can be overridden when calling `loaders.load()`.


## Front end async / structured concurrency helpers

 - `effective.js`: helpers to work around some perceived shortcomings in [effection.js](https://frontside.com/effection/) (but note that I’ve largely abandoned this in favour of `scopes.js`).
 - `scopes.js`: lightweight structured concurrency to allow async calls to be automatically aborted when a scope is closed
 - `test-scopes.html`: browser-based tests for `scopes.js`.


## Back end

 - `py/boots.py`: helpers to simplify boilerplate for setting up a sanic/tortoise server: `make_app()` and `BaseSiteModel`.
 - `py/csrf.py`: helpers for setting and checking CSRF tokens in sanic SPAs: `@require_csrf_token`, `validate_csrf_token()`, `build_csrf_token()`, `get_csrf_token(request)`, `set_csrf_cookie(response)`.
 - `py/google.py`: defines `verify_google_login_token()` helper function
 - `py/login.py`: helpers for implementing login cookies: `set_user_cookie()`, `get_user_cookie()`, `validate_username_from_cookie()`, `logout_user()`.

