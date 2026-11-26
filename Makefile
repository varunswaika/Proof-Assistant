.PHONY: check lint

check:
	npm ci
	npm run build
	python3 -m compileall -q backend
