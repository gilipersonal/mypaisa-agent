"""The DynamoDB single-table registry (ARCHITECTURE §4.1, §4.8; MA-270): typed keys, the serde at the wire, a client
that refuses a Scan, the transaction builder that refuses a write without its audit row, and signed cursors.

An adapter layer: it implements the ports in `repositories`, and only the composition root imports it."""
