# Security Specification & Data Invariants for PFC Calculator

This specification defines the security rules, invariants, and test payload assertions for the PFC & Calorie Tracker's Firebase integration.

## 1. Document Path Taxonomy
The following paths are stored in Cloud Firestore:
- `/users/{userId}`: Root user preference document. Contains goals, currentDate, and updatedAt.
- `/users/{userId}/items/{itemId}`: Subcollection containing logged food items for the current day.
- `/users/{userId}/favorites/{favId}`: Subcollection containing the user's saved favorite food items.
- `/users/{userId}/history/{historyId}`: Subcollection containing daily historical records.

## 2. Invariants & Data Validation Rules

### User Document `/users/{userId}`
1. **Access Control**: Read, create, and update are restricted to the owner (`request.auth.uid == userId`). Deletes are forbidden.
2. **Field Types & Content Constraints**:
   - `currentDate` must be a string up to 100 characters.
   - `goals` must be a Map with:
     - `calories` (number, 0 to 20,000)
     - `protein` (number, 0 to 1,000)
     - `fat` (number, 0 to 1,000)
     - `carbs` (number, 0 to 1,000)
   - `updatedAt` must be exactly the server timestamp (`request.time`).

### Food Items Subcollections `/users/{userId}/items/{itemId}` & `/users/{userId}/favorites/{favId}`
1. **Access Control**: Reads, creates, updates, and deletes are restricted to the owner (`request.auth.uid == userId`).
2. **Field Types & Content Constraints**:
   - `id` must be a string (up to 128 characters).
   - `name` must be a string (1 to 200 characters).
   - `protein` (number, 0 to 1,000).
   - `fat` (number, 0 to 1,000).
   - `carbs` (number, 0 to 1,000).
   - `calories` (number, 0 to 20,000).
   - `createdAt` must be exactly the server timestamp (`request.time`).

### Daily History Subcollection `/users/{userId}/history/{historyId}`
1. **Access Control**: Reads, creates, updates, and deletes are restricted to the owner (`request.auth.uid == userId`).
2. **Field Types & Content Constraints**:
   - `date` must be a string (up to 100 characters).
   - `protein` (number, 0 to 1,000).
   - `fat` (number, 0 to 1,000).
   - `carbs` (number, 0 to 1,000).
   - `calories` (number, 0 to 20,000).
   - `createdAt` must be exactly the server timestamp (`request.time`).

## 3. "Dirty Dozen" Payload Rejection Plan
The following invalid payloads MUST be rejected by the security rules:
1. **Unauthenticated Writes**: Any write to `users/{userId}` without a valid session.
2. **Cross-User Hijack**: User `alice` trying to write/read to/from `users/bob`.
3. **Invalid Goals Limits**: Setting goal calories to `25,000` or protein to `-50`.
4. **Stale / Spoofed Timestamps**: Creating an item with `createdAt` set to a client-side date rather than `request.time`.
5. **String Overflow**: Food names longer than 200 characters.
6. **Non-Numeric Macros**: Protein or fat set to boolean or string.
7. **Bypassing Document ID Poisoning Checks**: Item ID with invalid characters.
8. **Malicious Schema Injections**: Adding unapproved parameters to user documents.
