"""
Слой логики (Services): общая ошибка бизнес-правил.
Logic layer: common business-rule error.
"""


class ServiceError(Exception):
    """
    Ошибка бизнес-логики, которую слой API превращает в JSON-ответ с HTTP-кодом.
    Business-logic error that the API layer turns into a JSON response with an HTTP code.
    """

    def __init__(self, message, status=400):
        """
        :param message: текст ошибки для пользователя (на русском) / user-facing error text (Russian)
        :param status: HTTP-код ответа / HTTP response code
        """
        super().__init__(message)
        # Сообщение для пользователя. / User-facing message.
        self.message = message
        # HTTP-статус ответа. / HTTP response status.
        self.status = status
