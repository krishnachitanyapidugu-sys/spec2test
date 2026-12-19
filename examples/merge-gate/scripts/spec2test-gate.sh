#!/bin/sh
# Spec2Test merge gate. Sends every JUnit result of this pipeline to Spec2Test, prints its answer
# and fails the step unless every acceptance criterion of the PR's Jira story has a passing test.
# Needs the secured repository variable SPEC2TEST_GATE_URL (the Spec2Test web trigger URL).
set -u
failed=0
for f in test-results/*.failed; do
  if [ -e "$f" ]; then echo "A test step failed: $(cat "$f")"; failed=1; fi
done
if [ -z "${BITBUCKET_PR_ID:-}" ]; then
  echo "Not a pull-request pipeline: no acceptance gate, only the test result."
  exit "$failed"
fi
if [ -z "${SPEC2TEST_GATE_URL:-}" ]; then
  echo "SPEC2TEST_GATE_URL is not set: add it under Repository settings > Repository variables (secured)."
  exit 1
fi
cat test-results/*.xml > /tmp/junit.xml 2>/dev/null || : > /tmp/junit.xml
code=$(curl -sS -o /tmp/gate.txt -w '%{http_code}' -X POST -H 'Content-Type: application/xml' \
  --data-binary @/tmp/junit.xml \
  "${SPEC2TEST_GATE_URL}?pr=${BITBUCKET_PR_ID}&commit=${BITBUCKET_COMMIT}&build=${BITBUCKET_BUILD_NUMBER}")
cat /tmp/gate.txt
# 409: the PR has a newer commit; that commit's own pipeline decides.
[ "$code" = "409" ] && exit 0
[ "$code" = "200" ] && [ "$failed" = "0" ]
