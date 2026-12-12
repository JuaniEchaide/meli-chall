# TradeRadar MVP

Dashboard de señales por velas japonesas: Binance (velas cerradas) → indicadores → Claude o Gemini + reglas RAG → Neon → Telegram.

## Flujo
`/api/cron` (EventBridge, cierre de vela) o `POST /api/analyze` → `lib/pipeline.ts`:
1. `lib/market.ts` + `lib/indicators.ts`: velas cerradas, ATR%, volume_ratio (vs. 20 velas previas), soporte/resistencia.
2. `lib/analyze.ts` + `lib/llm.ts`: Claude (por defecto) o Gemini (`LLM_PROVIDER=gemini`) con salida JSON estructurada (`lib/schema.ts`); `sanitize` fija metadata/ATR/volumen/deep link desde los datos y descarta señales incoherentes.
3. `lib/db.ts`: inserta en Neon (`db/schema.sql`), una fila por vela (idempotente).
4. `lib/notify.ts`: alerta Telegram si confianza ≥ `ALERT_MIN_CONFIDENCE`.

## Puesta en marcha
```
cp .env.example .env.local   # completar claves
npm i && npm run db:migrate && npm run dev
npm test
```
Amplify: conectar el repo (usa `amplify.yml`), cargar las variables de `.env.example` y programar `GET /api/cron` (header `x-api-secret`) en EventBridge Scheduler.

## Notas
- Amplify (Lambda) no mantiene WebSockets: el dashboard hace polling cada 5 s. Para push real, añadir API Gateway WebSocket o un servicio gestionado.
- Reglas RAG: `lib/rag.ts` trae solo #14 y #08; reemplazar `retrieveRules` por búsqueda vectorial (pgvector en Neon).
