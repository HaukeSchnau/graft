import { Live } from "@graft/expo/Live";
import { SignIn } from "@graft/expo/SignIn";
import { effectRoute } from "@graft/router";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { React } from "effect-ui-react";
import { Link } from "expo-router";
import { Button, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { devTools } from "#/dev-tools.ts";

const styles = StyleSheet.create({
  page: { padding: 24, gap: 16 },
  title: { fontSize: 28, fontWeight: "600" },
  field: { borderWidth: 1, borderColor: "#89939e", borderRadius: 10, padding: 14, fontSize: 17 },
  link: { fontSize: 17, color: "#1755ab", paddingVertical: 12 },
});

const { Message } = SignIn;

const Account = React.component(SignIn.options).make({
  ...SignIn.behavior,
  view: (h, model) => {
    const page = h
      .el(ScrollView)
      .props({ contentContainerStyle: styles.page, keyboardShouldPersistTaps: "handled" });

    const title = (text: string) => h.el(Text).props({ style: styles.title }).children(text);

    const counter = h
      .el(Link)
      .props({ href: "/row/42", style: styles.link })
      .children("Open counter");

    switch (model._tag) {
      case "Home":
        return page.children(
          title("Welcome"),
          counter,
          h.el(Button).props({ title: "Sign in", onPress: h.event(Message.Open()) }),
        );
      case "Form":
        return page.children(
          title("Sign in"),
          h.el(Text).children("Local demo. Use any made-up email and password."),
          h.el(TextInput).props({
            placeholder: "Email",
            accessibilityLabel: "Email",
            testID: "email",
            style: styles.field,
            autoCapitalize: "none",
            keyboardType: "email-address",
            value: model.email,
            onChangeText: h.event((value: string) => Message.Email({ value })),
          }),
          h.el(TextInput).props({
            placeholder: "Password",
            accessibilityLabel: "Password",
            testID: "password",
            style: styles.field,
            secureTextEntry: true,
            value: Redacted.value(model.password),
            onChangeText: h.event((value: string) =>
              Message.Password({ value: Redacted.make(value) }),
            ),
          }),
          model.problem !== "" && h.el(Text).children(model.problem),
          h
            .el(Button)
            .props({ title: "Sign in", testID: "submit", onPress: h.event(Message.Submit()) }),
        );
      case "Submitting":
        return page.children(title("Signing in…"));
      case "SignedIn":
        return page.children(title("Signed in"), counter);
    }
  },
});

const demo = SignIn.layer(() => Effect.succeed(Redacted.make("demo-session")));

export default effectRoute(Account, {
  params: Schema.Struct({}),
  layer: Layer.merge(demo.pipe(Layer.provideMerge(Live.layer)), devTools),
});
