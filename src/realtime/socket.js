import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined; // undefined = same origin

/**
 * Creates a Socket.IO connection. `getToken` is called on every (re)connect,
 * so a refreshed token is always used.
 * @param {'staff'|'customer'} type
 */
export function createSocket(type, getToken) {
  return io(SOCKET_URL, {
    path: '/socket.io',
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    auth: (cb) => cb({ token: getToken(), type }),
  });
}
