FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ARG NEXT_PUBLIC_RAG_API_BASE_URL=http://localhost:8000
ARG NEXT_PUBLIC_MULTI_AGENT_API_BASE_URL=http://localhost:8001
ARG NEXT_PUBLIC_YUNXIA_AGENT_API_BASE_URL=http://localhost:8002
ENV NEXT_PUBLIC_RAG_API_BASE_URL=$NEXT_PUBLIC_RAG_API_BASE_URL
ENV NEXT_PUBLIC_MULTI_AGENT_API_BASE_URL=$NEXT_PUBLIC_MULTI_AGENT_API_BASE_URL
ENV NEXT_PUBLIC_YUNXIA_AGENT_API_BASE_URL=$NEXT_PUBLIC_YUNXIA_AGENT_API_BASE_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV YUNXIA_INTERNAL_API_URL=http://yunxia-agent:8000
ENV PORT=3000
COPY --from=builder /app/public ./public
COPY --from=builder /app/content ./content
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
