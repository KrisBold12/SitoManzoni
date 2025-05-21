import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { getCalendarEvents } from './services/ical.service.js';
import { createPaymentIntent } from './services/stripe.service.js';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json()); // necessario per leggere il JSON nei POST

// ✅ API Calendario
app.get('/api/calendar', async (req, res) => {
  const { url } = req.query;

  if (!url) return res.status(400).send({ error: 'Missing calendar URL' });

  try {
    const events = await getCalendarEvents(url);
    res.json(events);
  } catch (error) {
    console.error("Errore Stripe:", error);
    res.status(500).send({ error: error.message || 'Errore interno durante il pagamento' });
  }
});

// ✅ API Pagamento
app.post('/api/create-payment-intent', async (req, res) => {
  const { amount } = req.body;

  if (!amount) return res.status(400).json({ error: 'Missing amount' });

  try {
    const clientSecret = await createPaymentIntent(amount);
    res.json({ clientSecret });
  } catch (error) {
    console.error('Errore durante la creazione del PaymentIntent:', error);
    res.status(500).json({ error: 'Errore interno durante il pagamento' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
