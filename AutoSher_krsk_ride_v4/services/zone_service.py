"""
Слой логики (Services): серверная проверка геозон при завершении аренды.
Logic layer: server-side geozone check when a rental is finished.

Правила совпадают с static/js/services/zone-service.js: клиент показывает подсказку,
а окончательное решение принимает сервер.
The rules mirror static/js/services/zone-service.js: the client shows a hint,
the server makes the final decision.
"""
import json

from .errors import ServiceError

# Допуск для проверки «точка на границе». / Tolerance for the "point on the edge" check.
EDGE_EPSILON = 1e-10


def load_zones(path):
    """
    Прочитать зоны из JSON-файла.
    Read zones from the JSON file.
    """
    with open(path, 'r', encoding='utf-8') as zones_file:
        return json.load(zones_file)


def point_in_polygon(lat, lng, polygon):
    """
    Лежит ли точка внутри многоугольника (ray casting); граница считается внутренней.
    Whether a point is inside a polygon (ray casting); the edge counts as inside.

    :param polygon: вершины [[lat, lng], ...] / vertices [[lat, lng], ...]
    """
    inside = False
    previous = len(polygon) - 1
    for index in range(len(polygon)):
        ay, ax = polygon[previous]
        by, bx = polygon[index]
        cross = (lng - ax) * (by - ay) - (lat - ay) * (bx - ax)
        if (abs(cross) < EDGE_EPSILON
                and min(ax, bx) <= lng <= max(ax, bx)
                and min(ay, by) <= lat <= max(ay, by)):
            return True
        if (ay > lat) != (by > lat) and lng < (bx - ax) * (lat - ay) / (by - ay) + ax:
            inside = not inside
        previous = index
    return inside


def validate_finish_location(lat, lng, zones):
    """
    Разрешить завершение аренды только в пункте возврата.
    Allow finishing a rental at a collection point only.

    Приоритет: запретная зона → вне границы → пункт возврата.
    Priority: prohibited zone → outside boundary → collection point.

    :raises ServiceError: 400, если завершать здесь нельзя / 400 if finishing here is not allowed
    """
    for zone in zones['prohibited_zones']:
        if point_in_polygon(lat, lng, zone['coordinates']):
            raise ServiceError(f'Завершение аренды запрещено: {zone["name"]}')
    if not point_in_polygon(lat, lng, zones['travel_boundary']['coordinates']):
        raise ServiceError('Завершение аренды за границей зоны поездок запрещено')
    if not any(point_in_polygon(lat, lng, point['coordinates'])
               for point in zones.get('collection_points', [])):
        raise ServiceError('Завершить аренду можно только в отмеченном пункте возврата «С»')
