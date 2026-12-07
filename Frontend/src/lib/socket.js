import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

/**
 * Creates a configured Socket.IO client instance (manual connect).
 * @param {string | null} [token]
 */
export function createSocketClient(token = null) {
  const authToken = token ?? (typeof window !== 'undefined' ? localStorage.getItem('cs_token') : null);
  return io(SOCKET_URL, {
    auth: { token: authToken },
    autoConnect: false,
  });
}

export default createSocketClient;
