"""Automated data check for GESA offers.

Stage 0 (checker.fetcher)  - free: liveness, redirects, content hashing.
Stage 1 (checker.verify)   - billed: anchored field verification against the
                             offer's own sources.

Every finding is anchored: the model only ever compares the stored record
against text fetched from the offer's own source URLs, so a finding can always
be checked against a quote and a URL. There is deliberately no free-search
step - deciding "is this the same organisation in a different town?" is left to
a human, who is better at it.
Orchestration and budget enforcement live in checker.runner; the long-running
loop is check_worker.py at the app root.
"""
