FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3080 \
    STORAGE_DIR=/app/storage
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p /app/storage && chown -R node:node /app
USER node
EXPOSE 3080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:3080/health || exit 1
CMD ["node", "server.js"]
