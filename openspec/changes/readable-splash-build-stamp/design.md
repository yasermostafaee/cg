# Design — readable splash build stamp

`@cg/splash-kit` computes the structured `__CG_BUILD__` object and formats the release
version and build date into the splash HTML before application JavaScript starts.

The app bundlers, installer packer and Setup preview use the shared Git helper. It asks Git
for a unique prefix at least eight characters long and keeps a longer prefix when Git needs
one to distinguish objects. CG Control's Station setup presents the result in an isolated
left-to-right span. Source-only builds keep the `nogit` fallback and omit the visible build
identifier in Station setup and Setup.
