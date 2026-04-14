import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface Message {
  id: string;
  topicId: string;
  user: string;
  text: string;
  timestamp: number;
}

interface Topic {
  id: string;
  name: string;
}

const topics: Topic[] = [
  { id: 'general', name: 'General' },
  { id: 'random', name: 'Random' },
];

const messages: Message[] = [];

let clients: { id: string; res: express.Response }[] = [];

function broadcast(event: string, data: any) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(client => {
    client.res.write(payload);
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get('/api/topics', (req, res) => {
    res.json(topics);
  });

  app.post('/api/topics', (req, res) => {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    if (topics.find(t => t.id === id)) {
      return res.status(400).json({ error: 'Topic already exists' });
    }
    const topic = { id, name };
    topics.push(topic);
    broadcast('topic_created', topic);
    res.status(201).json(topic);
  });

  app.get('/api/messages/:topicId', (req, res) => {
    const { topicId } = req.params;
    const topicMessages = messages.filter(m => m.topicId === topicId);
    res.json(topicMessages);
  });

  app.post('/api/messages', (req, res) => {
    const { topicId, user, text } = req.body;
    if (!topicId || !user || !text) {
      return res.status(400).json({ error: 'Missing fields' });
    }
    const message: Message = {
      id: Math.random().toString(36).substring(2, 9),
      topicId,
      user,
      text,
      timestamp: Date.now(),
    };
    messages.push(message);
    broadcast('message_created', message);
    res.status(201).json(message);
  });

  // SSE Endpoint
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // flush the headers to establish SSE with client

    const clientId = Math.random().toString(36).substring(2, 9);
    clients.push({ id: clientId, res });

    req.on('close', () => {
      clients = clients.filter(client => client.id !== clientId);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
