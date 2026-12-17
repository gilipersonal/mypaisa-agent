# The local stack's api container (MA-387): the local ASGI app of scripts/local (the real create_app with MA-198's
# stand-ins for the chat api and the stream, and the scripted agent) on the backend's locked runtime dependencies.
# It is not the shipped `stream` image: that holds backend/src alone, and the stand-ins must never ship. Compose runs
# the shipped image too, under the `images` profile (compose.yaml). Built from the repo root:
#   docker compose -f scripts/local/compose.yaml build api
FROM ghcr.io/astral-sh/uv:0.13.15-python3.14-trixie-slim@sha256:7e6ab7c586d3c3f04c87402afbd6ff91173fc7b127f4ee76e89c57e95a7cfca6
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_FROZEN=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app/backend
# Dependencies from the lock alone first, so a change to the code reuses this layer; the dev group never comes in.
COPY backend/pyproject.toml backend/uv.lock backend/README.md backend/.python-version ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --no-dev --no-install-project
COPY backend/src ./src
RUN --mount=type=cache,target=/root/.cache/uv uv sync --no-dev
COPY scripts/local /app/scripts/local
RUN useradd --uid 10001 --no-create-home mypaisa
USER mypaisa
ENV MYPAISA_LOCAL_DOCKER=1 \
    MYPAISA_ENVIRONMENT=local
EXPOSE 8787
ENTRYPOINT ["/app/backend/.venv/bin/python", "/app/scripts/local/run.py", "--docker"]
