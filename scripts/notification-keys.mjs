// Makes the pair of keys for notifications, ready to pipe into "convex env set".
import { generateVAPIDKeys } from "web-push"

const { publicKey, privateKey } = generateVAPIDKeys()
console.log(`VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}`)
