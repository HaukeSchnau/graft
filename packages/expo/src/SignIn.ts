import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Subscription from "effect/ui/Subscription";
import * as UiSchema from "effect/ui/UiSchema";
import { Haptics } from "./Haptics.ts";
import { Linking } from "./Linking.ts";
import { SecureStore } from "./SecureStore.ts";

const credentials = { email: Schema.String, password: Schema.Redacted(Schema.String) };

const Model = UiSchema.TaggedEnum({
  Home: {},
  Form: { ...credentials, problem: Schema.String },
  Submitting: {},
  SignedIn: {},
});

export const Message = UiSchema.TaggedEnum({
  Open: {},
  Email: { value: Schema.String },
  Password: { value: credentials.password },
  Submit: {},
  Failed: { problem: Schema.String },
  SignedIn: {},
});

export class Rejected extends Schema.TaggedError<Rejected, { readonly brand: unique symbol }>()(
  "SignIn.Rejected",
  {},
) {}

class Authenticate extends Command.Service<Authenticate>()("@graft/expo/SignIn/Authenticate", {
  args: credentials,
  success: Message,
}) {}

export type AuthenticateUser = (
  input: Schema.Struct.Type<typeof credentials>,
) => Effect.Effect<Redacted.Redacted, Rejected>;

export const layer = (authenticate: AuthenticateUser) =>
  Authenticate.toLayer(
    Effect.gen(function* () {
      const store = yield* SecureStore.Service;
      const haptics = yield* Haptics.Service;

      return Effect.fn("SignIn.submit")(
        function* (input) {
          const token = yield* authenticate(input);
          yield* store.set({ key: "session.token", value: Redacted.value(token) });
          yield* haptics.notify("Success").pipe(Effect.ignore);
        },
        Effect.match({
          onSuccess: () => Message.SignedIn(),
          onFailure: (failure) =>
            Message.Failed({
              problem:
                failure._tag === "SignIn.Rejected"
                  ? "Sign-in failed. Try again."
                  : "Couldn't save your session.",
            }),
        }),
      );
    }),
  );

const deepLinks = Subscription.make(
  "sign-in",
  Stream.unwrap(
    Linking.Service.useSync(({ urls }) =>
      urls.pipe(
        Stream.filter((url) => url === "graft://sign-in"),
        Stream.map(() => Message.Open()),
        Stream.catch(() =>
          Stream.succeed(Message.Failed({ problem: "Couldn't read the link. Sign in here." })),
        ),
      ),
    ),
  ),
);

const form = (problem = "") => Model.Form({ email: "", password: Redacted.make(""), problem });
const readInput = Schema.decodeUnknownSync(Schema.Struct({ value: Schema.String }));

export const options = { name: "SignIn", model: Model, message: Message } as const;
const definition = Component.define(options);

export const behavior = {
  init: () => Model.Home(),
  subscriptions: definition.subscriptions(({ model }) =>
    model._tag === "Home" ? [deepLinks] : [],
  ),
  update: definition.update({
    Open: () => form(),
    Email: ({ model }, { value }) => (model._tag === "Form" ? { ...model, email: value } : model),
    Password: ({ model }, { value }) =>
      model._tag === "Form" ? { ...model, password: value } : model,
    Submit: ($) => {
      if ($.model._tag !== "Form") return $.model;
      const { email, password } = $.model;

      if (email.trim() === "" || Redacted.value(password) === "") {
        return { ...$.model, problem: "Enter your email and password." };
      }

      return $.set(Model.Submitting()).run(Authenticate.make({ email: email.trim(), password }));
    },
    Failed: (_, { problem }) => form(problem),
    SignedIn: () => Model.SignedIn(),
  }),
};

const screen = definition.make({
  ...behavior,
  view: (h, model) => {
    switch (model._tag) {
      case "Home":
        return h.el("view", h.el("text", "Sign in")).on("press", Message.Open());
      case "Submitting":
        return h.el("text", "Signing in…");
      case "SignedIn":
        return h.el("text", "Signed in");
      case "Form":
        return h.el(
          "view",
          h
            .el("input")
            .prop("testID", "email")
            .prop("placeholder", "Email")
            .prop("autoCapitalize", "none")
            .prop("keyboardType", "email-address")
            .prop("value", model.email)
            .on("input", (event) => Message.Email(readInput(event))),
          h
            .el("input")
            .prop("testID", "password")
            .prop("placeholder", "Password")
            .prop("secureTextEntry", true)
            .prop("value", Redacted.value(model.password))
            .on("input", (event) =>
              Message.Password({ value: Redacted.make(readInput(event).value) }),
            ),
          model.problem !== "" && h.el("text", model.problem),
          h
            .el("view", h.el("text", "Sign in"))
            .prop("testID", "submit")
            .on("press", Message.Submit()),
        );
    }
  },
});

export const make = (authenticate: AuthenticateUser) =>
  screen.pipe(Component.provide(layer(authenticate)));

export * as SignIn from "./SignIn.ts";
