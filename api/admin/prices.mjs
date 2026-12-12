import { route } from '../_lib/http.mjs';
import { requireAdmin } from '../_lib/admin-auth.mjs';
import { adminView, applyPriceUpdate, validatePriceUpdate } from '../_lib/admin-prices.mjs';

export default route(['GET', 'POST'], async (req, res) => {
  requireAdmin(req);
  if (req.method === 'POST') await applyPriceUpdate(validatePriceUpdate(req.body));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await adminView());
});
