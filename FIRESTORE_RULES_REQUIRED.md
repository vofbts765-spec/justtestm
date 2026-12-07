# Firestore rules integration required

The uploaded Media Hub ZIP did not contain `firestore.rules`, although `firebase.json` refers to that file. The existing deployed rules were therefore not replaced or guessed.

The new Watch page stores engagement data using these paths:

- `media/{mediaId}/reactions/{uid}` — one current Like/Dislike per verified member account.
- `media/{mediaId}/views/{uid}` — one view marker per verified member account and resource.
- `media/{mediaId}.likeCount`, `dislikeCount`, and `viewCount` — global counters shown to all visitors.

The page writes each reaction/view marker and its parent counter in one Firestore transaction. Before these features can work in production, the deployed Firestore rules must permit only a verified, active member to create/update their own reaction marker and create their own view marker once, while validating the matching counter change atomically. Public visitors should retain read-only access to published media. The fixed Admin UID already used by this project must retain its existing administrative permissions.

Do not replace the current rules with broad public write access. Merge the required checks into the project's actual existing rules. The actual rules file/export is needed to make that change without weakening the existing account, comment, and moderation protections.
