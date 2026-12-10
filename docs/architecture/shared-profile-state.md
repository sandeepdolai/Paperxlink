# Shared profile data — local foundation

Both interfaces use `paperstish-project-v1`, a versioned localStorage record containing their synchronized views. This is a browser-local persistence layer, not account storage.

Fresh profiles use dashboard identity, links, social links and compatible appearance defaults. Existing legacy editor data takes precedence for shared fields when both old records exist; the original records `paperstish-v1` and `profile-editor-v2` are preserved unchanged for recovery. The canonical record is created on first successful save.

Shared mappings: name, bio, avatar, username, domain draft, ordered links and visibility, social addresses, text/image/video/music content, supported button style/shape/color, font, wallpaper, animation and list/grid layout. Stable IDs preserve advanced link attributes. Editor-only blocks, CSS, custom fonts and design details remain in the editor view; dashboard-only fields remain in its view. Some advanced styles, unsupported content types and custom typography have no equivalent rendering in the other interface. The dashboard preview and export are not a full-fidelity renderer for advanced editor designs. Uploads remain browser-local and storage quotas apply.

Changes synchronize on explicit save and navigation/reload. A revision check rejects stale writes from another tab; this is not a transactional multi-tab or multi-user database. A failed save must not be treated as successful. Authentication, server persistence, cross-device sync and full renderer consolidation remain separate work.
