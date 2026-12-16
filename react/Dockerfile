# Development: Vite dev server with hot reload (src/, public/ and the configs are
# mounted by docker-compose.override.yml).
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js postcss.config.js tailwind.config.js ./
EXPOSE 5173
CMD ["npm", "run", "dev"]
