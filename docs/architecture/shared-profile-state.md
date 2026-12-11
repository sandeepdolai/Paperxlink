# Shared profile data — local foundation

Both interfaces use `paperstish-project-v1`, a versioned localStorage record containing their synchronized views. This is a browser-local persistence layer, not account storage.

Fresh profiles use dashboard identity, links, social links and compatible appearance defaults. Existing legacy editor data takes precedence for shared fields when both old records exist; the original records `paperstish-v1` and `profile-editor-v2` are preserved unchanged for recovery. The canonical record is created on first successful save.

Shared mappings: name, bio, avatar, username, domain draft, ordered links and visibility, social addresses, text/image/video/music content, supported button style/shape/color, font, wallpaper, animation and list/grid layout. Stable IDs preserve advanced link attributes. Editor-only blocks, CSS, custom fonts and design details remain in the editor view; dashboard-only fields remain in its view. Some advanced styles, unsupported content types and custom typography have no equivalent rendering in the other interface. The dashboard preview and export are not a full-fidelity renderer for advanced editor designs. Uploads remain browser-local and storage quotas apply.

Changes synchronize on explicit save and navigation/reload. A revision check rejects stale writes from another tab; this is not a transactional multi-tab or multi-user database. A failed save must not be treated as successful. Authentication, server persistence, cross-device sync and full renderer consolidation remain separate work.

## Private database drafts

The first backend migration stores one private draft per Supabase Auth user. A row contains the dashboard and editor views together, a database revision and the last save time. Local mode uses the browser store. The configured signed-in frontend uses this database contract.

An authenticated client reads its row from `public.profile_drafts`. Zero rows means the user has no cloud draft. For a save, call `save_profile_draft(p_expected_revision, p_document)` with the revision from the last cloud read, or zero for the first cloud save. The document is `{schema: 1, dashboard, editor}`. Preserve both complete view objects, including custom fields. Keep the local storage revision separate from the cloud revision returned by the function.

The database derives ownership from the signed-in identity and commits both views atomically. Retrying the same payload and expected revision after a lost response returns the committed revision if it is still current. A conflicting edit returns `PT409`. Both editors fetch the latest row after a conflict and compare it with the version originally opened and the unsaved draft. Independent changes combine automatically. Name, bio, profile photo, page settings, links and content, and design are compared as separate groups across both views. Related list entries, ordering and layout positions stay together. When a group changed on both devices, a dialog shows the two versions. The user can choose per group or keep editing. Applying choices checks the reviewed revision again. A successful recovery reopens the page with the saved state and clears stale in-memory undo history. Deleting the auth user also removes that user's draft.

## Signed-in frontend

Set `PAPERSTISH_SUPABASE_URL` and `PAPERSTISH_SUPABASE_PUBLIC_KEY` when running `npm run build` to enable account mode. Use a Supabase publishable or legacy anon key. The configured build downloads the pinned Supabase browser SDK, verifies the package checksum and serves it with the app. A build without either variable retains browser-local editing. Never place service-role keys or provider secrets in frontend configuration.

Apply the draft and storage migrations to the intended Supabase project before using account mode. In Supabase Auth, enable the desired providers, configure Google and Apple credentials and register the provider callbacks. Set the site URL and allow the app’s exact `auth.html` redirect URL, including the hosting subdirectory. For email signup and passwordless sign-in, use the confirmation, magic-link and password-recovery templates in `supabase/templates/` with SMTP configured for delivery. Password recovery requests a Supabase password-reset code and verifies it as a recovery code before setting the new password.

Signed-in pages restore a session before loading a private draft. Dashboard and editor saves await the database revision. A rejected save leaves edits available in the open page. Browser-local profiles stay on the device; signing in starts from the account’s own data. A private cloud draft is not a published page. For integration tests, start a disposable local Supabase stack and run `python tests/cloud_sessions.py` with the browser-test dependencies installed.


## Private draft files

In a configured build, saving uploads images and custom fonts to the private Supabase Storage bucket `draft-assets`. Each account has its own directory. Filenames use a SHA-256 digest and a format extension, so repeated uses of the same bytes share an object. The draft records the references only after the uploads succeed. Existing drafts with inline media are converted on their next save. On opening a draft the client reads its referenced files with the active session, verifies each digest and restores the data URLs used by the editor and export.

Opening or saving a signed-in draft triggers a background cleanup of up to 50 unreferenced files uploaded over 24 hours ago. Inactive accounts are checked on their next visit. Cleanup considers media in both views. Retirement and draft saves take the same per-account database lock. Retired filenames stay reserved, so a delayed delete cannot remove a later upload of the same bytes. The next upload uses a numbered filename and verifies against the same content digest. Failed deletes retry on later opens and saves. When deleting an account, remove its files using the Storage API before removing the Auth user.
