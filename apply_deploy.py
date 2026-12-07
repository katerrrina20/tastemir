#!/usr/bin/env python3
"""
Подготовка проекта TasTemir к размещению на сервере.
Запускать из корня репозитория (там, где лежат папки back и frontend):

    python apply_deploy.py

Скрипт можно запускать повторно: уже внесённые изменения он пропускает.
Локальный запуск (ng serve + runserver) после изменений работает как раньше.
"""
import re
import sys
from pathlib import Path

ROOT = Path.cwd()
BACK = ROOT / 'back'
FRONT = ROOT / 'frontend'
MARK = '# >>> deploy settings (apply_deploy.py)'

if not (BACK / 'config' / 'settings.py').exists() or not (FRONT / 'src' / 'app').exists():
    sys.exit('Не вижу папок back/config/settings.py и frontend/src/app. '
             'Запустите скрипт из корня репозитория (где лежат back и frontend).')

done = []


def read(p):
    return p.read_text(encoding='utf-8')


def write(p, text):
    # newline='' чтобы не ломать существующие окончания строк
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


# 1. Общий адрес API -------------------------------------------------------
api_file = FRONT / 'src' / 'app' / 'core' / 'api-url.ts'
if not api_file.exists():
    write(api_file, """// Адрес API.
// Пока вы разрабатываете (ng serve на порту 4200) - обращаемся к Django на 127.0.0.1:8000.
// На сервере сайт и API живут на одном адресе, поэтому достаточно '/api'.
const isDevServer = typeof location !== 'undefined' && location.port === '4200';

export const API_URL = isDevServer ? 'http://127.0.0.1:8000/api' : '/api';
""")
    done.append('создан frontend/src/app/core/api-url.ts')

for name in ('auth', 'classes', 'trainer'):
    p = FRONT / 'src' / 'app' / 'core' / 'services' / f'{name}.service.ts'
    if not p.exists():
        print(f'  пропущен (нет файла): {p.relative_to(ROOT)}')
        continue
    text = read(p)
    if 'API_URL' in text:
        continue
    new = text.replace("private readonly API = 'http://127.0.0.1:8000/api';",
                       "private readonly API = API_URL;")
    if new == text:
        print(f'  ВНИМАНИЕ: в {p.relative_to(ROOT)} не нашёл строку с адресом API, поправьте вручную')
        continue
    nl = '\r\n' if '\r\n' in new else '\n'
    new = "import { API_URL } from '../api-url';" + nl + new
    write(p, new)
    done.append(f'изменён {p.relative_to(ROOT)}')

# 2. settings.py -----------------------------------------------------------
sp = BACK / 'config' / 'settings.py'
s = read(sp)
if MARK not in s:
    block = f"""

{MARK}
# Секретный ключ, DEBUG и адреса уже читаются из back/.env выше. Здесь - только то,
# что нужно для работы на сервере. Локальный запуск этот блок не меняет.
if not DEBUG:
    CSRF_TRUSTED_ORIGINS = ['https://' + h for h in ALLOWED_HOSTS if h not in ('localhost', '127.0.0.1')]
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

# Стили админки и собранный Angular раздаёт WhiteNoise.
STATIC_ROOT = BASE_DIR / 'staticfiles'
_sec = 'django.middleware.security.SecurityMiddleware'
if 'whitenoise.middleware.WhiteNoiseMiddleware' not in MIDDLEWARE:
    MIDDLEWARE.insert(MIDDLEWARE.index(_sec) + 1, 'whitenoise.middleware.WhiteNoiseMiddleware')

# Папка с собранным Angular (см. инструкцию: npm run build, затем копирование сюда).
FRONTEND_BUILD = BASE_DIR / 'frontend_build'
if FRONTEND_BUILD.exists():
    WHITENOISE_ROOT = FRONTEND_BUILD
    WHITENOISE_INDEX_FILE = True
# <<< deploy settings
"""
    write(sp, s.rstrip('\r\n') + block)
    done.append('дописан блок в конец back/config/settings.py')

# 3. urls.py ---------------------------------------------------------------
up = BACK / 'config' / 'urls.py'
u = read(up)
if 'spa_index' not in u:
    block = """


# >>> deploy: открытие страниц Angular по прямой ссылке (например /profile)
from django.conf import settings as _settings
from django.http import FileResponse, Http404
from django.urls import re_path


def spa_index(request, path=''):
    index = _settings.BASE_DIR / 'frontend_build' / 'index.html'
    if not index.exists():
        raise Http404('Angular не собран: нет back/frontend_build/index.html')
    return FileResponse(open(index, 'rb'), content_type='text/html')


urlpatterns += [re_path(r'^(?!api/|admin/|static/).*$', spa_index)]
# <<< deploy
"""
    write(up, u.rstrip('\r\n') + block)
    done.append('дописан блок в конец back/config/urls.py')

# 4. requirements.txt: добавляем whitenoise, остальное не трогаем -------------
rp = BACK / 'requirements.txt'
raw = rp.read_bytes()
if raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
    txt = raw.decode('utf-16')
else:
    txt = raw.decode('utf-8-sig')
if 'whitenoise' not in txt.lower():
    nl = '\r\n' if '\r\n' in txt else '\n'
    txt = txt.rstrip('\r\n') + nl + 'whitenoise>=6.6' + nl
    rp.write_bytes(txt.encode('utf-8'))
    done.append('back/requirements.txt: добавлен whitenoise (файл в UTF-8)')

# 5. .gitignore ------------------------------------------------------------
gp = ROOT / '.gitignore'
g = read(gp) if gp.exists() else ''
add = [x for x in ('back/staticfiles/',) if x not in g]
if add:
    write(gp, g.rstrip('\r\n') + '\n\n# Сервер\n' + '\n'.join(add) + '\n')
    done.append('.gitignore: база и staticfiles не попадут в git')

print('Готово.' if done else 'Ничего менять не пришлось - всё уже применено.')
for d in done:
    print(' -', d)
