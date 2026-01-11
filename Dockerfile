FROM golang:1.22-alpine AS builder

WORKDIR /build

COPY go.mod go.sum ./
RUN go mod download

COPY cmd ./cmd

RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o server cmd/server/main.go

FROM gcr.io/distroless/static:nonroot

COPY --from=builder /build/server /

USER nonroot:nonroot

ENTRYPOINT ["/server"]
