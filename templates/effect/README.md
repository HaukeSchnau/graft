# Effect UI app with React islands

The app runs on Effect UI's own Fabric host (`@effect/ui-native`) without React. Effect UI's Router owns
the screen stack, and React renders only inside islands, here a Reanimated card. The app uses Expo SDK 58.

## Create an app

From the repository root, use Bash, Git, jq, tar, Bun, and Node.js. Choose a directory outside this workspace
for the new app.

```sh
bash scripts/pack-template.sh effect /tmp/graft-effect.tgz
cd /tmp
bunx create-expo-app GraftEffect --template /tmp/graft-effect.tgz
cd GraftEffect
bun run ios      # or bun run android
```

The archive contains local copies of `@graft/islands` and `@graft/expo` under `graft/`, and the
`@effect/ui-native` patch that `@graft/islands` needs under `patches/`. Bun applies the patch on every
install through `patchedDependencies`, so install the app with Bun. Both commands build a native debug
app without the Expo dev launcher. Keep the default simulator signing settings so SecureStore can access
the Keychain.

`bunx tsrs --noEmit` type-checks the app. The scripts set `EXPO_NO_TYPESCRIPT_SETUP`, because Expo
otherwise starts only with the `typescript` package installed.

## Try the routes

- Open `graft://row/17` and tap **Add one**. The counter should read 18. Swipe from the left edge on iOS or
  use Android Back to return home. A link that launches the app also opens on top of Home.
- `graft://row/abc` matches no route, so the app ignores it.
- Tap **Open React island** and drag the card. Gesture Handler and Reanimated move it on the UI thread.
- Open `graft://sign-in` or tap **Sign in** on the home screen. Use made-up credentials. The local demo
  accepts any nonempty pair, stores a demo token with SecureStore, and requests success haptics. Replace
  the function passed to `SignIn.make` in [Home.ts](src/Home.ts) with your own authentication service
  before using real credentials.

[Routes.ts](src/Routes.ts) declares the routes. The counter's `id` is a positive whole number, and the
same schema types the counter's props. [App.ts](src/App.ts) draws the Router's history with the kit's
`Stack` and its swipe-back, and keeps Home under linked screens. A sign-in link returns to the
existing Home screen. [Island.ts](src/Island.ts) mounts a React tree with `ReactIsland`.

## Inspect messages

Run `bun run devtools` in the generated app. On Android, run `adb reverse tcp:4774 tcp:4774` so the
emulator can reach the server over loopback. The iOS simulator uses the Mac's loopback interface.

Connect an MCP client to `http://127.0.0.1:4774/mcp`. Call `list_sessions`, then `list_entries` with the
app's session ID. **Add one** produces an `Increment` message, each screen change a `Navigated` message,
and sign-in `Submit` and `SignedIn`. Passwords appear as `{ "~redacted": true }`.

Release builds omit the DevTools client: they pre-bundle the app with `NODE_ENV` set to `production`,
which drops the branch in [dev-tools.ts](src/dev-tools.ts) that imports it.

Run `bun run test` from the repository root to exercise the shared
[sign-in behavior against fake services](../../packages/expo/src/SignIn.test.ts).
