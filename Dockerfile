FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node client ./client
COPY --chown=node:node server ./server
COPY --chown=node:node shared ./shared
COPY --chown=node:node build.js ./
COPY --chown=node:node scripts ./scripts
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["npm","start"]
