# Vite dev server in a container. No nginx: nginx is only for static production builds.
FROM node:22-alpine
WORKDIR /app
RUN npm install -g pnpm@11.27.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
EXPOSE 3334
CMD ["pnpm", "exec", "vite", "--host", "0.0.0.0", "--port", "3334"]
