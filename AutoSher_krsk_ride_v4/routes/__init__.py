"""
Пакет слоя представления бэкенда: HTML-страницы и REST API.
Backend presentation layer package: HTML pages and REST API.
"""
from .api import api
from .pages import pages

# Что экспортирует пакет. / What the package exports.
__all__ = ['api', 'pages']
