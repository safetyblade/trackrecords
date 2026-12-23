# Public CARTLINK references · release 1.0.0

Use **Export CARTLINK Pack** or open /cartlink-export.html on the built site. Clear the initial selection before choosing a different game. Filter by title or edition and select matches. In the second list include or exclude matching records, categories or instrument panels. Filters alone do not change the selection. Expand the review for citations and template settings. Choose a new version for an update. Download each file.

In a CL-OPEN-01 build, import the JSON in CARTLINK management. Check the source, rights and requested instruments before granting access. Assign the new pack to a cartridge, open it in play, search and pin. A supplementary pack stays separate from the bundled snapshot and personal backup files. An existing installation needs the same edition set, provider and pack ID for a reviewed replacement. Replacing a selection removes omitted rows. Use the previous version option in management to recover the prior release. Do not remove a pack as an update step.

## Maintaining content

Run the product's normal database checks and build, then run the following command in this repository.

    node check-cartlink-pack.mjs

It reads the deployed HTML bundle and public snapshot, checks identities and round trips every partition. Keep stable game, platform, reference and instrument IDs, including checkpoint order. Cite the public source and document usage rights for each addition. Never place user state in public data. Preserve manual examples as examples. Review changes to coverage and record the data revision, changed editions, new or removed records, rights and pack version here for each release. The revision fingerprint identifies source data independently of Git and the deployment. It is not a signature.

The SDK source lives in ROMMachine/cartlink-sdk/export. Catalogue changes within the current shape require no regeneration of the exporter or APK. For adapter changes, run node cartlink-sdk/export/build.mjs .. from ROMMachine with sibling repositories, then rebuild and check each site. Compare release files before replacing multi-part installations. A changed boundary may move a record to a different pack, which does not migrate its state. Prefer game-specific files for long-running sessions. The host accepts 32 packs. No silent updates.

## Initial coverage

Counts are public reference groups before text pagination. Missing categories have no compatible source in this snapshot. Instrument presets are manual examples. No private sessions, saved builds, decks, notes or player scores are exported. Maps use only sample markers with accompanying licence text. No image assets are included.

    trackrecords tr-02-z8cojm 170 games 326 editions 3093 records 2 packs
    Game 326 groups in 326 editions
    Strategy 326 groups in 326 editions
    Circuits 978 groups in 127 editions
    Vehicles 539 groups in 190 editions
    Instruments 326 groups in 326 editions
    Schematics 577 groups in 75 editions
    Benchmarks 21 groups in 5 editions
