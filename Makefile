.PHONY: dev build test check

# Serves the front end at http://localhost:3000. Logging in and saving
# need the back end too: python3 -m backend.app
dev:
	npm run dev

# Builds the static front end into dist/, with relative paths.
build:
	npm run build

# Checks the proof engine against the default laws.
test:
	npm test

# A clean install, the build, the tests, and a compile of the back end.
# CI runs this.
check:
	npm ci
	$(MAKE) build test
	python3 -m compileall -q backend
