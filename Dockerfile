# JANA/1 ISB archive — Northflank / Docker deploy
FROM node:20-alpine
WORKDIR /app

# instaluj jen runtime závislosti (express, express-session)
COPY package*.json ./
RUN npm install --omit=dev

# zkopíruj zbytek (server.js, public/, data/ se spisy + media)
COPY . .

# bezpečné cookies přes HTTPS (server používá app.set('trust proxy',1))
ENV NODE_ENV=production
# server poslouchá na process.env.PORT || 3000
ENV PORT=3000
EXPOSE 3000

CMD ["npm","start"]
