# 08 — Backend en la VPS y APK de prueba

Dirección pública: `https://duty.sage-eva.com.ar`. En la VPS, Docker corre Postgres (sin puertos abiertos) y la API, que escucha en `127.0.0.1:3010`. El Nginx que ya está en la VPS atiende el `https` y reenvía ahí.

En desarrollo el 3010 es la app web; en la VPS es la API, que es lo único que necesita el APK.

## 1. Levantar la base y la API

Con el repositorio clonado en la VPS. La primera vez, crear el `.env` y completar todos los valores:

```bash
cd duty/backend
cp .env.prod.example .env && chmod 600 .env
nano .env
```

Después, un solo comando. También sirve para actualizar, luego de `git pull`:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Genera el cliente de Prisma al construir la imagen y aplica las migraciones al arrancar. Comprobación: `curl http://127.0.0.1:3010/health` responde `{"status":"ok"}`. Registros: `docker compose -f docker-compose.prod.yml logs api`.

- `TOKEN_ENC_KEY` cifra los tokens de Hevy: si cambia, hay que volver a conectar la cuenta. Guardar una copia fuera de la VPS.
- `POSTGRES_PASSWORD` solo se aplica al crear la base; cambiarla después en `.env` no la cambia en Postgres.

## 2. Nginx y Hevy

```nginx
server {
    listen 80;
    server_name duty.sage-eva.com.ar;

    location / {
        proxy_pass http://127.0.0.1:3010;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

El `https` es obligatorio: por ejemplo, `certbot --nginx -d duty.sage-eva.com.ar`. Si Nginx corre en un contenedor, `127.0.0.1` no llega a la API: hay que ponerlo en la misma red de Docker y usar `http://api:3011`.

En la app OAuth de Hevy, **agregar** la redirect URI `https://duty.sage-eva.com.ar/oauth/callback`. Hevy exige que coincida con una de las registradas; la de desarrollo puede quedar.

## 3. APK

La dirección queda grabada en el APK (`eas.json`): si cambia, hay que generar otro. Con una cuenta de [Expo](https://expo.dev), desde la raíz del proyecto:

```powershell
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

`android.package` (`com.duty.planner`) se puede cambiar hasta publicar en Google Play; después no.

## Pendiente

- Backup automático fuera de la VPS (previsto en [07](07-database-schema.md)). Copia manual: `docker compose -f docker-compose.prod.yml exec -T db pg_dump -U duty duty > duty.sql`.
