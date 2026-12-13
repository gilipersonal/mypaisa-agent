"""Pure checks of who is signing in (MA-109; docs/backend/auth-design.md §5.5): the broker's MAC (`broker.py`) now,
Google's token and the passkey's assertion with MA-185. Nothing here does I/O, and it imports no layer above it, no AWS
and no HTTP: a lint-imports contract holds it. This file imports nothing, so a caller pays only for what it names."""
