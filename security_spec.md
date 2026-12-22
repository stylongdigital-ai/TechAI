# TechAI Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation (PII & Private Workspace)**: Every document under `/users/{userId}` (profile containing email, conversations, messages, projects, library) is strictly readable and writable only by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Master Gate for Subcollections**: A message at `/users/{userId}/conversations/{conversationId}/messages/{messageId}` can only be created or read when its parent conversation exists and belongs to `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `id`, and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` fields must equal `request.time`.
4. **No Shadow Fields or Unbounded Strings**: Every `create` checks both `hasAll` and `hasOnly`. Every `update` invokes `isValid[Entity](incoming())` and checks `affectedKeys().hasOnly([...])`. Every string has strict min/max `.size()` bounds.
5. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) verifies `isValidId()` matching `^[a-zA-Z0-9_\-]+$` (<= 128 chars).

## 2. Dirty Dozen Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Cross-user profile read**: User B executes `get /users/userA`.
2. **Unverified email spoofing**: Authenticated user with `email_verified: false` writes `/users/{uid}`.
3. **Shadow field injection on profile create**: Include `isAdmin: true` in `/users/{uid}` payload.
4. **Owner UID spoofing on conversation create**: User A creates `/users/userA/conversations/c1` with `ownerId: "userB"`.
5. **Client timestamp forgery**: Create conversation with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
6. **Immutable field tampering on update**: Update conversation changing `ownerId` or `createdAt`.
7. **Orphaned message creation**: Create `/users/userA/conversations/nonExistent/messages/m1` when parent conversation does not exist.
8. **Value poisoning on title update**: Update conversation `title` with a 500-character string (exceeds max 120).
9. **ID poisoning**: Create project with ID longer than 128 characters or containing special symbols (`"bad$id!"`).
10. **Invalid enum role on message**: Create message with `role: "system"`.
11. **Oversized message payload**: Create message with `content` > 24,000 characters.
12. **Blanket list query by non-owner**: User B executes `list /users/userA/conversations`.
