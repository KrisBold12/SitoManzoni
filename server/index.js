import express from 'express';
import cors from 'cors';
import { getCalendarEvents } from './services/ical.service.js';

const app = express();
const PORT = 3000;

app.use(cors());

app.get('/api/calendar', async (req, res) => {
  const { url } = req.query;

  if (!url) return res.status(400).send({ error: 'Missing calendar URL' });

  try {
    const events = await getCalendarEvents(url);
    res.json(events);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Failed to fetch calendar' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
