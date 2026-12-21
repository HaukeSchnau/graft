import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as MessageLog from "effect/ui/MessageLog";
import * as Locator from "effect/ui/testing/Locator";
import * as Play from "effect/ui/testing/Play";
import * as TestHost from "effect/ui/testing/TestHost";
import { Haptics } from "./Haptics.ts";
import { Linking } from "./Linking.ts";
import { SecureStore } from "./SecureStore.ts";
import { SignIn } from "./SignIn.ts";

const screen = SignIn.make(({ email, password }) =>
  email === "alex@example.com" && Redacted.value(password) === "open sesame"
    ? Effect.succeed(Redacted.make("issued-token"))
    : Effect.fail(SignIn.Rejected.make({})),
);

const testLayer = (initialURL?: string) =>
  Layer.mergeAll(
    TestHost.layer(),
    Haptics.testLayer,
    SecureStore.testLayer,
    Linking.testLayer(initialURL),
  );

const email = Locator.testId("email");
const password = Locator.testId("password");
const submit = Locator.testId("submit");

it.effect(
  "a foreground link opens the form and signing in persists the issued token and confirms once",
  () =>
    Effect.gen(function* () {
      const links = yield* Linking.TestService;
      const store = yield* SecureStore.Service;
      const haptics = yield* Haptics.TestService;
      const play = yield* Play.make(screen, {});
      yield* links.send("graft://settings");
      yield* play.expect(email).toBeAbsent();
      yield* links.send("graft://sign-in");
      yield* play.fire(email, "input", { value: "alex@example.com" });
      yield* play.fire(password, "input", { value: "open sesame" });
      yield* play.fire(submit, "press");
      yield* play.expect(Locator.tag("text")).toHaveText("Signed in");
      expect(yield* store.get("session.token")).toBe("issued-token");
      expect(yield* haptics.calls).toEqual(["Success"]);
      const log = JSON.stringify(play.root.log().map(MessageLog.makeEncoder().encode));
      expect(log).toContain("~redacted");
      expect(log).not.toContain("open sesame");
      expect(log).not.toContain("issued-token");
    }).pipe(Effect.provide(testLayer())),
);

it.effect("a launch link opens the form and rejected credentials leave no session or haptic", () =>
  Effect.gen(function* () {
    const store = yield* SecureStore.Service;
    const haptics = yield* Haptics.TestService;
    const play = yield* Play.make(screen, {});
    yield* play.fire(email, "input", { value: "alex@example.com" });
    yield* play.fire(password, "input", { value: "wrong" });
    yield* play.fire(submit, "press");
    yield* play.expect(Locator.text("Sign-in failed. Try again.")).toExist();
    expect(yield* store.get("session.token")).toBeNull();
    expect(yield* haptics.calls).toEqual([]);
  }).pipe(Effect.provide(testLayer("graft://sign-in"))),
);

it.effect("a failed token write keeps the form open without success feedback", () =>
  Effect.gen(function* () {
    const store = yield* SecureStore.Service;
    const haptics = yield* Haptics.TestService;

    const play = yield* Play.make(screen, {}).pipe(
      Effect.provideService(SecureStore.Service, {
        ...store,
        set: () =>
          Effect.fail(SecureStore.StorageFailed.make({ operation: "set", cause: "unavailable" })),
      }),
    );

    yield* play.fire(email, "input", { value: "alex@example.com" });
    yield* play.fire(password, "input", { value: "open sesame" });
    yield* play.fire(submit, "press");
    yield* play.expect(Locator.text("Couldn't save your session.")).toExist();
    yield* play.expect(submit).toExist();
    expect(yield* haptics.calls).toEqual([]);
  }).pipe(Effect.provide(testLayer("graft://sign-in"))),
);

it.effect("unavailable haptics do not undo a saved session", () =>
  Effect.gen(function* () {
    const store = yield* SecureStore.Service;

    const play = yield* Play.make(screen, {}).pipe(
      Effect.provideService(Haptics.Service, {
        notify: () => Effect.fail(Haptics.NotificationFailed.make({ cause: "unavailable" })),
      }),
    );

    yield* play.fire(email, "input", { value: "alex@example.com" });
    yield* play.fire(password, "input", { value: "open sesame" });
    yield* play.fire(submit, "press");
    yield* play.expect(Locator.tag("text")).toHaveText("Signed in");
    expect(yield* store.get("session.token")).toBe("issued-token");
  }).pipe(Effect.provide(testLayer("graft://sign-in"))),
);
