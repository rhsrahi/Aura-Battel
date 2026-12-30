# Aura Battle BD — Security Specification

## Data Invariants
1. **Owner-Isolated Profiles & History**: A player's `/players/{ownerUid}`, `/players/{ownerUid}/ai_messages/{messageId}`, and `/players/{ownerUid}/match_history/{matchId}` documents can only be read or mutated by the verified Firebase user whose `request.auth.uid == ownerUid`.
2. **Zero PII in Firestore**: Emails, phone numbers, addresses, and 4-digit PINs or PIN hashes are never written to Firestore. PIN authentication remains exclusively on the Express backend with `scrypt` hashing.
3. **Non-PII Public Daily Board**: `/daily_boards/{cycleId}/ranks/{ownerUid}` contains only display metadata (`playerId`, `username`, `rankTitle`, `dailyAura`, `roundsToday`, `cycleId`, `ownerId`, `updatedAt`). Only verified users can read rows matching the exact `cycleId` path variable, and users may only write their own `ownerUid` rank document.
4. **Verified Identity & Temporal Integrity**: All writes require `request.auth != null && request.auth.token.email_verified == true`. Creation timestamps must equal `request.time`, and update timestamps must equal `request.time`.
5. **Strict Keys & Size Boundaries**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), string length limits, regex ID patterns, and integer bounds (`dailyAura` bounded to `[-1000000, 1000000]`, `roundsToday` non-negative, `auraDelta` bounded to `[-500, 500]`).

## Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Shadow Field Injection on Profile Create**: Adding `"isAdmin": true` to `/players/{uid}`.
2. **Identity Spoofing on Profile Create**: Setting `"ownerId": "someone-else"` in `/players/{uid}`.
3. **Unverified Email Write**: Creating `/players/{uid}` when `email_verified` is `false`.
4. **Client Timestamp Forgery**: Setting `"createdAt"` to a client-supplied past date instead of `request.time`.
5. **Oversized Document ID Poisoning**: Creating `/players/{uid}/ai_messages/` with a 200-char random string ID.
6. **Cross-User AI History Read**: Reading `/players/{otherUid}/ai_messages/{msgId}` as `{myUid}`.
7. **Out-of-Bounds `auraDelta` on AI Message**: Writing `"auraDelta": 999999` inside an `AiMessage`.
8. **Cross-User Daily Board Write**: Writing `/daily_boards/2026-12-29/ranks/{otherUid}` as `{myUid}`.
9. **Daily Board Cycle Mismatch**: Writing `"cycleId": "2099-01-01"` under `/daily_boards/2026-12-29/ranks/{uid}`.
10. **PII Leak Field on Daily Board**: Adding `"email": "x@y.com"` to a `DailyRankEntry`.
11. **Immutable `playerId` Tampering**: Updating `playerId` or `createdAt` on an existing `/players/{uid}`.
12. **Invalid Match Outcome Enum**: Writing `"outcome": "rigged"` into `/players/{uid}/match_history/{matchId}`.
