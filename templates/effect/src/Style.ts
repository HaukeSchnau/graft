export const page = {
  flex: 1,
  paddingTop: 72,
  paddingHorizontal: 24,
  gap: 16,
  backgroundColor: "white",
} as const;

export const title = { fontSize: 28, fontWeight: "600" } as const;

export const button = {
  alignSelf: "flex-start",
  backgroundColor: "#1755ab",
  paddingHorizontal: 16,
  paddingVertical: 12,
  borderRadius: 10,
} as const;

export const buttonLabel = { color: "white", fontSize: 17 } as const;

export * as Style from "./Style.ts";
