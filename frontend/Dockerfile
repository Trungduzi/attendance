FROM node:22-alpine AS development
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
ARG VITE_BASE_BE=http://localhost:8081/api
ARG VITE_WSS_URL=ws://localhost:8081/ws
ENV VITE_BASE_BE=$VITE_BASE_BE
ENV VITE_WSS_URL=$VITE_WSS_URL
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "80", "--strictPort"]

FROM development AS build
RUN npm run build

FROM nginx:alpine
RUN apk add --no-cache curl
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
