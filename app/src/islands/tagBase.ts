// PROTOTYPE. Must evaluate before @effect/ui-native's NativeHost: React's
// renderer numbers views 2, 4, 6..., and so does NativeHost, so on one
// surface their tags would collide. scripts/patch-effect-ui.sh makes
// NativeHost start counting here instead.
;(globalThis as any).__graftTagBase = 1 << 28
export {}
