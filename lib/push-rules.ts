/** The services that browsers use to deliver notifications. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge on Android, Samsung Internet, Opera
  /\.push\.apple\.com$/, // iPhone and Safari
  /\.push\.services\.mozilla\.com$/, // Firefox
  /\.notify\.windows\.com$/, // Edge on Windows
]

/**
 * Bondii sends to whatever address a browser gives it, so it only accepts these
 * services. Otherwise someone could point our server at any address they like.
 */
export function isPushAddress(address: string) {
  if (address.length > 1000 || !URL.canParse(address)) return false
  const { protocol, hostname, port, username } = new URL(address)
  return (
    protocol === "https:" && port === "" && username === "" &&
    PUSH_HOSTS.some((host) => host.test(hostname))
  )
}
