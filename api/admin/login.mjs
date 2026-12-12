import { route } from '../_lib/http.mjs';
import { login } from '../_lib/admin-auth.mjs';

export default route('POST', async (req, res) => {
  await login(req, res);
  res.status(204).end();
});
