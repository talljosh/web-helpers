'''
login.py: functions for implementing login cookies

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

import time

import jwt
from sanic import Sanic, json
from sanic.log import logger

USER_COOKIE = 'pt_user'
JWT_ALGORITHM = 'HS256'


def set_user_cookie(response, username, auth_secret=None, debug=None):
    if auth_secret is None:
        auth_secret = Sanic.get_app().config.AUTH_SECRET
    if debug is None:
        debug = Sanic.get_app().debug

    token = {'u': username, 't': time.time()}
    cookie_value = jwt.encode(token, auth_secret, algorithm=JWT_ALGORITHM)
    response.add_cookie(
        USER_COOKIE, cookie_value,
        secure=not debug,
        httponly=True,
        samesite='Strict',
    )


def get_user_cookie(request):
    return request.cookies.get(USER_COOKIE)


def validate_username_from_cookie(request, auth_secret=None):
    if auth_secret is None:
        auth_secret = request.app.config.AUTH_SECRET
    user_cookie = get_user_cookie(request)
    if not user_cookie:
        return None

    try:
        token = jwt.decode(user_cookie, auth_secret, algorithms=[JWT_ALGORITHM])
    except jwt.exceptions.InvalidTokenError as e:
        logger.warning('Token error reading user cookie: %s', e)
        return None

    if token['t'] < time.time() - 60 * 60 * 24 * 366:
        logger.warning('Last login more than a year ago')
        return None

    return token['u']


def logout_user(response=None):
    if response is None:
        response = json({'result': 'ok'})
    response.delete_cookie(USER_COOKIE)
    return response
