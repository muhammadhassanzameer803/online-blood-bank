# onlinebloodbank

A BloodConnect Flutter prototype for discovering blood donation opportunities,
submitting requests, and viewing related app flows.

## Run

1. Install and configure Flutter.
2. From the project directory run `flutter pub get`.
3. Set a Google Maps Android API key in the environment before building:
   `GOOGLE_MAPS_API_KEY=your_restricted_key`
4. Run `flutter run`.

For release builds, use a key restricted to the application's package and
certificate SHA-1, and provide it through the environment or a local secure
build configuration rather than committing it to source control.

## Security status

This repository is an offline UI prototype. Login and registration do not have
a production identity provider or backend: credentials are not persisted or
authenticated. Password fields enforce a stronger input policy in the UI, but
production authentication requires a secured API, password hashing performed
server-side, secure session handling, transport security, rate limiting,
authorization checks, and an appropriate secrets-management setup.
