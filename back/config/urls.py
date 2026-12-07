from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
]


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
