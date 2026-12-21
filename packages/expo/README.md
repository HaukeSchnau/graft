# Expo services for Effect UI

Both Graft app shapes can use `@graft/expo`. Add it as a `workspace:*` dependency and install
`effect`, `expo-secure-store`, `expo-haptics`, and `expo-linking` in the app. The workspace targets
Expo SDK 58 and Effect 4.2.

## Connect an app

Import `Live` only from the app entry point. The package root and the sign-in example load without
native modules.

```ts
import { Live } from "@graft/expo/Live";
import { SignIn } from "@graft/expo/SignIn";
import * as Component from "effect/ui/Component";

const Screen = SignIn.make(authenticate).pipe(Component.provide(Live.layer));
```

Supply a `SignIn.AuthenticateUser` function that exchanges the email and redacted password for a
redacted token. Fail with `SignIn.Rejected` if authentication fails. Register the `graft` URL scheme
in the app so `graft://sign-in` opens the form.

The example uses Fabric's `view`, `text`, and `input` tags. For a different view, pass
`SignIn.options` to the host's component constructor and spread `SignIn.behavior` into its
`make({ ...SignIn.behavior, view })` call. Send `SignIn.Message` values from the view. Provide
`SignIn.layer(authenticate)` inside `Live.layer` so the command can access storage and haptics.

## Use the services

Import `SecureStore`, `Haptics`, and `Linking` from `@graft/expo`. Each exports a `Service` tag.

| Service | Operations | Fake layer |
| --- | --- | --- |
| SecureStore | `get(key)`, `set({ key, value })`, `remove(key)`. Missing keys return `null`. | `SecureStore.testLayer` keeps a fresh map per build. |
| Haptics | `notify("Success" \| "Warning" \| "Error")` | `Haptics.testLayer` exposes the recorded notifications through `Haptics.TestService`'s `calls` effect. |
| Linking | `urls` streams the launch URL and incoming links. Closing the stream removes the listener. | `Linking.testLayer(initialURL?)` lets tests send foreground links through `Linking.TestService`'s `send(url)`. |

The sign-in command saves the token under `session.token` before it requests success feedback.
A storage failure returns to the form. A haptics failure leaves the session signed in.

## Run the checks

From the repository root, run `bun install --frozen-lockfile`, then `bun run check` and
`bun run test`. The [sign-in tests](src/SignIn.test.ts) drive the component through Effect UI's
Play and TestHost without a device.
