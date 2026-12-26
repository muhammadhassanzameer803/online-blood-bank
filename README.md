# BloodConnect

Ask for blood when someone needs it, or answer a request close to you. One app for Android, iPhone and the web.

**Live:** https://online-blood-bank-pi.vercel.app

## What it does

- **Find donors** on a map or in a list, by blood group and distance. Only people who can give to the patient, are available and have rested 90 days are shown.
- **Hospitals and blood banks** nearby, with phone numbers and directions.
- **Ask for blood.** Suitable donors within 50 km get a notification inside the app. Requests can be shared as a link.
- **Offer or invite.** A chat and phone numbers open only after both people agree.
- **Smart form.** Describe the need in English, Urdu or Roman Urdu and the request is filled in for you to check.
- **Helper.** Answers questions about giving blood.
- **Confirmed donations** are kept as history and start the donor's rest period.
- **Privacy.** Short names and positions rounded to about 1 km, blocking, and account deletion.

## Built with

| Part | Technology |
| --- | --- |
| App (Android, iOS, web) | Expo, React Native, Expo Router, TypeScript, Reanimated |
| Map | Leaflet with OpenStreetMap; hospitals from the Overpass API. Free, no key |
| API | Node.js and Express, on Vercel Functions |
| AI | Claude, through the Anthropic SDK, when a key is set. Without one, a built-in reader and guide answer |
| Database | PostgreSQL on Neon. Development and tests use PGlite, PostgreSQL inside Node |

## Run it

Needs Node.js 24.

```sh
npm install
npm run build:web
npm run server      # http://localhost:4000
```

Without `DATABASE_URL`, data is kept in memory and disappears when the server stops.

On a phone, with the server running, put your computer's address in place of the example:

```sh
EXPO_PUBLIC_API_URL=http://192.168.1.5:4000 npx expo start
```

## Check it

```sh
npm test
npm run typecheck
```

## Publish it

- **Website and API:** `vercel deploy --prod`. The project needs one environment variable, `DATABASE_URL`. Tables are created on the first start. To turn on AI, add `ANTHROPIC_API_KEY`; `AI_DAILY_LIMIT` (300) caps the calls a day and `AI_MODEL` picks the model.
- **Android app:** `eas build --platform android --profile preview`
- **Update an installed app:** `eas update --channel preview --environment preview`

## Folders

- `src/app` screens, `src/components` shared parts, `src/lib` data and rules
- `server` the API, `server/migrations` the tables, `api` the entry point on Vercel
- `public` the map page and web files, `test` the tests
- `flutter-prototype` the first version, a Flutter interface that did not save anything
- `docs` the project report

BloodConnect helps people find each other. It does not replace a hospital, a blood bank or an emergency service.

A student project by Muhammad Hassan Zameer.
