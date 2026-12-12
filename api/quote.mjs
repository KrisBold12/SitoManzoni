import { route } from './_lib/http.mjs';
import { checkStay } from './_lib/availability.mjs';

export default route('GET', async (req, res) => {
  res.status(200).json(await checkStay(req.query ?? {}));
});
