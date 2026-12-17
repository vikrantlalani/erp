import { io } from 'socket.io-client';
import { resolveBackendOrigin } from './api';

const SOCKET_URL = resolveBackendOrigin() || (typeof window !== 'undefined' ? window.location.origin : '');

const socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling']
});

export default socket;
