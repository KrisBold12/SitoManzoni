import { route } from '../_lib/http.mjs';
import { logout } from '../_lib/admin-auth.mjs';

export default route('POST', async (req, res) => {
  logout(res);
  res.status(204).end();
});
