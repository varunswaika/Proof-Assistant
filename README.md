# Proof-Assistant

A web app for practising proofs in set theory, Boolean algebra and propositional logic: pick a law, write the next line, and it checks the step.

![A set theory proof with one checked step](docs/screenshot.png)

## Try it

[varunswaika.github.io/Proof-Assistant](https://varunswaika.github.io/Proof-Assistant/). The demo has no back end, so logging in does not work there.

## Build and test

You need Node 24 and Python 3.12.

```sh
make check   # clean install, build, tests, back-end compile (what CI runs)
make test    # the proof engine tests
make dev     # the front end at http://localhost:3000
```

To run the back end as well: `pip install -r backend/requirements.txt`, copy `.env.example` to `.env`, run `make build`, then `python3 -m backend.app` and open http://localhost:40000. Setting up a class: [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md).

Finished prototype from 2025, used with a COMP9020 tutorial class at UNSW. Not an official UNSW product.

Status: [STATUS.md](STATUS.md). MIT licence.
