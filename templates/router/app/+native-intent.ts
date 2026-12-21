// The shared SignIn subscription handles the original URL on the home screen.
export function redirectSystemPath({ path }: { path: string }) {
  return path === "graft://sign-in" ? "/" : path;
}
