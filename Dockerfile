FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Os dados ficam em /app/data — monte um volume aqui para não perder times e elencos.
CMD ["node", "src/index.js"]
