import type { Home } from './index.js'
import type { Server } from 'node:http'
export function gateway(home: Home, clients: Array<{ token: string, allow: string[] }>): Server
