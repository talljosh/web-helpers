'''
csrf.py: tools for setting and checking CSRF tokens in sanic SPAs

Copyright Joshua D. Bartlett

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
'''

import functools
import random

import jwt
from sanic import text, Sanic

CSRF_COOKIE = 'pt_csrf'
JWT_ALGORITHM = 'HS256'


def require_csrf_token(fn):
    @functools.wraps(fn)
    async def wrapped(request, *args, **kwargs):
        posted_token = request.json.get('csrfToken')
        cookie_token = get_csrf_cookie(request)
        if not cookie_token or posted_token != cookie_token:
            return text('Invalid CSRF token', 400)

        if not validate_csrf_token(cookie_token, request.app.config.AUTH_SECRET):
            return text('Invalid CSRF token', 400)

        return await fn(request, *args, **kwargs)
    return wrapped


def validate_csrf_token(csrf_token, auth_secret=None):
    if auth_secret is None:
        auth_secret = Sanic.get_app().config.AUTH_SECRET
    try:
        jwt.decode(csrf_token, auth_secret, algorithms=[JWT_ALGORITHM])
    except jwt.exceptions.InvalidTokenError:
        return False
    return True


def build_csrf_token(auth_secret=None):
    if auth_secret is None:
        auth_secret = Sanic.get_app().config.AUTH_SECRET
    return jwt.encode({'r': random.random()}, auth_secret, algorithm=JWT_ALGORITHM)


def get_csrf_cookie(request):
    return request.cookies.get(CSRF_COOKIE)


def set_csrf_cookie(response, csrf_token=None, debug=None):
    if csrf_token is None:
        csrf_token = build_csrf_token()
    if debug is None:
        debug = Sanic.get_app().debug
    response.add_cookie(
        CSRF_COOKIE, csrf_token,
        secure=not debug,
        httponly=True,
        samesite='Strict',
    )
