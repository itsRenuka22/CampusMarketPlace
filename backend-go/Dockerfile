# ---- Build a static binary
FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

# ---- Run it
FROM alpine:3.20
# CA certificates come from the build stage and timezone data is embedded in the
# binary, so this stage needs no package downloads.
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
RUN mkdir -p /data/uploads
# Runs as root on purpose: the uploads volume (EFS in AWS) was written by the
# old Java image as root. Tighten this once the new AWS setup is in place.
ENV SERVER_PORT=8080 \
    FILE_UPLOAD_DIR=/data/uploads
COPY --from=build /out/server /server
VOLUME ["/data/uploads"]
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=10 CMD ["/server", "-healthcheck"]
ENTRYPOINT ["/server"]
