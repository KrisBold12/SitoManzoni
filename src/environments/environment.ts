// Production build. apiBaseUrl is empty: the API is expected on the same
// origin as the site (e.g. /api proxied to the Node server). Set it to the
// backend's full URL if the backend is hosted elsewhere.
export const environment = {
  apiBaseUrl: '',
  // Publishable keys are meant to be public. Swap in pk_live_... for production.
  stripePublishableKey: 'pk_test_51RRE7rHDXzjX0xyO3Xf4Un1ETObgFUExDMjjDt8ccSdB0zz0mdLOVRzyxYpehs3DSJzVFedUbvZUy2u6lMHtbM9Q00R30PKFC1',
  emailjs: {
    publicKey: 'mBBXBbmMYopJnTXFB',
    serviceId: 'service_2fcx9hz',
    templateId: 'template_qtnxe53',
  },
};
