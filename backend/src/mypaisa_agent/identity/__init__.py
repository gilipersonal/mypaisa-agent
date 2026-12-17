"""Pure checks of who is signing in (MA-109; docs/backend/auth-design.md §5.5): the broker's MAC (`broker.py`) now,
Google's token and the passkey's assertion with MA-185. It imports no layer above it, no AWS and none of the HTTP
and socket modules a lint-imports contract names (MA-109 review R4-c3). This file imports nothing, so a caller pays
only for what it names."""
