'''
boots.py: simplify the boilerplate for setting up a sanic/tortoise server.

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
import os
from pathlib import Path
import uuid

import aerich
from sanic import Sanic
from sanic.log import logger
from tortoise import Tortoise, Model, fields, connections


here = Path(__file__).absolute().parent


class BaseSiteModel(Model):
    auth_secret = fields.TextField(default=lambda: uuid.uuid4().hex)
    google_client_id = fields.TextField()

    @classmethod
    async def create_initial_instance(cls):
        google_client_id = os.environ.get('INITIAL_GOOGLE_CLIENT_ID')
        if not google_client_id:
            logger.error('On first run, please pass INITIAL_GOOGLE_CLIENT_ID environment variables.')
            raise RuntimeError('Please specify INITIAL_GOOGLE_CLIENT_ID environment variables for first run')
        site = cls(
            google_client_id=google_client_id,
        )
        await site.save()
        return site

    def apply_app_config(self, app):
        app.config.AUTH_SECRET = self.auth_secret


class BaseUserModel(Model):
    details = fields.JSONField()
    admin = fields.BooleanField(default=False)


def make_app(app_name, orm_config, *, js_pages=(), static_path=here / 'static'):
    app = Sanic(app_name)
    app.static('/', static_path)
    for page_name in js_pages:
        app.static(f'/{page_name}', static_path / 'jsloader.html', name=page_name or '_home')

    app.ctx.db = None
    app.ctx.orm_config = orm_config
    app.register_listener(init_orm, 'before_server_start')
    app.register_listener(close_orm, 'after_server_stop')
    return app


async def init_orm(app=None, orm_config=None, *, migrations_location=here / 'migrations'):
    orm_config = orm_config or app.ctx.orm_config
    aerich_command = aerich.Command(tortoise_config=orm_config, location=str(migrations_location))

    await Tortoise.init(config=orm_config)
    await aerich_command.init()

    try:
        await aerich_command.init_db(safe=True)
    except FileExistsError:
        pass
    await aerich_command.upgrade(run_in_transaction=True)

    if app:
        Site = app.ctx.orm_config.get('boots', {}).get('site_model')
        if Site:
            if await Site.all().count():
                site = await Site.get()
            else:
                site = await Site.create_initial_instance()
            site.apply_app_config(app)


async def close_orm(app=None):
    await connections.close_all()
