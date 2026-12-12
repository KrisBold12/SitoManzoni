// Production build. apiBaseUrl is empty: the API is expected on the same
// origin as the site (e.g. /api proxied to the Node server). Set it to the
// backend's full URL if the backend is hosted elsewhere.
export const environment = {
  apiBaseUrl: '',
  emailjs: {
    publicKey: 'mBBXBbmMYopJnTXFB',
    serviceId: 'service_2fcx9hz',
    templateId: 'template_qtnxe53',
  },
};
