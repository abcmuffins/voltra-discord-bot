FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core fonts-noto-core && fc-cache -f && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
RUN npm install --omit=dev --include=optional && npm ls --omit=dev && node --input-type=module -e "await import('dotenv/config'); await import('discord.js'); await import('sharp'); console.log('VOLTRA dependencies verified')"
CMD ["node", "index.js"]
