// ng serve: the Node backend in server/ runs on port 3000.
export const environment = {
  apiBaseUrl: 'http://localhost:3000',
  // Publishable keys are meant to be public. Swap in pk_live_... for production.
  stripePublishableKey: 'pk_test_51RRE7rHDXzjX0xyO3Xf4Un1ETObgFUExDMjjDt8ccSdB0zz0mdLOVRzyxYpehs3DSJzVFedUbvZUy2u6lMHtbM9Q00R30PKFC1',
  emailjs: {
    publicKey: 'mBBXBbmMYopJnTXFB',
    serviceId: 'service_2fcx9hz',
    templateId: 'template_qtnxe53',
  },
};
