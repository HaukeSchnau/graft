// PROTOTYPE: the part of the Graft shim that runs before every module, as a
// Metro polyfill (metro.config.ts); tests require it.
//
// React's Fabric renderer reads the UI manager's methods and registers its
// event handler once, while its module loads, and a release pre-bundle loads
// React Native's modules before any app code. So a proxy has to be on the
// global first, and has to send each call to whatever graft.ts installs
// later. graft.ts then puts Fabric's host object back on the global.
;(function (global) {
  var real = global.nativeFabricUIManager
  if (real == null || global.__graft !== undefined) return
  var graft = { real: real, overrides: {}, handlers: [], route: undefined }
  global.__graft = graft
  real.registerEventHandler(function (handle, type, payload) {
    if (graft.route !== undefined) return graft.route(handle, type, payload)
    if (graft.handlers[0] !== undefined) graft.handlers[0](handle, type, payload)
  })
  var methods = {}
  graft.ui = new Proxy(real, {
    get: function (target, key) {
      if (key === "registerEventHandler") {
        return function (handler) {
          graft.handlers.push(handler)
        }
      }
      if (methods[key] !== undefined) return methods[key]
      var value = target[key]
      if (typeof value !== "function") return value
      return (methods[key] = function () {
        var override = graft.overrides[key]
        return (override !== undefined ? override : value).apply(target, arguments)
      })
    }
  })
  global.nativeFabricUIManager = graft.ui
})(typeof globalThis !== "undefined" ? globalThis : global)
