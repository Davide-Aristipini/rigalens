# Build from the project root: docker build -f frontend/Dockerfile .
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app
RUN chown node:node /app
USER node
ENV NG_CLI_ANALYTICS=false
COPY --chown=node:node frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY --chown=node:node frontend/angular.json frontend/tsconfig*.json ./
COPY --chown=node:node frontend/src/ ./src/
COPY --chown=node:node frontend/public/ ./public/
ARG BUILD_CONFIGURATION=production
RUN npm run build -- --configuration="$BUILD_CONFIGURATION" --source-map=false

FROM nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce AS server
RUN mkdir -p /runtime/lib /runtime/usr/lib /runtime/tmp \
    && chmod 1777 /runtime/tmp \
    && cp -a /lib/ld-musl-* /lib/libc.musl-* /runtime/lib/ \
    && cp -L /usr/lib/libssl.so.3 /usr/lib/libcrypto.so.3 /usr/lib/libpcre2-8.so.0 /usr/lib/libz.so.1 /runtime/usr/lib/

FROM scratch AS web
COPY --from=server /runtime/ /
COPY --from=server /usr/sbin/nginx /usr/sbin/nginx
COPY --from=server /usr/share/licenses/nginx/ /usr/share/licenses/nginx/
COPY --from=server /bin/busybox /bin/busybox
COPY --from=server /etc/nginx/mime.types /etc/nginx/mime.types
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/codesentry/browser/ /srv/codesentry/
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=4s --start-period=5s --retries=3 \
    CMD ["/bin/busybox", "wget", "-q", "-Y", "off", "-T", "3", "-O", "/dev/null", "http://127.0.0.1:8080/"]
ENTRYPOINT ["/usr/sbin/nginx", "-e", "/dev/null", "-g", "daemon off;"]

FROM web AS static
COPY deploy/static.conf /etc/nginx/routes.conf
RUN ["/usr/sbin/nginx", "-e", "/dev/null", "-t"]

FROM web AS local
COPY deploy/local.conf /etc/nginx/routes.conf
RUN ["/usr/sbin/nginx", "-e", "/dev/null", "-t"]
