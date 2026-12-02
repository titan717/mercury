# Mercury AI bridge. NOTE: written for a container runtime; not yet tested
# on a machine with Docker (see docs/PROGRESS.md).
FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY pkg ./pkg
COPY bridge ./bridge
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /out/mercury-bridge ./bridge

FROM alpine:3.20
RUN adduser -D -u 10001 mercury && apk add --no-cache ca-certificates tzdata git
USER mercury
WORKDIR /home/mercury
COPY --from=build /out/mercury-bridge /usr/local/bin/mercury-bridge
# loopback by default; set MERCURY_BIND=0.0.0.0 only behind a TLS proxy
EXPOSE 1234 1235
ENV MERCURY_PORT=1234
ENTRYPOINT ["/usr/local/bin/mercury-bridge"]
CMD ["--hub-port", "1235"]
