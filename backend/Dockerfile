FROM node:20-alpine

WORKDIR /app

# Install production dependencies first (layer-cache friendly)
COPY package*.json ./
RUN npm install --omit=dev

# Copy source
COPY src ./src

EXPOSE 3001

CMD ["node", "src/index.js"]
