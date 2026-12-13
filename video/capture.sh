#!/bin/sh
# Use a new Testcontainers database and a dedicated loopback Next instance.
set -eu
cd "$(dirname "$0")"
mkdir -p work
fixture="$(pwd)/work/fixture.json"
(
  cd ../src/api
  PIPQUIZ_TOUR_FIXTURE="$fixture" dotnet test --filter FullyQualifiedName~TourTests
)
node capture.mjs
