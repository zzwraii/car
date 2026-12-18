"""
Слой представления (Presentation) бэкенда: HTML-страницы.
Backend presentation layer: HTML pages.
"""
from flask import Blueprint, render_template

# Blueprint для HTML-страниц. / Blueprint for HTML pages.
pages = Blueprint('pages', __name__)


@pages.get('/')
def index():
    """
    Главная страница (одностраничное приложение).
    Main page (single-page application).
    """
    return render_template('index.html')
