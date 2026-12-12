import { route } from './_lib/http.mjs';

export default route('GET', async (req, res) => {
  res.status(200).json({ status: 'OK' });
});
