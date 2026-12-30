# API do Ramo. Os testes rodam no CI; aqui só empacotamos.
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --root-user-action=ignore -r requirements.txt \
 && useradd --system --uid 10001 ramo && mkdir -p /dados/arquivos && chown -R ramo /dados
COPY migracoes migracoes
COPY ramo ramo
RUN python -m compileall -q ramo
USER ramo
# MALLOC_ARENA_MAX: sem ele, o Linux guarda memória à toa para cada linha de execução.
ENV SPRING_PROFILES_ACTIVE=prod PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 MALLOC_ARENA_MAX=2
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --start-interval=2s --retries=4 \
  CMD ["python", "-S", "-c", "import http.client as h; c = h.HTTPConnection('127.0.0.1', 8080, timeout=4); c.request('GET', '/actuator/health/readiness'); raise SystemExit(c.getresponse().status != 200)"]
CMD ["python", "-m", "ramo"]
