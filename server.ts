import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import path from "path";

const SERVER_ID = Math.random().toString(36).substring(2, 7).toUpperCase();

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = 3000;

  console.log(`Server ${SERVER_ID} starting...`);

  // Room state: Map<roomCode, Set<WebSocket>>
  const rooms = new Map<string, Set<WebSocket>>();

  wss.on("connection", (ws) => {
    let currentRoom: string | null = null;
    let currentUsername: string | null = null;

    console.log(`[${SERVER_ID}] New connection established`);

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === "ping") return;

        if (message.type === "join") {
          const { roomCode, username } = message;
          const rCode = String(roomCode).trim().toLowerCase();
          
          if (currentRoom && rooms.has(currentRoom)) {
            rooms.get(currentRoom)!.delete(ws);
          }

          if (!rooms.has(rCode)) {
            rooms.set(rCode, new Set());
          }
          
          rooms.get(rCode)!.add(ws);
          currentRoom = rCode;
          currentUsername = username;
          
          const memberCount = rooms.get(rCode)!.size;
          console.log(`[${SERVER_ID}] ${username} joined ${rCode} (Total: ${memberCount})`);

          // Confirm to user
          ws.send(JSON.stringify({
            type: "joined",
            roomCode: rCode,
            memberCount: memberCount,
            serverId: SERVER_ID
          }));

          // Notify others
          broadcast(rCode, {
            type: "system",
            content: `${username || 'Someone'} joined`,
            memberCount: memberCount,
            timestamp: new Date().toISOString(),
            serverId: SERVER_ID
          });
        }

        if (message.type === "chat") {
          if (currentRoom) {
            broadcast(currentRoom, {
              type: "chat",
              id: Math.random().toString(36).substring(2, 11),
              content: message.content,
              sender: message.sender,
              timestamp: new Date().toISOString(),
              serverId: SERVER_ID
            });
          }
        }
      } catch (err) {
        console.error(`[${SERVER_ID}] Error:`, err);
      }
    });

    ws.on("close", () => {
      if (currentRoom && rooms.has(currentRoom)) {
        rooms.get(currentRoom)!.delete(ws);
        const memberCount = rooms.get(currentRoom)!.size;
        
        if (memberCount === 0) {
          rooms.delete(currentRoom);
        } else {
          broadcast(currentRoom, {
            type: "system",
            content: `${currentUsername || 'Someone'} left`,
            memberCount: memberCount,
            timestamp: new Date().toISOString()
          });
        }
      }
    });

    // Keep alive
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      } else {
        clearInterval(pingInterval);
      }
    }, 30000);
  });

  function broadcast(roomCode: string, message: any, excludeWs?: WebSocket) {
    const clients = rooms.get(roomCode);
    if (clients) {
      const payload = JSON.stringify(message);
      let count = 0;
      clients.forEach((client) => {
        if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
          client.send(payload);
          count++;
        }
      });
      console.log(`Broadcasted to ${count} clients in room ${roomCode}`);
    }
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
