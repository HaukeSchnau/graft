# Effect UI screens in Expo Router

Expo Router owns the native stack. Each route mounts an Effect UI component through
`effect-ui-react`. The app uses Expo SDK 58 and the default Metro configuration.

## Create an app

From the repository root, use Bash, Git, jq, tar, Bun, and Node.js. Choose a directory
outside this workspace for the new app.

```sh
bash scripts/pack-template.sh router /tmp/graft-router.tgz
cd /tmp
bunx create-expo-app GraftRouter --template /tmp/graft-router.tgz
cd GraftRouter
bun run ios      # or bun run android
```

The archive contains local copies of `@graft/router` and `@graft/expo` under `graft/`.
You can use the template before those packages ship on npm. Both commands build a
native debug app without the Expo dev launcher. Keep the default simulator signing
settings so SecureStore can access the Keychain.

`bunx tsrs --noEmit` type-checks the app. The scripts set `EXPO_NO_TYPESCRIPT_SETUP`, because Expo
otherwise starts only with the `typescript` package installed.

## Try the routes

- Open `graft://row/17` and tap **Add one**. The counter should read 18. Swipe from
  the left edge on iOS or use Android Back to return home. The stack anchors deep
  links at `index` even on a cold launch.
- Open `graft://row/abc` to see the invalid parameter message.
- Open `graft://sign-in` or tap **Sign in**. Use made-up credentials. The local demo
  accepts any nonempty pair, stores a demo token with SecureStore, and requests
  success haptics. Replace the function passed to `SignIn.layer` with your own
  authentication service before using real credentials.

[The counter](app/row/%5Bid%5D.tsx) uses one schema for the route and the component's
props. `effectRoute(Screen, { params, layer, invalidParams })` decodes local search
parameters before mounting the screen. Supply a layer for any services the screen
requires. Invalid input renders `invalidParams` or nothing if you omit it.

## Inspect messages

Run `bun run devtools` in the generated app. On Android, run
`adb reverse tcp:4774 tcp:4774` so the emulator can reach the server over loopback.
The iOS simulator uses the Mac's loopback interface.

Connect an MCP client to `http://127.0.0.1:4774/mcp`. Call `list_sessions`, then
`list_entries` with the counter's session ID. **Add one** produces an `Increment`
message. Sign-in produces `Submit` and `SignedIn` in a separate session.
Release builds omit the DevTools client.

Run `bun run test` from the repository root to exercise the shared
[sign-in behavior against fake services](../../packages/expo/src/SignIn.test.ts).
