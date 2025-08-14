'''
google.py: functions for verifying Google login tokens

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

import asyncio
import time

import aiohttp
from cryptography.x509 import load_pem_x509_certificate
import jwt
from sanic.log import logger


class GoogleLoginError(Exception):
    pass


async def verify_google_login(token_string, google_client_id):
    # Verify the Google JWT
    certs_dict = await get_google_certs()
    if certs_dict is None:
        logger.warning('Could not get Google certs')
        raise GoogleLoginError('Could not verify login with Google servers')
    header = jwt.get_unverified_header(token_string)
    cert = certs_dict[header['kid']].encode('ascii')
    public_key = load_pem_x509_certificate(cert).public_key()

    try:
        data = jwt.decode(token_string, public_key, algorithms=['RS256'], audience=google_client_id)
    except jwt.exceptions.InvalidTokenError as e:
        logger.warning(f'Invalid Google JWT: {e}')
        raise GoogleLoginError('Authorisation failed')

    return {
        k: v for k, v in data.items()
        if k not in {'iss', 'azp', 'aud', 'sub', 'nbf', 'jti', 'iat', 'exp'}
    }


google_certs_dict = None
google_certs_dict_expires = 0


async def get_google_certs():
    global google_certs_dict, google_certs_dict_expires

    now = time.time()
    if now < google_certs_dict_expires:
        return google_certs_dict

    async with aiohttp.ClientSession() as http_session:
        for i in range(3):
            async with http_session.get('https://www.googleapis.com/oauth2/v1/certs') as response:
                if response.status != 200:
                    logger.warning(f'Error {response.status} reading Google public keys')
                    await asyncio.sleep(1)
                    continue
                try:
                    google_certs_dict = await response.json()
                except Exception:
                    logger.error('Error decoding Google public key JSON')
                    return None
                break
        else:
            logger.warning('Giving up fetching Google public key after 3 tries')
            return None

    cache_control = response.headers.get('Cache-Control')
    bits = [bit.strip() for bit in cache_control.split(',')]
    for bit in bits:
        if bit.startswith('max-age='):
            try:
                google_certs_dict_expires = now + int(bit[len('max-age='):])
            except TypeError:
                logger.warning('Could not parse Google public key Cache-Control header')
            else:
                break

    return google_certs_dict
