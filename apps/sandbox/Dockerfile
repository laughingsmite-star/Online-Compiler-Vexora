FROM alpine:3.21

RUN apk add --no-cache gcc g++ musl-dev openjdk21-jdk nodejs

RUN addgroup -S sandbox && adduser -S -G sandbox sandbox

WORKDIR /app
COPY package.json ./
COPY apps/sandbox ./apps/sandbox
COPY packages/shared ./packages/shared

RUN npm --prefix packages/shared run build || true
USER sandbox

ENV PORT=4001
EXPOSE 4001

# Run in production with:
# docker run --rm --network=none --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --memory=256m --cpus=1 --pids-limit=64 -p 4001:4001 vexora-sandbox
CMD ["node", "apps/sandbox/dist/server.js"]
