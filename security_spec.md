# Security Spec — PAUD Uniform Packing Checklist (Firestore)

## Data Invariants
1. Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`).
2. `school_checklists/{schoolId}` documents are publicly readable (contain no PII, emails, or secret keys) and listable only when filtered within the 3 allowed districts (`Bengalon`, `Sangatta Selatan`, `Sangatta Utara`).
3. Every write (`create`/`update`) to `school_checklists/{schoolId}` must:
   - Validate `isValidId(schoolId)` and `isValidSchoolChecklist(incoming())`.
   - Enforce exact key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
   - Keep `kecamatan` immutable after creation.
   - Enforce server timestamp `updatedAt == request.time`.
   - Create a brand-new `write_proofs/{proofId}` document in the same atomic batch (`!exists(...) && existsAfter(...)`).
4. `sync_guard/config` is write-once (`allow read, update, delete: if false;`) storing only a 32-byte SHA-256 hash (`keyHash`).
5. `write_proofs/{proofId}` is write-only (`allow read, update, delete: if false;`), verifying `hashing.sha256(incoming().key.toUtf8())` matches `sync_guard/config.keyHash`.

## Red-Team Test Payloads (Expected: PERMISSION_DENIED)
1. Direct `setDoc` to `school_checklists/bengalon__kb-al-ghozali` without a `write_proofs` batch doc.
2. Replaying an existing `lastProofId` on a subsequent `updateDoc`.
3. Creating `write_proofs/p1` with a wrong 64-char hex `key`.
4. Reading `sync_guard/config` or `write_proofs/p1` from any client.
5. Overwriting or deleting `sync_guard/config` after initial creation.
6. Updating `school_checklists/{id}` with an extra ghost field (`isAdmin: true`).
7. Changing `kecamatan` on an existing `school_checklists/{id}` document.
8. Passing a client-forged `updatedAt` timestamp instead of `serverTimestamp()`.
9. Injecting a `penerima` string longer than 120 chars or `catatan` longer than 500 chars.
10. Injecting a `checkedRecordIds` list larger than 50 entries.
11. Using a document ID containing invalid characters or length > 128.
12. Deleting a `school_checklists/{id}` document.
