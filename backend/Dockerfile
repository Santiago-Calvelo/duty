FROM node:24-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# prisma.config.ts exige DATABASE_URL, pero generar el cliente no se conecta.
RUN DATABASE_URL=postgresql://build npx prisma generate
USER node
CMD ["sh", "-c", "npx prisma migrate deploy && exec node --import tsx src/server.ts"]
