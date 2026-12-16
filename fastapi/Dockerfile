FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

COPY requirements.txt /tmp/requirements.txt
RUN pip install --root-user-action=ignore -r /tmp/requirements.txt

# Same uid as a typical first desktop user, so files alembic writes into the
# bind-mounted source during development stay editable on the host.
RUN useradd --create-home --uid 1000 app && install -d -o app -g app /app
WORKDIR /app
COPY --chown=app:app ./app /app
USER app

ENV PORT=3001
EXPOSE 3001

# The API runs migrations first (prestart.sh), then uvicorn. The worker
# services override this command and do not migrate.
CMD ["sh", "-c", "./prestart.sh && exec uvicorn main:app --host 0.0.0.0 --port ${PORT} --workers ${WEB_CONCURRENCY:-1} --proxy-headers --forwarded-allow-ips='*'"]
