import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { getCalendarEvents, updateBookingCalendar } from './services/ical.service.js';
import { createPaymentIntent } from './services/stripe.service.js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const PORT = 3000;

// Fix for ES modules __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path del file iCal
const ICAL_FILE_PATH = path.join(__dirname, 'public', 'ical', 'bookings.ics');

app.use(cors());
app.use(bodyParser.json());

// Error handler middleware
const errorHandler = (err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message,
    timestamp: new Date().toISOString()
  });
};

// ✅ API Calendario - Enhanced error handling
app.get('/api/calendar', async (req, res) => {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ 
      error: 'Missing calendar URL',
      code: 'MISSING_URL'
    });
  }

  try {
    console.log('📅 Fetching calendar events from:', decodeURIComponent(url));
    const events = await getCalendarEvents(decodeURIComponent(url));
    
    if (!events || events.length === 0) {
      console.log('⚠️ No events found in calendar');
      return res.json([]);
    }

    console.log(`✅ Successfully fetched ${events.length} calendar events`);
    res.json(events);
    
  } catch (error) {
    console.error("❌ Calendar Error:", error);
    
    let errorResponse = {
      error: 'Failed to fetch calendar events',
      code: 'CALENDAR_FETCH_ERROR',
      timestamp: new Date().toISOString()
    };

    // Specific error handling
    if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      errorResponse.code = 'NETWORK_ERROR';
      errorResponse.message = 'Unable to connect to calendar service';
    } else if (error.message.includes('fetch')) {
      errorResponse.code = 'FETCH_ERROR';
      errorResponse.message = 'Failed to fetch calendar data';
    } else if (error.message.includes('parse')) {
      errorResponse.code = 'PARSE_ERROR';
      errorResponse.message = 'Failed to parse calendar data';
    } else {
      errorResponse.message = error.message;
    }

    res.status(500).json(errorResponse);
  }
});

// ✅ API Pagamento - Enhanced error handling
app.post('/api/create-payment-intent', async (req, res) => {
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ 
      error: 'Invalid amount',
      code: 'INVALID_AMOUNT',
      message: 'Amount must be a positive number'
    });
  }

  try {
    console.log('💳 Creating payment intent for amount:', amount);
    const clientSecret = await createPaymentIntent(amount);
    
    if (!clientSecret) {
      throw new Error('Failed to create payment intent - no client secret received');
    }

    console.log('✅ Payment intent created successfully');
    res.json({ clientSecret });
    
  } catch (error) {
    console.error('❌ Payment Error:', error);
    
    let errorResponse = {
      error: 'Failed to create payment intent',
      code: 'PAYMENT_CREATION_ERROR',
      timestamp: new Date().toISOString()
    };

    // Stripe-specific error handling
    if (error.type === 'StripeCardError') {
      errorResponse.code = 'CARD_ERROR';
      errorResponse.message = 'Card was declined';
    } else if (error.type === 'StripeRateLimitError') {
      errorResponse.code = 'RATE_LIMIT_ERROR';
      errorResponse.message = 'Too many requests made to Stripe API';
    } else if (error.type === 'StripeInvalidRequestError') {
      errorResponse.code = 'INVALID_REQUEST_ERROR';
      errorResponse.message = 'Invalid parameters sent to Stripe';
    } else if (error.type === 'StripeAPIError') {
      errorResponse.code = 'STRIPE_API_ERROR';
      errorResponse.message = 'Stripe API error occurred';
    } else if (error.type === 'StripeConnectionError') {
      errorResponse.code = 'CONNECTION_ERROR';
      errorResponse.message = 'Network communication with Stripe failed';
    } else if (error.type === 'StripeAuthenticationError') {
      errorResponse.code = 'AUTH_ERROR';
      errorResponse.message = 'Authentication with Stripe failed';
    } else {
      errorResponse.message = error.message;
    }

    res.status(500).json(errorResponse);
  }
});

// ✅ NEW API - Update Booking Calendar
app.post('/api/update-booking-calendar', async (req, res) => {
  const { checkIn, checkOut, guestName, guestEmail, numberOfGuests } = req.body;

  // Validation
  if (!checkIn || !checkOut || !guestName) {
    return res.status(400).json({
      error: 'Missing required booking information',
      code: 'MISSING_BOOKING_DATA',
      required: ['checkIn', 'checkOut', 'guestName']
    });
  }

  // Validate dates
  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);
  
  if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
    return res.status(400).json({
      error: 'Invalid date format',
      code: 'INVALID_DATE_FORMAT'
    });
  }

  if (checkOutDate <= checkInDate) {
    return res.status(400).json({
      error: 'Check-out date must be after check-in date',
      code: 'INVALID_DATE_RANGE'
    });
  }

  try {
    console.log('📝 Updating booking calendar for:', guestName);
    console.log('📅 Dates:', checkIn, 'to', checkOut);
    
    const result = await updateBookingCalendar({
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guestName,
      guestEmail,
      numberOfGuests: numberOfGuests || 1
    });

    if (!result.success) {
      throw new Error(result.error || 'Failed to update booking calendar');
    }

    console.log('✅ Booking calendar updated successfully');
    res.json({ 
      success: true, 
      message: 'Booking calendar updated successfully',
      bookingId: result.bookingId,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Booking Update Error:', error);
    
    let errorResponse = {
      error: 'Failed to update booking calendar',
      code: 'BOOKING_UPDATE_ERROR',
      timestamp: new Date().toISOString()
    };

    // Specific error handling for booking updates
    if (error.message.includes('authentication')) {
      errorResponse.code = 'BOOKING_AUTH_ERROR';
      errorResponse.message = 'Authentication failed with booking service';
    } else if (error.message.includes('network') || error.code === 'ENOTFOUND') {
      errorResponse.code = 'BOOKING_NETWORK_ERROR';
      errorResponse.message = 'Unable to connect to booking service';
    } else if (error.message.includes('conflict')) {
      errorResponse.code = 'BOOKING_CONFLICT_ERROR';
      errorResponse.message = 'Selected dates are no longer available';
    } else {
      errorResponse.message = error.message;
    }

    res.status(500).json(errorResponse);
  }
});

// ✅ ENDPOINT: Serve il calendario iCal per Booking.com
app.get('/calendar/bookings.ics', (req, res) => {
  try {
    console.log('📅 Calendar request received from:', req.ip);
    console.log('📁 Looking for file at:', ICAL_FILE_PATH);

    // Controlla se il file esiste
    if (!fs.existsSync(ICAL_FILE_PATH)) {
      console.log('⚠️ Calendar file not found, creating empty calendar');
      
      // Crea calendario vuoto se non esiste
      const emptyCalendar = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Your Property//Direct Bookings//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Property Bookings',
        'X-WR-CALDESC:Direct bookings from website',
        'END:VCALENDAR'
      ].join('\r\n');

      // Assicurati che la directory esista
      const dir = path.dirname(ICAL_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      fs.writeFileSync(ICAL_FILE_PATH, emptyCalendar, 'utf8');
    }

    // Leggi il file iCal
    const calendarData = fs.readFileSync(ICAL_FILE_PATH, 'utf8');
    
    // Log delle statistiche
    const eventCount = (calendarData.match(/BEGIN:VEVENT/g) || []).length;
    console.log(`📊 Serving calendar with ${eventCount} events`);
    console.log(`📄 File size: ${calendarData.length} bytes`);

    // Imposta gli header corretti per iCal
    res.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="bookings.ics"',
      'Cache-Control': 'no-cache, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Last-Modified': fs.statSync(ICAL_FILE_PATH).mtime.toUTCString()
    });

    // Invia il calendario
    res.send(calendarData);
    console.log('✅ Calendar served successfully');

  } catch (error) {
    console.error('❌ Error serving calendar:', error);
    
    // In caso di errore, restituisci un calendario vuoto
    const errorCalendar = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Your Property//Direct Bookings//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Property Bookings',
      'X-WR-CALDESC:Error loading calendar',
      'END:VCALENDAR'
    ].join('\r\n');

    res.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="bookings.ics"'
    });
    
    res.status(500).send(errorCalendar);
  }
});

// ✅ ENDPOINT PER DEBUG: Visualizza informazioni sul calendario
app.get('/api/calendar-info', (req, res) => {
  try {
    const filePath = ICAL_FILE_PATH;
    const fileExists = fs.existsSync(filePath);
    
    let info = {
      filePath: filePath,
      fileExists: fileExists,
      publicUrl: `${req.protocol}://${req.get('host')}/calendar/bookings.ics`,
      timestamp: new Date().toISOString()
    };

    if (fileExists) {
      const stats = fs.statSync(filePath);
      const content = fs.readFileSync(filePath, 'utf8');
      const eventCount = (content.match(/BEGIN:VEVENT/g) || []).length;
      
      info = {
        ...info,
        fileSize: stats.size,
        lastModified: stats.mtime,
        eventCount: eventCount,
        preview: content.substring(0, 300) + (content.length > 300 ? '...' : '')
      };
    }

    res.json(info);
    
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get calendar info',
      message: error.message
    });
  }
});

// ✅ ENDPOINT ALTERNATIVO: Serve files statici dalla cartella public
app.use('/public', express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (path.extname(filePath) === '.ics') {
      res.set({
        'Content-Type': 'text/calendar; charset=utf-8',
        'Cache-Control': 'no-cache, must-revalidate'
      });
    }
  }
}));

// ✅ Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    calendarUrl: `${req.protocol}://${req.get('host')}/calendar/bookings.ics`
  });
});

// Use error handler
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    code: 'NOT_FOUND',
    path: req.originalUrl
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📊 Health check available at http://localhost:${PORT}/api/health`);
  console.log(`📅 Calendar URL: http://localhost:${PORT}/calendar/bookings.ics`);
  console.log(`📊 Calendar info: http://localhost:${PORT}/api/calendar-info`);
});