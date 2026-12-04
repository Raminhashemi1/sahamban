# Store screenshot capture — signed Release 1.0.4

The guarded `release-screenshot-capture` job in `.github/workflows/android-pilot-debug.yml` installs the exact signed APK from workflow run `47393245621`, verifies its SHA-256, and captures genuine Android emulator screenshots without entering real portfolio data.

It runs only when a push commit message contains `[capture-screenshots]`. The resulting images are evidence assets and must be visually reviewed before submission.
