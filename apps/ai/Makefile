# Mercury AI bridge — build, run, test, release
# The Go module lives in apps/ai (module mercury.ai/bridge).

BIN      := mercury-bridge
GO       ?= go
MAIN     := ./bridge
VERSION  ?= $(shell date -u +%Y%m%d)
DIST     := dist
TARGETS  := linux/amd64 linux/arm64 darwin/amd64 darwin/arm64 windows/amd64 android/arm64

# ---- build ------------------------------------------------------------

.PHONY: build
build:
	$(GO) build -trimpath -o $(BIN) $(MAIN)

.PHONY: run
run: build
	MERCURY_PORT=$${MERCURY_PORT:-1234} ./$(BIN)

.PHONY: vet
vet:
	$(GO) vet ./...

.PHONY: test
test:
	$(GO) test ./...

.PHONY: fmt
fmt:
	$(GO) fmt ./...

.PHONY: clean
clean:
	rm -f $(BIN) $(DIST)/*

# ---- contracts (packages/contracts) ------------------------------------

.PHONY: proto
proto:
	./scripts/build_proto.sh

.PHONY: mock
mock:
	./scripts/build_mock.sh

# ---- release -----------------------------------------------------------

.PHONY: release
release: $(TARGETS:%=release-%)

release-%:
	@os=$$(cut -d/ -f1 <<< $@ | sed s/release-//); arch=$$(cut -d/ -f2 <<< $@); \
	mkdir -p $(DIST); \
	CGO_ENABLED=0 GOOS=$$os GOARCH=$$arch $(GO) build -trimpath \
		-ldflags "-s -w" -o $(DIST)/$(BIN)-$$os-$$arch $(MAIN); \
	echo built $(DIST)/$(BIN)-$$os-$$arch

# ---- docker ------------------------------------------------------------

.PHONY: docker-build
docker-build:
	docker build -t mercury/ai -f Dockerfile ..

.PHONY: docker-up
docker-up:
	docker compose up -d
