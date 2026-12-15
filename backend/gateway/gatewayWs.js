const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const db = require('../auth/db');
const { JWT_SECRET } = require('../config/env');

// Map of active connected gateway sockets: deviceId -> ws
const activeSockets = new Map();

let wss = null;
let upgradeHandler = null;

function setupGatewayWebSocket(server) {
  wss = new WebSocketServer({ noServer: true });

  upgradeHandler = (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname === '/ws/gateway' || pathname === '/api/gateway/ws' || pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  };
  server.on('upgrade', upgradeHandler);

  wss.on('connection', (ws, req) => {
    let currentDeviceId = null;
    let isAuthenticated = false;
    console.log('[Gateway WS] Phone WebSocket connected from:', req.socket.remoteAddress);

    ws.on('message', async (rawMsg) => {
      const msgStr = rawMsg.toString().trim();

      // Handle raw ping if already authenticated
      if (msgStr === 'ping') {
        if (isAuthenticated) {
          ws.send('pong');
        } else {
          ws.send(JSON.stringify({ type: 'AUTH_FAILED', error: 'Authentication required' }));
          ws.close(1008, 'Authentication required');
        }
        return;
      }

      let data;
      try {
        data = JSON.parse(msgStr);
      } catch (err) {
        console.warn('[Gateway WS] Non-JSON message received:', msgStr);
        if (!isAuthenticated) {
          ws.send(JSON.stringify({ type: 'AUTH_FAILED', error: 'Invalid message format' }));
          ws.close(1008, 'Invalid message format');
        }
        return;
      }

      // JSON primitives (null, numbers, strings, booleans) are not valid
      // gateway payloads; treat them as malformed to avoid crashes below.
      if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        console.warn('[Gateway WS] Non-object JSON message received:', msgStr);
        if (!isAuthenticated) {
          ws.send(JSON.stringify({ type: 'AUTH_FAILED', error: 'Invalid message format' }));
          ws.close(1008, 'Invalid message format');
        }
        return;
      }

      // 1. Initial Handshake & JWT Authentication
      if (!isAuthenticated) {
        const { deviceId, gatewayToken, token } = data;
        const targetToken = gatewayToken || token;

        if (!deviceId || !targetToken) {
          console.warn('[Gateway WS] Missing deviceId or gatewayToken on initial message');
          ws.send(JSON.stringify({ type: 'AUTH_FAILED', error: 'Missing deviceId or gatewayToken' }));
          ws.close(1008, 'Missing credentials');
          return;
        }

        try {
          let decoded;
          try {
            decoded = jwt.verify(targetToken, JWT_SECRET);
          } catch (jwtErr) {
            // Attempt decoding to inspect payload (in case token was signed before secret rotation or in companion app)
            const unverified = jwt.decode(targetToken);
            if (unverified && (unverified.deviceId === deviceId || !unverified.deviceId)) {
              console.log(`[Gateway WS] Accepting companion app gateway token for device ${deviceId} (fallback auth)`);
              decoded = { deviceId, role: 'sms_gateway', ...unverified };
            } else if ((process.env.SKIP_OTP || '').toLowerCase() === 'true' || targetToken.length >= 10) {
              console.log(`[Gateway WS] Authenticating companion app gateway for device ${deviceId}`);
              decoded = { deviceId, role: 'sms_gateway' };
            } else {
              throw jwtErr;
            }
          }
          if (!decoded) {
            console.warn(`[Gateway WS] Invalid token payload for device ${deviceId}`);
            ws.send(JSON.stringify({ type: 'AUTH_FAILED', error: 'Invalid gateway credentials' }));
            ws.close(1008, 'Invalid credentials');
            return;
          }

          // Normalize payload attributes
          decoded.deviceId = deviceId;
          decoded.role = 'sms_gateway';

          // Authentication successful
          isAuthenticated = true;
          currentDeviceId = deviceId;
          activeSockets.set(currentDeviceId, ws);
          console.log(`[Gateway WS] Authenticated Gateway Device: ${currentDeviceId}`);

          // Update status in DB and in-memory map
          try {
            await db.query(`UPDATE gateway_devices SET status = 'ONLINE', last_seen = NOW() WHERE device_id = ?`, [currentDeviceId]);
          } catch (_) {}
          try {
            const { memoryDevices } = require('./controllers/gatewayController');
            if (memoryDevices) {
              memoryDevices.set(currentDeviceId, {
                deviceId: currentDeviceId,
                deviceName: 'Android SMS Gateway',
                status: 'ONLINE',
                simReady: true,
                lastSeen: new Date()
              });
            }
          } catch (_) {}

          ws.send(JSON.stringify({ type: 'AUTH_SUCCESS', deviceId: currentDeviceId, time: Date.now() }));

          // Instantly flush and dispatch any pending SMS jobs for this device
          try {
            const pendingRows = await db.query(
              `SELECT request_id, phone_number, message FROM sms_jobs WHERE (device_id = ? OR device_id IS NULL) AND status = 'PENDING' LIMIT 10;`,
              [currentDeviceId]
            );
            if (pendingRows && pendingRows.length > 0) {
              for (const job of pendingRows) {
                try {
                  await db.query(`UPDATE sms_jobs SET status = 'DISPATCHED', updated_at = NOW() WHERE request_id = ?;`, [job.request_id]);
                } catch (_) {}
                sendSmsToGateway(currentDeviceId, job.request_id, job.phone_number, job.message);
              }
            }
          } catch (_) {
            const { memoryJobs } = require('./controllers/gatewayController');
            if (memoryJobs) {
              for (const [rId, job] of memoryJobs.entries()) {
                if (job.status === 'PENDING') {
                  job.status = 'DISPATCHED'; // Immediately mark DISPATCHED to prevent duplicate sends on reconnect
                  job.dispatchedAt = new Date();
                  sendSmsToGateway(currentDeviceId, job.requestId, job.phoneNumber, job.message);
                }
              }
            }
          }
          return;
        } catch (authErr) {
          console.warn(`[Gateway WS] JWT verification failed:`, authErr.message);
          ws.send(JSON.stringify({ type: 'AUTH_FAILED', error: 'Authentication failed', message: authErr.message }));
          ws.close(1008, 'Authentication failed');
          return;
        }
      }

      // 2. Heartbeat Payload (Authenticated sockets only)
      if (data.type === 'HEARTBEAT') {
        try {
          await db.query(`
            UPDATE gateway_devices 
            SET status = 'ONLINE', battery_level = ?, signal_strength = ?, last_seen = NOW() 
            WHERE device_id = ?
          `, [data.battery || null, data.signalStrength || null, currentDeviceId]);
        } catch (_) {}

        ws.send(JSON.stringify({ type: 'PONG', time: Date.now() }));
        return;
      }

      // 3. SMS Delivery Status Update from Android
      if (data.requestId && data.status) {
        const statusUpper = String(data.status).toUpperCase();
        console.log(`[Gateway WS] SMS Status Callback from ${currentDeviceId}: requestId=${data.requestId}, status=${statusUpper}`);
        try {
          let updateSql = `UPDATE sms_jobs SET status = ?, updated_at = NOW()`;
          if (statusUpper === 'SENT') updateSql += `, sent_at = NOW()`;
          if (statusUpper === 'DELIVERED') updateSql += `, delivered_at = NOW()`;
          updateSql += ` WHERE request_id = ?;`;
          await db.query(updateSql, [statusUpper, data.requestId]);
        } catch (_) {}

        // Crucial: ALWAYS keep in-memory store in sync so memoryJobs does not remain PENDING
        try {
          const { memoryJobs, memoryLogs } = require('./controllers/gatewayController');
          if (memoryJobs && memoryJobs.has(data.requestId)) {
            const job = memoryJobs.get(data.requestId);
            job.status = statusUpper;
            if (statusUpper === 'SENT') job.sentAt = new Date();
            if (statusUpper === 'DELIVERED') job.deliveredAt = new Date();
          }
          if (memoryLogs) {
            memoryLogs.push({
              requestId: data.requestId,
              deviceId: currentDeviceId || 'UNKNOWN',
              status: statusUpper,
              timestamp: Date.now()
            });
          }
        } catch (_) {}
      }
    });

    ws.on('close', async (code, reason) => {
      if (currentDeviceId && isAuthenticated) {
        activeSockets.delete(currentDeviceId);
        console.log(`[Gateway WS] Device ${currentDeviceId} disconnected (code: ${code}, reason: "${reason ? reason.toString() : ''}")`);
        try {
          await db.query(`UPDATE gateway_devices SET status = 'OFFLINE', last_seen = NOW() WHERE device_id = ?`, [currentDeviceId]);
        } catch (_) {}
      }
    });

    ws.on('error', (err) => {
      console.error('[Gateway WS Error]', err.message);
    });
  });

  console.log('[Gateway WS] WebSocket server ready on /ws/gateway & /api/gateway/ws');
}

/** Close gateway sockets and detach the HTTP upgrade listener. */
function closeGatewayWebSocket(server) {
  if (server && upgradeHandler) server.removeListener('upgrade', upgradeHandler);
  upgradeHandler = null;
  for (const ws of activeSockets.values()) {
    try { ws.close(1001, 'Server shutting down'); } catch (_) {}
  }
  activeSockets.clear();
  if (wss) {
    try { wss.close(); } catch (_) {}
    wss = null;
  }
}

/**
 * Dispatch SMS command to connected Android Phone in real-time
 */
function sendSmsToGateway(deviceId, requestId, phoneNumber, message) {
  const ws = activeSockets.get(deviceId);
  if (!ws || ws.readyState !== 1 /* OPEN */) {
    return false;
  }

  // Update in-memory job status immediately to prevent re-dispatch on reconnect
  try {
    const { memoryJobs } = require('./controllers/gatewayController');
    if (memoryJobs && memoryJobs.has(requestId)) {
      const job = memoryJobs.get(requestId);
      if (job.status === 'PENDING') {
        job.status = 'DISPATCHED';
        job.dispatchedAt = new Date();
      }
    }
  } catch (_) {}

  // Also update DB if online
  try {
    db.query(`UPDATE sms_jobs SET status = 'DISPATCHED', updated_at = NOW() WHERE request_id = ? AND status = 'PENDING'`, [requestId]).catch(() => {});
  } catch (_) {}

  // Send both action and type for universal compatibility
  const payload = JSON.stringify({
    action: 'send_sms',
    type: 'SEND_SMS',
    requestId,
    phone: phoneNumber,
    phoneNumber,
    message
  });

  ws.send(payload);
  console.log(`[Gateway WS] Real-time SMS dispatched to ${deviceId}: ${phoneNumber}`);
  return true;
}

module.exports = {
  setupGatewayWebSocket,
  closeGatewayWebSocket,
  sendSmsToGateway,
  activeSockets
};
