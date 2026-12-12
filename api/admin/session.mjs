import { route } from '../_lib/http.mjs';
import { isAdmin } from '../_lib/admin-auth.mjs';

export default route('GET', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ loggedIn: isAdmin(req) });
});
