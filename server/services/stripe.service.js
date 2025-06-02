import Stripe from 'stripe';

// Initialize Stripe with enhanced error handling
const initializeStripe = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY || 'sk_test_REMOVED';
  
  if (!secretKey) {
    throw new Error('Stripe secret key is not configured');
  }

  if (!secretKey.startsWith('sk_')) {
    throw new Error('Invalid Stripe secret key format');
  }

  return new Stripe(secretKey, {
    apiVersion: '2023-10-16',
    timeout: 10000, // 10 second timeout
    maxNetworkRetries: 3,
    telemetry: false
  });
};

let stripe;
try {
  stripe = initializeStripe();
  console.log('✅ Stripe initialized successfully');
} catch (error) {
  console.error('❌ Failed to initialize Stripe:', error.message);
}

export async function createPaymentIntent(amountInCents) {
  if (!stripe) {
    throw new Error('Stripe is not properly initialized');
  }

  // Validate amount
  if (!amountInCents || typeof amountInCents !== 'number') {
    throw new Error('Amount must be a valid number');
  }

  if (amountInCents < 50) { // Stripe minimum is 50 cents
    throw new Error('Amount must be at least 50 cents');
  }

  if (amountInCents > 99999999) { // Stripe maximum
    throw new Error('Amount exceeds maximum allowed value');
  }

  try {
    console.log('💳 Creating payment intent for amount:', amountInCents, 'cents');
    
    const paymentIntentData = {
      amount: Math.round(amountInCents),
      currency: 'eur',
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never' // Prevent redirects for better UX
      },
      metadata: {
        integration_source: 'booking_app',
        created_at: new Date().toISOString()
      },
      description: 'Booking payment for accommodation',
    };

    const paymentIntent = await stripe.paymentIntents.create(paymentIntentData);

    if (!paymentIntent || !paymentIntent.client_secret) {
      throw new Error('Failed to create payment intent - no client secret received');
    }

    console.log('✅ Payment intent created:', paymentIntent.id);
    
    return paymentIntent.client_secret;

  } catch (error) {
    console.error('❌ Stripe payment intent creation failed:', error);
    
    // Enhanced error handling with specific Stripe error types
    if (error.type) {
      switch (error.type) {
        case 'StripeCardError':
          // Card was declined
          throw new Error(`Card declined: ${error.decline_code || error.message}`);
        
        case 'StripeRateLimitError':
          // Too many requests made to the API too quickly
          throw new Error('Service temporarily unavailable. Please try again in a moment.');
        
        case 'StripeInvalidRequestError':
          // Invalid parameters were supplied to Stripe's API
          throw new Error(`Invalid request: ${error.param ? `${error.param} - ` : ''}${error.message}`);
        
        case 'StripeAPIError':
          // An error occurred internally with Stripe's API
          throw new Error('Payment service error. Please try again.');
        
        case 'StripeConnectionError':
          // Network communication with Stripe failed
          throw new Error('Network error. Please check your connection and try again.');
        
        case 'StripeAuthenticationError':
          // Authentication with Stripe's API failed
          throw new Error('Payment service authentication failed. Please contact support.');
        
        default:
          throw new Error(`Payment service error: ${error.message}`);
      }
    }
    
    // Handle non-Stripe errors
    if (error.code === 'ETIMEDOUT') {
      throw new Error('Payment service request timed out. Please try again.');
    }
    
    if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      throw new Error('Unable to connect to payment service. Please try again.');
    }
    
    throw error;
  }
}

// New function to retrieve payment intent status
export async function retrievePaymentIntent(paymentIntentId) {
  if (!stripe) {
    throw new Error('Stripe is not properly initialized');
  }

  if (!paymentIntentId) {
    throw new Error('Payment Intent ID is required');
  }

  try {
    console.log('🔍 Retrieving payment intent:', paymentIntentId);
    
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    console.log('✅ Payment intent retrieved:', paymentIntent.status);
    
    return {
      id: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      created: paymentIntent.created,
      metadata: paymentIntent.metadata
    };

  } catch (error) {
    console.error('❌ Failed to retrieve payment intent:', error);
    throw new Error(`Failed to retrieve payment status: ${error.message}`);
  }
}

// New function to handle webhook events
export async function handleWebhookEvent(event) {
  if (!stripe) {
    throw new Error('Stripe is not properly initialized');
  }

  try {
    console.log('🔔 Processing webhook event:', event.type);
    
    switch (event.type) {
      case 'payment_intent.succeeded':
        console.log('✅ Payment succeeded:', event.data.object.id);
        return {
          type: 'success',
          paymentIntentId: event.data.object.id,
          amount: event.data.object.amount,
          currency: event.data.object.currency
        };
      
      case 'payment_intent.payment_failed':
        console.log('❌ Payment failed:', event.data.object.id);
        return {
          type: 'failed',
          paymentIntentId: event.data.object.id,
          error: event.data.object.last_payment_error?.message
        };
      
      case 'payment_intent.canceled':
        console.log('⚠️ Payment canceled:', event.data.object.id);
        return {
          type: 'canceled',
          paymentIntentId: event.data.object.id
        };
      
      default:
        console.log('ℹ️ Unhandled webhook event:', event.type);
        return {
          type: 'unhandled',
          eventType: event.type
        };
    }

  } catch (error) {
    console.error('❌ Webhook processing failed:', error);
    throw new Error(`Webhook processing failed: ${error.message}`);
  }
}

// Utility function to validate webhook signature
export function validateWebhookSignature(payload, signature, endpointSecret) {
  if (!stripe) {
    throw new Error('Stripe is not properly initialized');
  }

  try {
    return stripe.webhooks.constructEvent(payload, signature, endpointSecret);
  } catch (error) {
    console.error('❌ Webhook signature validation failed:', error);
    throw new Error(`Invalid webhook signature: ${error.message}`);
  }
}