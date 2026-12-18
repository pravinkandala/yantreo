import { createHome } from 'yantreo'
import { gateway } from 'yantreo/gateway'
import { studio } from './studio.js'

const live = process.argv[2] === '--live'
const home = createHome({ actions: studio(live) })
const server = gateway(home, [{ token: process.env.YANTREO_TOKEN, allow: ['studio.on', 'studio.off'] }])
server.listen(7171, '127.0.0.1', () => console.log(live ? 'Live light on port 7171' : 'Simulator on port 7171'))
